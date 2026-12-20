
import type { User } from '../types/user';

import type {
    Reservation,
    CreateReservationInput,
    ReservationResult
} from '../types/reservation';

import {
    getBookById,
    isBookArchived, getUsableCopyCount
} from '../data/books';

import {
    getBorrowedBookIds,
    getActiveLoanCount,
    getAllLoans
} from './loan.service';

import {
    isAuthorizedLibraryOperator, getActiveUser
} from './auth.service';

/* ========================================
   RESERVATION STORAGE
======================================== */

const STORAGE_KEY = 'librasense:reservations';

/* ========================================
   READ AND SAVE RECORDS
======================================== */

function readReservations(): Reservation[] {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
        return [];
    }

    const parsed: unknown = JSON.parse(stored);

    if (!Array.isArray(parsed)) {
        throw new Error('Invalid reservation records.');
    }

    const reservations = parsed as Reservation[];
    const now = Date.now();
    let changed = false;

    const updated: Reservation[] = reservations.map(reservation => {
        if (!isActiveReservation(reservation)) return reservation;
        const cutoff = Date.parse(`${reservation.pickupDate}T16:00:00+08:00`);
        if (!Number.isFinite(cutoff) || now < cutoff) return reservation;
        changed = true;
        return {
            ...reservation,
            status: 'Expired',
            updatedAt: new Date(cutoff).toISOString()
        };
    });

    if (changed) saveReservations(updated);
    return updated;
}

function saveReservations(
    reservations: Reservation[]
): void {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(reservations)
    );
}

/* ========================================
   PHILIPPINE LOCAL DATE
======================================== */

export function getTodayDate(): string {

    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());

    const year = parts.find(
        (part) => part.type === 'year'
    )?.value;

    const month = parts.find(
        (part) => part.type === 'month'
    )?.value;

    const day = parts.find(
        (part) => part.type === 'day'
    )?.value;

    return `${year}-${month}-${day}`;
}

/* ========================================
   PICKUP DATE VALIDATION
======================================== */

function isValidPickupDate(date: string): boolean {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
    }

    const parsed = new Date(`${date}T00:00:00Z`);

    if (Number.isNaN(parsed.getTime())) {
        return false;
    }

    return (
        parsed.toISOString().slice(0, 10) === date &&
        date >= getTodayDate() &&
        Date.now() < Date.parse(`${date}T16:00:00+08:00`)
    );
}

/* ========================================
   ACTIVE RESERVATION CHECK
======================================== */

export function isActiveReservation(
    reservation: Reservation
): boolean {

    return (
        reservation.status === 'Pending' ||
        reservation.status === 'Confirmed'
    );
}

/* ========================================
   USER-SPECIFIC RESERVATIONS
======================================== */

export function getUserReservations(
    userId: string
): Reservation[] {

    return readReservations().filter(
        (reservation) =>
            reservation.userId === userId
    );
}

/* ========================================
   ACTIVE RESERVATION COUNT
======================================== */

export function getActiveReservationCount(
    userId: string
): number {

    return getUserReservations(userId).filter(
        isActiveReservation
    ).length;
}

/* ========================================
   RESERVED BOOK IDS
======================================== */

export function getReservedBookIds(): string[] {

    return [
        ...new Set(
            readReservations()
                .filter(isActiveReservation)
                .map((reservation) =>
                    reservation.bookId
                )
        )
    ];
}

/* ========================================
   CREATE RESERVATION
======================================== */

export function createReservation(
    user: User,
    input: CreateReservationInput,
    activeLoanCount: number
): ReservationResult {

    try {

        /* Check user access */

        if (user.accessLevel !== 1) {
            return {
                success: false,
                message:
                    'Your account cannot reserve books.'
            };
        }

        /* Check book existence */

        const book = getBookById(input.bookId);

        /* ========================================
        PREVENT ARCHIVED BOOK RESERVATIONS
        ======================================== */

        if (isBookArchived(input.bookId)) {

            return {
                success: false,
                message:
                    'This book has been archived and is no longer available for reservation.'
            };
        }

        if (!book) {
            return {
                success: false,
                message: 'Book not found.'
            };
        }

        /* Check book format */

        if (book.format !== 'Physical Book') {
            return {
                success: false,
                message:
                    'Only physical books can be reserved.'
            };
        }

        /* ========================================
        CHECK ACTUAL BOOK AVAILABILITY
        ======================================== */

        if (
            book.status !== 'Available' ||
            getUsableCopyCount(book) === 0 ||
            getBorrowedBookIds().includes(book.id)
        ) {

            return {
                success: false,
                message:
                    'This book is currently unavailable.'
            };
        }

        /* Check pickup date */

        if (!isValidPickupDate(input.pickupDate)) {
            return {
                success: false,
                message:
                    'Please select a valid pickup date before its 4:00 PM deadline.'
            };
        }

        const reservations = readReservations();

        const activeReservations =
            reservations.filter(isActiveReservation);

        /* Prevent duplicate requests */

        const alreadyReserved =
            activeReservations.some(
                (reservation) =>
                    reservation.userId === user.idNumber &&
                    reservation.bookId === input.bookId
            );

        if (alreadyReserved) {
            return {
                success: false,
                message:
                    'You already have a reservation for this book.'
            };
        }

        /* Student borrowing eligibility */

        const userReservationCount =
            activeReservations.filter(
                (reservation) =>
                    reservation.userId === user.idNumber
            ).length;

        const currentActiveLoanCount = Math.max(
            activeLoanCount,
            getActiveLoanCount(user.idNumber)
        );

        if (
            user.role === 'student' &&
            currentActiveLoanCount +
                userReservationCount >= 1
        ) {
            return {
                success: false,
                message:
                    'Students may have only one active loan or reservation.'
            };
        }

        /* Check existing mock reservations */

        const hasActiveReservation =
            activeReservations.some(
                (reservation) =>
                    reservation.bookId === input.bookId
            );

        if (hasActiveReservation) {
            return {
                success: false,
                message:
                    'This book already has an active reservation.'
            };
        }

        /* Create the reservation record */

        const timestamp = new Date().toISOString();

        const reservation: Reservation = {
            id: `RES-${crypto.randomUUID()}`,
            userId: user.idNumber,
            bookId: input.bookId,
            pickupDate: input.pickupDate,
            remarks: input.remarks.trim(),
            status: 'Pending',
            createdAt: timestamp,
            updatedAt: timestamp
        };

        saveReservations([
            ...reservations,
            reservation
        ]);

        return {
            success: true,
            reservation
        };

    } catch {

        return {
            success: false,
            message:
                'Unable to save your reservation. Please try again.'
        };
    }
}

/* ========================================
   CANCEL RESERVATION
======================================== */

export function cancelReservation(
    userId: string,
    reservationId: string
): ReservationResult {

    try {

        const reservations = readReservations();

        const reservation = reservations.find(
            (item) =>
                item.id === reservationId &&
                item.userId === userId
        );

        if (!reservation) {
            return {
                success: false,
                message: 'Reservation not found.'
            };
        }

        if (reservation.status !== 'Pending') {
            return {
                success: false,
                message:
                    'Only pending reservations can be cancelled here.'
            };
        }

        const updatedReservation: Reservation = {
            ...reservation,
            status: 'Cancelled',
            updatedAt: new Date().toISOString()
        };

        const updatedReservations = reservations.map(
            (item) =>
                item.id === reservationId
                    ? updatedReservation
                    : item
        );

        saveReservations(updatedReservations);

        return {
            success: true,
            reservation: updatedReservation
        };

    } catch {

        return {
            success: false,
            message:
                'Unable to cancel your reservation. Please try again.'
        };
    }
}


/* ========================================
   GET ALL LIBRARY RESERVATIONS
======================================== */

export function getAllReservations(
    actorId: number
): Reservation[] {
    
    if (!isAuthorizedLibraryOperator(actorId)) {

        throw new Error(
            'Unauthorized reservation access.'
        );
    }

    return readReservations();
}


// Head librarians can inspect reservation records, but cannot issue or review them.
export function getReservationsForOversight(actorId: number): Reservation[] {
    const actor = getActiveUser(actorId);
    if (actor?.role !== 'head_librarian' || actor.accessLevel !== 3) {
        throw new Error('Unauthorized reservation oversight access.');
    }
    return readReservations();
}

/* ========================================
   COMPLETE A CONFIRMED RESERVATION
======================================== */

export function collectConfirmedReservation(

    actorId: number,

    reservationId: string,

    loanId: string

): ReservationResult {

    try {

        if (!isAuthorizedLibraryOperator(actorId)) {

            return {
                success: false,
                message: 'Unauthorized action.'
            };
        }

        const reservations =
            readReservations();

        const reservation = reservations.find(
            (item) =>
                item.id === reservationId
        );

        if (!reservation) {

            return {
                success: false,
                message: 'Reservation not found.'
            };
        }

        if (reservation.status !== 'Confirmed') {

            return {
                success: false,
                message:
                    'Only confirmed reservations can be collected.'
            };
        }

        const loan = getAllLoans().find(
            (item) => item.id === loanId
        );

        if (
            !loan ||
            loan.returnedAt !== null ||
            loan.bookId !== reservation.bookId ||
            loan.userId !== reservation.userId
        ) {

            return {
                success: false,
                message:
                    'A matching active loan is required.'
            };
        }

        const updatedReservation: Reservation = {

            ...reservation,

            status: 'Collected',
            loanId,

            updatedAt: new Date().toISOString()

        };

        const updatedReservations =
            reservations.map(
                (item) =>
                    item.id === reservationId
                        ? updatedReservation
                        : item
            );

        saveReservations(updatedReservations);

        return {
            success: true,
            reservation: updatedReservation
        };

    } catch {

        return {
            success: false,
            message:
                'Unable to complete the reservation.'
        };
    }
}


/* ========================================
   REVIEW BOOK RESERVATION
======================================== */

export function reviewReservation(
    actorId: number,
    reservationId: string,
    decision: 'Confirmed' | 'Rejected'
): ReservationResult {

    try {

        if (!isAuthorizedLibraryOperator(actorId)) {
            return {
                success: false,
                message: 'Unauthorized action.'
            };
        }

        if (
            decision !== 'Confirmed' &&
            decision !== 'Rejected'
        ) {
            return {
                success: false,
                message: 'Invalid decision.'
            };
        }

        const reservations = readReservations();

        const reservation = reservations.find(
            (item) => item.id === reservationId
        );

        if (!reservation) {
            return {
                success: false,
                message: 'Reservation not found.'
            };
        }

        if (reservation.status !== 'Pending') {
            return {
                success: false,
                message: 'Only pending reservations can be reviewed.'
            };
        }

        if (decision === 'Confirmed') {

            const book = getBookById(reservation.bookId);

            if (
                !book ||
                isBookArchived(reservation.bookId) ||
                book.format !== 'Physical Book' ||
                book.status !== 'Available' ||
                getUsableCopyCount(book) === 0 ||
                getBorrowedBookIds().includes(reservation.bookId)
            ) {
                return {
                    success: false,
                    message: 'This book is unavailable.'
                };
            }

            if (reservation.pickupDate < getTodayDate()) {
                return {
                    success: false,
                    message: 'The pickup date has already passed.'
                };
            }

            const conflictingReservation =
                reservations.some(
                    (item) =>
                        item.id !== reservation.id &&
                        item.bookId === reservation.bookId &&
                        isActiveReservation(item)
                );

            if (conflictingReservation) {
                return {
                    success: false,
                    message: 'Conflicting reservation found.'
                };
            }
        }

        const updatedReservation: Reservation = {
            ...reservation,
            status: decision,
            updatedAt: new Date().toISOString()
        };

        saveReservations(
            reservations.map(
                (item) =>
                    item.id === reservationId
                        ? updatedReservation
                        : item
            )
        );

        return {
            success: true,
            reservation: updatedReservation
        };

    } catch {

        return {
            success: false,
            message: 'Unable to review reservation.'
        };
    }
}
