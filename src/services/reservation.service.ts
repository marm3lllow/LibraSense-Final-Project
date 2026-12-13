
import type { User } from '../types/user';

import type {
    Reservation,
    CreateReservationInput,
    ReservationResult
} from '../types/reservation';

import { getBookById } from '../data/books';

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

    return parsed as Reservation[];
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
        date >= getTodayDate()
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

        /* Check catalog availability */

        if (book.status !== 'Available') {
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
                    'Please select a valid pickup date.'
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

        if (
            user.role === 'student' &&
            activeLoanCount + userReservationCount >= 1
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
