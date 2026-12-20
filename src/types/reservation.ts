
/* ========================================
   LIBRASENSE RESERVATION TYPES
======================================== */

export type ReservationStatus =
    | 'Pending'
    | 'Confirmed'
    | 'Cancelled'
    | 'Collected'
    | 'Rejected'
    | 'Expired';

/* ========================================
   RESERVATION RECORD
======================================== */

export interface Reservation {
    id: string;
    userId: string;
    bookId: string;
    pickupDate: string;
    remarks: string;
    status: ReservationStatus;
    createdAt: string;
    updatedAt: string;
    loanId?: string; // Exact circulation record created when the book is issued.
}

/* ========================================
   NEW RESERVATION INPUT
======================================== */

export interface CreateReservationInput {
    bookId: string;
    pickupDate: string;
    remarks: string;
}

/* ========================================
   SERVICE RESPONSE
======================================== */

export type ReservationResult =
    | {
        success: true;
        reservation: Reservation;
    }
    | {
        success: false;
        message: string;
    };
