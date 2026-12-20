
import type { Loan } from '../types/loan';

import {
    getBookById,
    isBookArchived, getUsableCopyCount
} from '../data/books';

import {
    isAuthorizedLibraryOperator,
    getLevelOneAccounts
} from './auth.service';

import {
    getAllLoans,
    saveLoanRecords,
    isActiveLoan, isCirculatingLoan, hasOpenBookIssue,
    getOutstandingFine
} from './loan.service';

import {
    getAllReservations,
    isActiveReservation,
    collectConfirmedReservation
} from './reservation.service';

/* ========================================
   LIBRASENSE CIRCULATION TYPES
======================================== */

export interface IssueBookInput {

    borrowerId: string;

    bookId: string;
    reservationId?: string;
}

export type CirculationResult =
    | {
        success: true;
        message: string;
        loan: Loan;
    }
    | {
        success: false;
        message: string;
    };

/* ========================================
   PHILIPPINE TIME CONFIGURATION
======================================== */

const PH_TIME_OFFSET =
    8 * 60 * 60 * 1000;

/* ========================================
   GET PHILIPPINE DATE
======================================== */

function getPhilippineDate(
    date: Date
): string {

    return new Date(
        date.getTime() + PH_TIME_OFFSET
    ).toISOString().slice(0, 10);
}

/* ========================================
   AUTOMATIC BORROWING DEADLINE
======================================== */

export function calculateDueDate(
    borrowedAt: Date = new Date()
): string {

    if (!Number.isFinite(borrowedAt.getTime())) {

        throw new Error(
            'Invalid borrowing date.'
        );
    }

    /* Convert to Philippine calendar time */

    const localDate = new Date(
        borrowedAt.getTime() +
        PH_TIME_OFFSET
    );

    const dayOfWeek =
        localDate.getUTCDay();

    let daysToAdd = 1;

    /* Friday to Monday */

    if (dayOfWeek === 5) {

        daysToAdd = 3;

    }

    /* Saturday to Monday */

    else if (dayOfWeek === 6) {

        daysToAdd = 2;

    }

    /* Calculate the next deadline */

    localDate.setUTCDate(
        localDate.getUTCDate() +
        daysToAdd
    );

    localDate.setUTCHours(
        9,
        0,
        0,
        0
    );

    /* Store the deadline as UTC ISO format */

    return new Date(

        localDate.getTime() -
        PH_TIME_OFFSET

    ).toISOString();
}

/* ========================================
   ISSUE A PHYSICAL BOOK
======================================== */

export function issueBook(

    actorId: number,

    input: IssueBookInput

): CirculationResult {

    try {

        /* Verify librarian authorization */

        if (!isAuthorizedLibraryOperator(actorId)) {

            return {
                success: false,
                message:
                    'Only authorized librarians can issue books.'
            };
        }

        /* Find the borrower */

        const borrower =
            getLevelOneAccounts(actorId).find(
                (account) =>
                    account.idNumber ===
                    input.borrowerId
            );

        if (!borrower) {

            return {
                success: false,
                message: 'Borrower not found.'
            };
        }

        /* Verify borrower account */

        if (
            borrower.accessLevel !== 1 ||
            borrower.status !== 'active'
        ) {

            return {
                success: false,
                message:
                    'The borrower must have an active library account.'
            };
        }

        /* Find the selected book */

        const book = getBookById(
            input.bookId
        );

        if (!book) {

            return {
                success: false,
                message: 'Book not found.'
            };
        }

        /* Protect archived books */

        if (isBookArchived(book.id)) {

            return {
                success: false,
                message:
                    'Archived books cannot be issued.'
            };
        }

        /* Physical borrowing only */

        if (book.format !== 'Physical Book') {

            return {
                success: false,
                message:
                    'Only physical books can be issued.'
            };
        }

        /* Load current transactions */

        const loans = getAllLoans();

        const activeLoans =
            loans.filter(isActiveLoan);

        const activeReservations =
            getAllReservations(actorId)
                .filter(isActiveReservation);

        /* Prevent duplicate active loans */

        const alreadyBorrowed =
            activeLoans.some(
                (loan) =>
                    loan.bookId === book.id && isCirculatingLoan(loan)
            );

        if (alreadyBorrowed) {

            return {
                success: false,
                message:
                    'This book is currently borrowed.'
            };
        }

        /* Check original catalog availability */

        if (book.status !== 'Available' || getUsableCopyCount(book) === 0) {

            return {
                success: false,
                message:
                    'This book is currently unavailable.'
            };
        }

        /* Check reservations for this book */

        const bookReservations =
            activeReservations.filter(
                (reservation) =>
                    reservation.bookId === book.id
            );

        /* Detect conflicting records */

        if (bookReservations.length > 1) {

            return {
                success: false,
                message:
                    'Conflicting reservation records were found.'
            };
        }

        const reservation =
            bookReservations[0];

        // Reservation-page requests must still refer to a live, matching
        // reservation. Never silently turn an expired request into a walk-in.
        if (input.reservationId && reservation?.id !== input.reservationId) {
            return {
                success: false,
                message: 'The reservation is no longer active. Refresh the records.'
            };
        }

        /* Protect another member's reservation */

        if (
            reservation &&
            reservation.userId !==
                borrower.idNumber
        ) {

            return {
                success: false,
                message:
                    'This book is reserved by another library user.'
            };
        }

        /* Require reservation confirmation */

        if (
            reservation &&
            reservation.status !== 'Confirmed'
        ) {

            return {
                success: false,
                message:
                    'Confirm this reservation before issuing the book.'
            };
        }

        const now = new Date();

        /* Verify scheduled pickup date */

        if (
            reservation &&
            reservation.pickupDate >
                getPhilippineDate(now)
        ) {

            return {
                success: false,
                message:
                    'The scheduled pickup date has not arrived.'
            };
        }

        /* ========================================
           STUDENT BORROWING LIMIT
        ======================================== */

        if (borrower.role === 'student') {

            const borrowerLoanCount =
                activeLoans.filter(
                    (loan) =>
                        loan.userId ===
                        borrower.idNumber
                ).length;

            const otherReservations =
                activeReservations.filter(
                    (item) =>

                        item.userId ===
                            borrower.idNumber &&

                        item.id !== reservation?.id

                ).length;

            if (
                borrowerLoanCount +
                    otherReservations >= 1
            ) {

                return {
                    success: false,
                    message:
                        'Students may have only one active loan or reservation.'
                };
            }
        }

        /* ========================================
           CREATE THE LOAN RECORD
        ======================================== */

        const loan: Loan = {

            id: `LOAN-${crypto.randomUUID()}`,

            userId: borrower.idNumber,

            bookId: book.id,

            borrowedAt: now.toISOString(),

            dueAt: calculateDueDate(now),

            returnedAt: null,

            paidFine: 0

        };

        /* Save new loan */

        saveLoanRecords(
            actorId,
            [...loans, loan]
        );

        /* ========================================
           COMPLETE THE RESERVATION
        ======================================== */

        if (reservation) {

            const result =
                collectConfirmedReservation(

                    actorId,

                    reservation.id,

                    loan.id

                );

            if (!result.success) {

                /* Roll back the loan if the
                   reservation could not be collected. */

                try {

                    saveLoanRecords(
                        actorId,
                        loans
                    );

                } catch {

                    return {
                        success: false,
                        message:
                            'Transaction reconciliation is required. Check the loan and reservation records before retrying.'
                    };
                }

                return {
                    success: false,
                    message: result.message
                };
            }
        }

        return {

            success: true,

            message:
                `"${book.title}" issued successfully.`,

            loan

        };

    } catch {

        return {
            success: false,
            message:
                'Unable to issue the book. Please try again.'
        };
    }
}

/* ========================================
   PROCESS BOOK RETURN
======================================== */

export function returnBook(

    actorId: number,

    loanId: string

): CirculationResult {

    try {

        if (!isAuthorizedLibraryOperator(actorId)) {

            return {
                success: false,
                message: 'Unauthorized action.'
            };
        }

        const loans = getAllLoans();

        const loan = loans.find(
            (item) => item.id === loanId
        );

        if (!loan) {

            return {
                success: false,
                message: 'Loan record not found.'
            };
        }

        if (hasOpenBookIssue(loan) || !isActiveLoan(loan)) {
            return { success: false, message: 'Review or resolve the book issue in Books Circulation before processing a normal return.' };
        }

        /* Prevent duplicate returns */

        if (loan.returnedAt !== null) {

            return {
                success: false,
                message:
                    'This book has already been returned.'
            };
        }

        const now = new Date();

        if (
            now.getTime() <
            Date.parse(loan.borrowedAt)
        ) {

            return {
                success: false,
                message:
                    'The return date cannot precede the borrowing date.'
            };
        }

        /* Finalize the loan */

        const returnedLoan: Loan = {

            ...loan,

            returnedAt: now.toISOString()

        };

        const updatedLoans = loans.map(
            (item) =>
                item.id === loanId
                    ? returnedLoan
                    : item
        );

        saveLoanRecords(
            actorId,
            updatedLoans
        );

        /* Calculate remaining fine */

        const outstandingFine =
            getOutstandingFine(returnedLoan);

        const book = getBookById(
            returnedLoan.bookId
        );

        const title =
            book?.title ?? 'Book';

        const message =
            outstandingFine > 0

                ? `"${title}" returned successfully. Outstanding fine: ₱${outstandingFine.toFixed(2)}.`

                : `"${title}" returned successfully.`;

        return {

            success: true,

            message,

            loan: returnedLoan

        };

    } catch {

        return {
            success: false,
            message:
                'Unable to process the book return.'
        };
    }
}
