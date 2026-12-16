import type { User } from '../types/user';

import { getActiveUser, getLevelOneAccounts, getLevelTwoAccounts } from './auth.service';
import { getArchiveReview } from './archive-review.service';
import { getAllLoans, getLoanStatus } from './loan.service';
import { getInventoryBooks } from './inventory.service';
import { getReportHistory } from './reports.service';
import { getArchivedBooks, getBookById } from '../data/books';

/* ========================================
   HEAD LIBRARIAN NOTIFICATION TYPES
======================================== */

export type HeadAlertKind = 'archive' | 'overdue' | 'inventory' | 'account' | 'report';

export interface HeadNotification {
    id: string;
    kind: HeadAlertKind;
    title: string;
    message: string;
    occurredAt: string | null;
    destination: string;
    read: boolean;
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
        account: null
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
            record.condition === 'Damaged' || record.condition === 'Missing'
        );

        alerts.push(...discrepancies.map((record): Alert => {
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

        counts.account = pending.length;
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