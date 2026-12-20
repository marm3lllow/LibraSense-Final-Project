import type { User } from '../types/user';

import { getActiveUser, getLevelOneAccounts, getLevelTwoAccounts, getLibraryRegistrationRequests } from './auth.service';
import { getArchiveReview } from './archive-review.service';
import { getAllLoans, getLoanStatus } from './loan.service';
import { getInventoryBooks } from './inventory.service';
import { getReportHistory } from './reports.service';
import { getArchivedBooks, getBookById } from '../data/books';
import { getReservationsForOversight } from './reservation.service';
import { getStaffReservationAlerts } from './notification.service';

/* ========================================
   HEAD LIBRARIAN NOTIFICATION TYPES
======================================== */

export type HeadAlertKind = 'archive' | 'overdue' | 'inventory' | 'account' | 'reservation' | 'incident' | 'report';

export interface HeadNotification {
    id: string;
    kind: HeadAlertKind;
    title: string;
    message: string;
    occurredAt: string | null;
    destination: string;
    read: boolean;
    withdrawalReview?: { loanId: string; issueId: string; requestId: string };
}

export interface HeadNotificationData {
    notifications: HeadNotification[];
    counts: Record<Exclude<HeadAlertKind, 'report'>, number | null>;
    errors: string[];
    readStateAvailable: boolean;
}

type Alert = Omit<HeadNotification, 'read'>;

function authorize(user: User): void {
    const active = getActiveUser(user.userId);

    if (
        user.role !== 'head_librarian' ||
        user.accessLevel !== 3 ||
        user.status !== 'active' ||
        active?.role !== 'head_librarian' ||
        active.accessLevel !== 3
    ) {
        throw new Error('Unauthorized notification access.');
    }
}

function readKey(userId: number): string {
    return `librasense:head-notification-reads:v1:${userId}`;
}

function readIds(userId: number): Set<string> {
    const stored: unknown = JSON.parse(
        localStorage.getItem(readKey(userId)) ?? '[]'
    );

    if (!Array.isArray(stored) || !stored.every((id) => typeof id === 'string')) {
        throw new Error('Unable to load notification read status.');
    }

    return new Set(stored as string[]);
}

function alertId(kind: HeadAlertKind, ...parts: string[]): string {
    return JSON.stringify([kind, ...parts]);
}

/* ========================================
   CURRENT ADMINISTRATIVE ALERTS
======================================== */

export function getHeadNotificationData(
    user: User,
    now: Date = new Date()
): HeadNotificationData {
    const counts: HeadNotificationData['counts'] = {
        archive: null,
        overdue: null,
        inventory: null,
        account: null,
        reservation: null,
        incident: null
    };

    const errors: string[] = [];
    const alerts: Alert[] = [];

    try {
        authorize(user);
    } catch {
        return {
            notifications: [],
            counts,
            errors: ['Notification access is unavailable.'],
            readStateAvailable: false
        };
    }

    // Saved reservation activity is visible to the head librarian for oversight.
    try {
        const reservations = getReservationsForOversight(user.userId);
        const members = getLevelOneAccounts(user.userId);
        alerts.push(...getStaffReservationAlerts(reservations, members).map((item): Alert => ({
            id: item.id,
            kind: 'reservation',
            title: item.title,
            message: item.message,
            occurredAt: item.createdAt,
            destination: 'Notifications'
        })));
        counts.reservation = reservations.filter((item) => item.status === 'Pending').length;
    } catch {
        errors.push('Reservation alerts could not be loaded.');
    }

    // The librarian's saved confirmation is the forwarding event. Do not
    // escalate unverified or declined reports. Stable IDs preserve read state.
    try {
        const loans = getAllLoans();
        const members = getLevelOneAccounts(user.userId);
        const operators = getLevelTwoAccounts(user.userId);
        const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
        let openIssueCount = 0;

        for (const loan of loans) {
            for (const issue of loan.bookIssues ?? []) {
                if (!issue.decision || (issue.status !== 'Confirmed' && issue.status !== 'Resolved')) continue;

                if (issue.status === 'Confirmed' || issue.withdrawals?.some(request => request.status === 'Pending')) openIssueCount++;
                const member = members.find(account => account.idNumber === loan.userId);
                const verifier = operators.find(account => account.userId === issue.decision?.by);
                const subject = `${member ? member.fullName + ' (' + loan.userId + ')' : 'Member ' + loan.userId} — "${getBookById(loan.bookId)?.title ?? loan.bookId}" (${loan.bookId}).`;
                const forwardedBy = verifier?.fullName ?? `Staff #${issue.decision.by}`;
                const push = (event: string, title: string, message: string, occurredAt: string) => alerts.push({
                    id: `issue:${issue.id}:${event}`, kind: 'incident', title,
                    message: `${subject} ${message}`, occurredAt, destination: 'Notifications'
                });

                push('review', `Verified ${issue.kind} Book Report`,
                    `Forwarded by ${forwardedBy}. Report: ${issue.remarks} Verification: ${issue.decision.note}`,
                    issue.decision.at);

                if (issue.repair) push('repair', 'Copy Under Repair', issue.repair.note, issue.repair.at);
                for (const request of issue.withdrawals ?? []) {
                    alerts.push({
                        id: `issue:${issue.id}:withdrawal:${request.id}`,
                        kind: 'incident', title: 'Copy Withdrawal Request',
                        message: `${subject} One ${issue.kind.toLowerCase()} copy. Reason: ${request.requested.note}. Requested by ${operators.find(account => account.userId === request.requested.by)?.fullName ?? 'staff'}.`,
                        occurredAt: request.requested.at, destination: 'Notifications',
                        ...(request.status === 'Pending' ? { withdrawalReview: { loanId: loan.id, issueId: issue.id, requestId: request.id } } : {})
                    });
                    if (request.reviewed) push(`withdrawal:${request.id}:decision`, `Copy Withdrawal ${request.status}`,
                        `${request.reviewed.note} ${request.status === 'Approved' ? 'One copy permanently withdrawn.' : 'Copy remains unavailable; no permanent withdrawal.'}`, request.reviewed.at);
                }
                if (issue.restoredToStock) push('stock-restored', 'Copy Restored to Stock', issue.restoredToStock.note, issue.restoredToStock.at);

                if (issue.assessment) {
                    push(`assessment:${issue.assessment.at}`, 'Book Issue Charge Assessed',
                        `${issue.kind} book — assessed charge: ${money.format(issue.assessment.amount)}. ${issue.assessment.note}`,
                        issue.assessment.at);
                }

                if (issue.settlement) {
                    push('resolved', 'Book Issue Resolved',
                        `${issue.kind} book — ${issue.settlement.note} Copy ${issue.settlement.disposition === 'Restored' ? 'restored to stock' : 'remains unavailable'}.`,
                        issue.settlement.at);
                }
            }
        }
        counts.incident = openIssueCount;
    } catch { errors.push('Book issue alerts could not be loaded.'); }

    // Pending requests refer to existing withdrawals only.
    try {
        const pending = getArchiveReview(user).records.filter(
            (record) => record.status === 'Pending'
        );

        alerts.push(...pending.map((record): Alert => ({
            id: alertId('archive', record.id),
            kind: 'archive',
            title: 'Archive request requires approval',
            message: `${record.title} (${record.bookId}) — ${record.reason}.`,
            occurredAt: record.archivedAt,
            destination: 'Archive Review'
        })));

        counts.archive = pending.length;
    } catch {
        errors.push('Archive requests could not be loaded.');
    }

    // An overdue loan remains an issue until the book is returned.
    try {
        const overdue = getAllLoans().filter(
            (loan) => getLoanStatus(loan, now) === 'Overdue'
        );

        alerts.push(...overdue.map((loan): Alert => ({
            id: alertId('overdue', loan.id, loan.dueAt),
            kind: 'overdue',
            title: 'Overdue loan requires attention',
            message: `${getBookById(loan.bookId)?.title ?? loan.bookId} (${loan.bookId}) is overdue.`,
            occurredAt: loan.dueAt,
            destination: 'Circulation Oversight'
        })));

        counts.overdue = overdue.length;
    } catch {
        errors.push('Overdue loans could not be loaded.');
    }

    // Use the same approved conditions as the Inventory page.
    try {
        const currentArchives = getArchivedBooks();
        const reviewRecords = getArchiveReview(user).records;
        const discrepancies = getInventoryBooks().filter((record) =>
            record.condition === 'Damaged' || record.condition === 'Missing' || record.condition === 'Under Repair'
        );

        alerts.push(...discrepancies.filter(record => record.archived).map((record): Alert => {
            const archive = currentArchives.find(
                (item) => item.bookId === record.book.id
            );

            const decision = reviewRecords.find((item) =>
                item.bookId === record.book.id &&
                item.archivedAt === archive?.archivedAt &&
                item.status === 'Approved'
            );

            return {
                id: alertId('inventory', record.book.id, archive?.archivedAt ?? '', record.condition),
                kind: 'inventory',
                title: 'Inventory discrepancy reported',
                message: `${record.book.title} (${record.book.id}) — ${record.condition}.`,
                occurredAt: decision?.reviewedAt ?? archive?.archivedAt ?? null,
                destination: 'Inventory'
            };
        }));

        counts.inventory = discrepancies.length;
    } catch {
        errors.push('Inventory alerts could not be loaded.');
    }

    // Do not classify intentionally deactivated accounts as pending issues.
    try {
        const pending = [
            ...getLevelOneAccounts(user.userId),
            ...getLevelTwoAccounts(user.userId)
        ].filter((account) => account.status === 'pending');

        alerts.push(...pending.map((account): Alert => ({
            id: alertId('account', String(account.userId)),
            kind: 'account',
            title: 'Pending account verification',
            message: `${account.fullName} (${account.idNumber}) requires account review.`,
            occurredAt: null,
            destination: account.accessLevel === 2 ? 'Staff & Users' : 'E-Resources & Accounts'
        })));

        const registrationRequests = getLibraryRegistrationRequests(user.userId)
            .filter(request => request.status === 'pending');
        alerts.push(...registrationRequests.map((request): Alert => ({
            id: alertId('account', 'personnel-registration', request.id),
            kind: 'account',
            title: 'Library personnel verification request',
            message: `${request.fullName} (${request.idNumber}) requested ${request.role === 'librarian' ? 'Librarian' : 'Library Staff'} access. Verify the employee record in Staff & Users before granting access.`,
            occurredAt: request.requestedAt,
            destination: 'Staff & Users'
        })));
        counts.account = pending.length + registrationRequests.length;
    } catch {
        errors.push('Pending accounts could not be loaded.');
    }

    // Only an actual saved preview produces a report alert.
    try {
        const latest = getReportHistory(user.userId)
            .filter((record) => record.type === 'Circulation Report')
            .sort((a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt))[0];

        if (latest) {
            alerts.push({
                id: alertId('report', latest.id),
                kind: 'report',
                title: 'Circulation report preview generated',
                message: `${latest.period} — ${latest.format}. Open Reports to generate or review a current preview.`,
                occurredAt: latest.generatedAt,
                destination: 'Reports'
            });
        }
    } catch {
        errors.push('Report preview history could not be loaded.');
    }

    let seen = new Set<string>();
    let readStateAvailable = true;

    try {
        seen = readIds(user.userId);
    } catch {
        readStateAvailable = false;
        errors.push('Read status is unavailable. Read controls are disabled.');
    }

    const notifications = alerts
        .map((alert): HeadNotification => ({
            ...alert,
            read: seen.has(alert.id)
        }))
        .sort((a, b) =>
            (b.occurredAt ? Date.parse(b.occurredAt) : 0) -
            (a.occurredAt ? Date.parse(a.occurredAt) : 0)
        );

    return { notifications, counts, errors, readStateAvailable };
}

/* ========================================
   PERSIST READ STATUS
======================================== */

export function markHeadNotificationsRead(
    user: User,
    ids: readonly string[]
): void {
    authorize(user);

    const seen = readIds(user.userId);
    const current = new Set(
        getHeadNotificationData(user).notifications.map((item) => item.id)
    );

    for (const id of ids) {
        if (current.has(id)) seen.add(id);
    }

    localStorage.setItem(readKey(user.userId), JSON.stringify([...seen]));
}
