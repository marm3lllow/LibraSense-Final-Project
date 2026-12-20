
/* ========================================
   LIBRASENSE NOTIFICATION TYPES
======================================== */

export type NotificationType =
    | 'reservation'
    | 'borrowing'
    | 'due-reminder'
    | 'overdue'
    | 'fine'
    | 'return'
    | 'system';

/* ========================================
   NOTIFICATION RECORD
======================================== */

export interface LibraryNotification {
    id: string;
    userId: string;

    type: NotificationType;

    title: string;
    message: string;

    createdAt: string;

    isRead: boolean;

    bookId?: string;

    relatedPage?:
        | 'Book Reservation'
        | 'My Library'
        | 'Online Reader'
        | 'Books Reservation'
        | 'Books Circulation'
        | 'Penalties'
        | 'Books';
}
