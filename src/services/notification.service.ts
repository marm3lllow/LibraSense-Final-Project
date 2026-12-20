
import type {
    LibraryNotification
} from '../types/notification';

import type { Loan } from '../types/loan';
import type { User } from '../types/user';
import { getActiveUser, getLevelOneAccounts } from './auth.service';
import { getAllReservations } from './reservation.service';

import type {
    Reservation
} from '../types/reservation';

import {
    getBookById,
    getStaffNotifications
} from '../data/books';

import {
    getOutstandingFine, getAllLoans, getLoanStatus, isCirculatingLoan
} from './loan.service';

/* ========================================
   NOTIFICATION CONFIGURATION
======================================== */

const STORAGE_PREFIX =
    'librasense:notification-read:';

const FIVE_HOURS_MS =
    5 * 60 * 60 * 1000;

/* ========================================
   USER-SPECIFIC STORAGE KEY
======================================== */

function getStorageKey(
    userId: string
): string {

    return STORAGE_PREFIX +
        encodeURIComponent(userId);
}

/* ========================================
   FORMAT BOOK TITLE
======================================== */

function getBookTitle(
    bookId: string
): string {

    return getBookById(bookId)?.title ??
        'Library resource';
}

/* ========================================
   FORMAT DATE AND TIME
======================================== */

function formatDate(value: string): string {

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
        return 'Not specified';
    }

    return new Intl.DateTimeFormat('en-PH', {

        timeZone: 'Asia/Manila',

        month: 'short',
        day: 'numeric',
        year: 'numeric',

        hour: 'numeric',
        minute: '2-digit',
        hour12: true

    }).format(date);
}

/* ========================================
   FORMAT FINE AMOUNT
======================================== */

function formatCurrency(
    amount: number
): string {

    return new Intl.NumberFormat('en-PH', {

        style: 'currency',
        currency: 'PHP'

    }).format(amount);
}

/* ========================================
   LOAD READ NOTIFICATION IDS
======================================== */

export function getReadNotificationIds(
    userId: string
): string[] {

    const stored = localStorage.getItem(
        getStorageKey(userId)
    );

    if (!stored) {
        return [];
    }

    const parsed: unknown =
        JSON.parse(stored);

    if (
        !Array.isArray(parsed) ||
        !parsed.every(
            (id) => typeof id === 'string'
        )
    ) {

        throw new Error(
            'Invalid notification records.'
        );
    }

    return [...new Set(parsed)];
}

/* ========================================
   SAVE READ NOTIFICATION IDS
======================================== */

function saveReadNotificationIds(
    userId: string,
    ids: string[]
): boolean {

    try {

        localStorage.setItem(

            getStorageKey(userId),

            JSON.stringify(
                [...new Set(ids)]
            )
        );

        return true;

    } catch {

        return false;
    }
}

/* ========================================
   GENERATE RESERVATION NOTIFICATIONS
======================================== */

function getReservationNotifications(
    userId: string,
    reservations: readonly Reservation[]
): LibraryNotification[] {

    const notifications:
        LibraryNotification[] = [];

    for (const reservation of reservations) {

        /* Only include the current user's records */

        if (reservation.userId !== userId) {
            continue;
        }

        const bookTitle =
            getBookTitle(reservation.bookId);

        /* Reservation submission */

        notifications.push({

            id: `reservation:${reservation.id}:received`,

            userId,

            type: 'reservation',

            title: 'Reservation Received',

            message:
                `Your reservation request for "${bookTitle}" was received.`,

            createdAt: reservation.createdAt,

            isRead: false,

            bookId: reservation.bookId,

            relatedPage: 'Book Reservation'

        });

        /* Latest reservation status */

        if (reservation.status !== 'Pending') {

            const status =
                reservation.status;

            const messages: Record<string, string> = {

                Confirmed:
                    `Your reservation for "${bookTitle}" has been confirmed. Please collect the book on your scheduled pickup date before 4:00 PM (Philippine time).`,

                Cancelled:
                    `Your reservation for "${bookTitle}" has been cancelled.`,

                Rejected:
                    `Your reservation request for "${bookTitle}" was not approved.`,

                Expired:
                    `Your reservation for "${bookTitle}" has expired because its 4:00 PM pickup deadline passed. The book is no longer held for you.`,

                Collected:
                    `Your reserved book "${bookTitle}" has been collected.`

            };

            notifications.push({

                id:
                    `reservation:${reservation.id}:${status.toLowerCase()}`,

                userId,

                type: 'reservation',

                title: `Reservation ${status === 'Rejected' ? 'Declined' : status === 'Collected' ? 'Issued' : status}`,

                message:
                    messages[status] ??
                    `Your reservation for "${bookTitle}" has been updated to ${status}.`,

                createdAt:
                    reservation.updatedAt ||
                    reservation.createdAt,

                isRead: false,

                bookId: reservation.bookId,

                relatedPage: 'Book Reservation'

            });
        }
    }

    return notifications;
}

/* ========================================
   GENERATE LOAN NOTIFICATIONS
======================================== */

function getLoanNotifications(
    userId: string,
    loans: readonly Loan[],
    now: Date
): LibraryNotification[] {

    const notifications:
        LibraryNotification[] = [];

    const currentTime = now.getTime();

    for (const loan of loans) {

        if (loan.userId !== userId) {
            continue;
        }

        const bookTitle =
            getBookTitle(loan.bookId);

        const dueTime =
            Date.parse(loan.dueAt);

        const borrowedTime =
            Date.parse(loan.borrowedAt);

        const hasValidDueDate =
            Number.isFinite(dueTime);

        const isActive =
            isCirculatingLoan(loan);

        /* ========================================
           BOOK BORROWED
        ======================================== */

        notifications.push({

            id: `loan:${loan.id}:borrowed`,

            userId,

            type: 'borrowing',

            title: 'Book Borrowed',

            message:
                `"${bookTitle}" has been issued to your account. Return deadline: ${formatDate(loan.dueAt)}.`,

            createdAt: loan.borrowedAt,

            isRead: false,

            bookId: loan.bookId,

            relatedPage: 'My Library'

        });

        /* ========================================
           FIVE-HOUR DUE DATE REMINDER
        ======================================== */

        if (isActive && hasValidDueDate) {

            const reminderTime = Math.max(

                dueTime - FIVE_HOURS_MS,

                Number.isFinite(borrowedTime)
                    ? borrowedTime
                    : dueTime - FIVE_HOURS_MS

            );

            if (
                currentTime >= reminderTime &&
                currentTime < dueTime
            ) {

                notifications.push({

                    id: `loan:${loan.id}:due-reminder`,

                    userId,

                    type: 'due-reminder',

                    title: 'Due-Date Reminder',

                    message:
                        `"${bookTitle}" is due on ${formatDate(loan.dueAt)}. Please return it before the deadline.`,

                    createdAt:
                        new Date(reminderTime)
                            .toISOString(),

                    isRead: false,

                    bookId: loan.bookId,

                    relatedPage: 'My Library'

                });
            }

            /* ========================================
               OVERDUE BOOK
            ======================================== */

            if (currentTime > dueTime) {

                notifications.push({

                    id: `loan:${loan.id}:overdue`,

                    userId,

                    type: 'overdue',

                    title: 'Overdue Book',

                    message:
                        `"${bookTitle}" was due on ${formatDate(loan.dueAt)}. Please return it as soon as possible.`,

                    createdAt: loan.dueAt,

                    isRead: false,

                    bookId: loan.bookId,

                    relatedPage: 'My Library'

                });
            }
        }

        /* ========================================
           OUTSTANDING FINE
        ======================================== */

        const outstandingFine =
            getOutstandingFine(loan, now);

        if (
            Number.isFinite(outstandingFine) &&
            outstandingFine > 0
        ) {

            notifications.push({

                id:
                    `loan:${loan.id}:fine:${outstandingFine.toFixed(2)}`,

                userId,

                type: 'fine',

                title: 'Outstanding Fine',

                message:
                    `Your outstanding fine for "${bookTitle}" is ${formatCurrency(outstandingFine)}.`,

                createdAt: hasValidDueDate
                    ? loan.dueAt
                    : loan.borrowedAt,

                isRead: false,

                bookId: loan.bookId,

                relatedPage: 'My Library'

            });
        }

        /* ========================================
           BOOK RETURNED
        ======================================== */

        if (loan.returnedAt) {

            notifications.push({

                id: `loan:${loan.id}:returned`,

                userId,

                type: 'return',

                title: 'Book Returned',

                message:
                    `The return of "${bookTitle}" has been recorded by the library.`,

                createdAt: loan.returnedAt,

                isRead: false,

                bookId: loan.bookId,

                relatedPage: 'My Library'

            });
        }
    }

    return notifications;
}

/* ========================================
   STAFF RESERVATION AND CIRCULATION ALERTS
======================================== */

type StaffReservationAlert = Omit<LibraryNotification, 'userId' | 'isRead'>;

function memberLabel(members: readonly User[], idNumber: string): string {
    const member = members.find((item) => item.idNumber === idNumber);
    return member ? `${member.fullName} (${idNumber})` : `Member ${idNumber}`;
}

// IDs derive from the saved reservation and event type, never the current clock.
// This keeps read status stable even when the current reservation status changes.
export function getStaffReservationAlerts(
    reservations: readonly Reservation[],
    members: readonly User[]
): StaffReservationAlert[] {
    const alerts: StaffReservationAlert[] = [];
    for (const reservation of reservations) {
        const description = `${memberLabel(members, reservation.userId)} requested "${getBookTitle(reservation.bookId)}" for pickup on ${reservation.pickupDate}.`;
        alerts.push({
            id: `staff:reservation:${reservation.id}:submitted`,
            type: 'reservation',
            title: 'New Reservation Request',
            message: `${description} Current status: ${reservation.status === 'Collected' ? 'Issued' : reservation.status === 'Rejected' ? 'Declined' : reservation.status}.`,
            createdAt: reservation.createdAt,
            bookId: reservation.bookId,
            relatedPage: 'Books Reservation'
        });
        if (reservation.status === 'Expired' || reservation.status === 'Cancelled') {
            const expired = reservation.status === 'Expired';
            alerts.push({
                id: `staff:reservation:${reservation.id}:${reservation.status.toLowerCase()}`,
                type: 'reservation',
                title: expired ? 'Reservation Expired' : 'Reservation Cancelled',
                message: expired
                    ? `${description} The pickup deadline passed without collection.`
                    : `${description} The reservation was cancelled.`,
                createdAt: reservation.updatedAt,
                bookId: reservation.bookId,
                relatedPage: 'Books Reservation'
            });
        }
    }
    return alerts.filter((alert) => Number.isFinite(Date.parse(alert.createdAt)));
}

export function getBookIssueAlerts(loans: readonly Loan[], members?: readonly User[]): StaffReservationAlert[] {
    const alerts: StaffReservationAlert[] = [];
    for (const loan of loans) {
        for (const issue of loan.bookIssues ?? []) {
            const subject = members ? `${memberLabel(members,loan.userId)} — "${getBookTitle(loan.bookId)}"` : `"${getBookTitle(loan.bookId)}"`;
            const relatedPage = members ? 'Books Circulation' : 'My Library';
            const push = (event: string, title: string, message: string, createdAt: string) => alerts.push({
                id: `issue:${issue.id}:${event}`, type: 'system', title, message: `${subject}. ${message}`,
                createdAt, bookId: loan.bookId, relatedPage
            });
            push('reported', `${issue.kind} Book Report Submitted`, 'A book condition report was submitted for librarian verification.', issue.reportedAt);
            if (issue.decision) push('review', issue.status === 'Declined' ? 'Book Issue Declined' : `${issue.kind} Book Confirmed`,
                issue.status === 'Declined' ? issue.decision.note : `Verified by the librarian. ${issue.decision.note}`, issue.decision.at);
            if (issue.assessment) push(`assessment:${issue.assessment.at}`, 'Book Issue Charge Assessed', `Charge: ${formatCurrency(issue.assessment.amount)}. ${issue.assessment.note}`, issue.assessment.at);
            if (issue.settlement) push('resolved', 'Book Issue Resolved', issue.settlement.note, issue.settlement.at);
            if (members) {
                if (issue.repair) push('repair', 'Copy Under Repair', issue.repair.note, issue.repair.at);
                for (const request of issue.withdrawals ?? []) {
                    push(`withdrawal:${request.id}`, 'Copy Withdrawal Requested', request.requested.note, request.requested.at);
                    if (request.reviewed) push(`withdrawal:${request.id}:decision`, `Copy Withdrawal ${request.status}`, request.reviewed.note, request.reviewed.at);
                }
                if (issue.restoredToStock) push('stock-restored', 'Copy Restored to Stock', issue.restoredToStock.note, issue.restoredToStock.at);
            }
        }
    }
    return alerts;
}

export function getLibraryOperatorNotifications(
    user: User,
    now: Date = new Date()
): LibraryNotification[] {
    const active = getActiveUser(user.userId);
    if (
        !active || active.idNumber !== user.idNumber ||
        active.accessLevel !== 2 ||
        (active.role !== 'librarian' && active.role !== 'library_staff')
    ) {
        throw new Error('Unauthorized staff notification access.');
    }

    const members = getLevelOneAccounts(active.userId);
    const alerts: StaffReservationAlert[] = getStaffReservationAlerts(
        getAllReservations(active.userId), members
    );
    const allLoans = getAllLoans();
    alerts.push(...getBookIssueAlerts(allLoans, members));
    for (const loan of allLoans) {
        const description = `${memberLabel(members, loan.userId)} — "${getBookTitle(loan.bookId)}".`;
        if (getLoanStatus(loan, now) === 'Overdue') {
            alerts.push({
                id: `staff:loan:${loan.id}:overdue`,
                type: 'overdue',
                title: 'Overdue Book',
                message: `${description} Due: ${formatDate(loan.dueAt)}.`,
                createdAt: loan.dueAt,
                bookId: loan.bookId,
                relatedPage: 'Books Circulation'
            });
        }
        const closedAt = loan.returnedAt ?? loan.bookIssues?.find(issue => issue.status === 'Resolved')?.settlement?.at;
        if (closedAt && getOutstandingFine(loan, now) > 0) {
            alerts.push({
                id: `staff:loan:${loan.id}:fine`,
                type: 'fine',
                title: 'Outstanding Fine',
                message: `${description} Unpaid: ${formatCurrency(getOutstandingFine(loan, now))}.`,
                createdAt: closedAt,
                bookId: loan.bookId,
                relatedPage: 'Penalties'
            });
        }
    }
    for (const item of getStaffNotifications('librarian')) {
        alerts.push({
            id: item.id,
            type: 'system',
            title: item.title,
            message: item.message,
            createdAt: item.createdAt,
            bookId: item.bookId ?? '',
            relatedPage: 'Books'
        });
    }

    const readIds = new Set(getReadNotificationIds(active.idNumber));
    const unique = new Map<string, LibraryNotification>();
    for (const alert of alerts) {
        if (!Number.isFinite(Date.parse(alert.createdAt))) continue;
        unique.set(alert.id, {
            ...alert,
            userId: active.idNumber,
            isRead: readIds.has(alert.id)
        });
    }
    return [...unique.values()].sort((a, b) =>
        Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
}

/* ========================================
   GET USER NOTIFICATIONS
======================================== */


export function getUserNotifications(

    userId: string,

    reservations: readonly Reservation[],

    loans: readonly Loan[],

    now: Date = new Date()

): LibraryNotification[] {

    const readIds = new Set(

        getReadNotificationIds(userId)

    );

 
    const notifications = [
        ...getBookIssueAlerts(loans.filter(loan => loan.userId === userId)).map(alert => ({
            ...alert, userId, isRead: false
        })),
        ...getReservationNotifications(
            userId,
            reservations
        ),

        ...getLoanNotifications(
            userId,
            loans,
            now
        )
    ];

    /* Prevent duplicate notifications */

    const uniqueNotifications =
        new Map<string, LibraryNotification>();

    for (const notification of notifications) {

        if (
            !Number.isFinite(
                Date.parse(notification.createdAt)
            )
        ) {
            continue;
        }

        uniqueNotifications.set(

            notification.id,

            {
                ...notification,

                isRead:
                    readIds.has(notification.id)
            }

        );
    }

    /* Most recent notifications first */

    return [...uniqueNotifications.values()]
        .sort(
            (first, second) =>

                Date.parse(second.createdAt) -
                Date.parse(first.createdAt)
        );
}

/* ========================================
   MARK INDIVIDUAL NOTIFICATION AS READ
======================================== */

export function markNotificationAsRead(

    userId: string,

    notificationId: string

): boolean {

    try {

        const existingIds =
            getReadNotificationIds(userId);

        return saveReadNotificationIds(

            userId,

            [
                ...existingIds,
                notificationId
            ]
        );

    } catch {

        return false;
    }
}

/* ========================================
   MARK ALL NOTIFICATIONS AS READ
======================================== */

export function markAllNotificationsAsRead(

    userId: string,

    notifications:
        readonly LibraryNotification[]

): boolean {

    try {

        const existingIds =
            getReadNotificationIds(userId);

        const notificationIds = notifications

            .filter(
                (notification) =>
                    notification.userId === userId
            )

            .map(
                (notification) =>
                    notification.id
            );

        return saveReadNotificationIds(

            userId,

            [
                ...existingIds,
                ...notificationIds
            ]
        );

    } catch {

        return false;
    }
}

/* ========================================
   GET UNREAD NOTIFICATION COUNT
======================================== */

export function getUnreadNotificationCount(

    notifications:
        readonly LibraryNotification[]

): number {

    return notifications.filter(

        (notification) =>
            !notification.isRead

    ).length;
}
