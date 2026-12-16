
import type {
    LibraryNotification
} from '../types/notification';

import type { Loan } from '../types/loan';

import type {
    Reservation
} from '../types/reservation';

import {
    getBookById,
    getStaffNotifications
} from '../data/books';

import {
    getOutstandingFine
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
                    `Your reservation for "${bookTitle}" has been confirmed. Please collect the book on your scheduled pickup date.`,

                Cancelled:
                    `Your reservation for "${bookTitle}" has been cancelled.`,

                Rejected:
                    `Your reservation request for "${bookTitle}" was not approved.`,

                Expired:
                    `Your reservation for "${bookTitle}" has expired.`,

                Collected:
                    `Your reserved book "${bookTitle}" has been collected.`

            };

            notifications.push({

                id:
                    `reservation:${reservation.id}:${status.toLowerCase()}`,

                userId,

                type: 'reservation',

                title: `Reservation ${status}`,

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
            loan.returnedAt === null;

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

 
  const staffRole =
        userId.toLowerCase().includes('head')
            ? ('head_librarian' as const)
            : userId.toLowerCase().includes('lib')
                ? ('librarian' as const)
                : undefined;

    const staffNotifications: LibraryNotification[] =
        staffRole !== undefined
            ? getStaffNotifications(staffRole).map((item) => ({
                  id: item.id,
                  userId,
                  type: 'reservation',
                  title: item.title,
                  message: item.message,
                  createdAt: item.createdAt,
                  isRead: false,
                  bookId: item.bookId ?? '',
                  relatedPage: 'Book Reservation'
              }))
            : [];
    const notifications = [
        ...staffNotifications,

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
