
import type {
    Loan,
    LoanStatus
} from '../types/loan';

/* ========================================
   LIBRASENSE LOAN STORAGE
======================================== */

const STORAGE_KEY = 'librasense:loans';

const DAILY_OVERDUE_FINE = 25;

const MILLISECONDS_PER_DAY =
    24 * 60 * 60 * 1000;

/* ========================================
   VALIDATE LOAN RECORD
======================================== */

function isLoan(value: unknown): value is Loan {

    if (
        typeof value !== 'object' ||
        value === null
    ) {
        return false;
    }

    const loan = value as Partial<Loan>;

    return (
        typeof loan.id === 'string' &&
        typeof loan.userId === 'string' &&
        typeof loan.bookId === 'string' &&

        typeof loan.borrowedAt === 'string' &&
        Number.isFinite(
            Date.parse(loan.borrowedAt)
        ) &&

        typeof loan.dueAt === 'string' &&
        Number.isFinite(
            Date.parse(loan.dueAt)
        ) &&

        (
            loan.returnedAt === null ||
            (
                typeof loan.returnedAt === 'string' &&
                Number.isFinite(
                    Date.parse(loan.returnedAt)
                )
            )
        ) &&

        typeof loan.paidFine === 'number' &&
        Number.isFinite(loan.paidFine) &&
        loan.paidFine >= 0
    );
}

/* ========================================
   READ LOAN RECORDS
======================================== */

function readLoans(): Loan[] {

    const stored =
        localStorage.getItem(STORAGE_KEY);

    if (!stored) {
        return [];
    }

    const parsed: unknown =
        JSON.parse(stored);

    if (
        !Array.isArray(parsed) ||
        !parsed.every(isLoan)
    ) {
        throw new Error(
            'Invalid loan records.'
        );
    }

    return parsed;
}

/* ========================================
   USER-SPECIFIC LOANS
======================================== */

export function getUserLoans(
    userId: string
): Loan[] {

    return readLoans().filter(
        (loan) => loan.userId === userId
    );
}

/* ========================================
   ACTIVE LOAN CHECK
======================================== */

export function isActiveLoan(
    loan: Loan
): boolean {

    return loan.returnedAt === null;
}

/* ========================================
   ACTIVE LOANS
======================================== */

export function getActiveLoans(
    userId: string
): Loan[] {

    return getUserLoans(userId).filter(
        isActiveLoan
    );
}

/* ========================================
   ACTIVE LOAN COUNT
======================================== */

export function getActiveLoanCount(
    userId: string
): number {

    return getActiveLoans(userId).length;
}

/* ========================================
   BORROWING HISTORY
======================================== */

export function getBorrowingHistory(
    userId: string
): Loan[] {

    return getUserLoans(userId)
        .filter(
            (loan) => loan.returnedAt !== null
        )
        .sort(
            (first, second) =>
                Date.parse(
                    second.returnedAt ?? ''
                ) -
                Date.parse(
                    first.returnedAt ?? ''
                )
        );
}

/* ========================================
   DYNAMIC LOAN STATUS
======================================== */

export function getLoanStatus(
    loan: Loan,
    now: Date = new Date()
): LoanStatus {

    if (loan.returnedAt !== null) {
        return 'Returned';
    }

    const dueTime =
        Date.parse(loan.dueAt);

    if (now.getTime() > dueTime) {
        return 'Overdue';
    }

    return 'Borrowed';
}

/* ========================================
   OVERDUE DAY CALCULATION
======================================== */

export function getOverdueDays(
    loan: Loan,
    now: Date = new Date()
): number {

    const dueTime =
        Date.parse(loan.dueAt);

    const endTime = loan.returnedAt
        ? Date.parse(loan.returnedAt)
        : now.getTime();

    const overdueTime =
        endTime - dueTime;

    if (overdueTime <= 0) {
        return 0;
    }

    return Math.ceil(
        overdueTime /
        MILLISECONDS_PER_DAY
    );
}

/* ========================================
   COMPUTE OVERDUE FINE
======================================== */

export function getLoanFine(
    loan: Loan,
    now: Date = new Date()
): number {

    return (
        getOverdueDays(loan, now) *
        DAILY_OVERDUE_FINE
    );
}

/* ========================================
   OUTSTANDING FINE
======================================== */

export function getOutstandingFine(
    loan: Loan,
    now: Date = new Date()
): number {

    return Math.max(
        0,
        getLoanFine(loan, now) -
        loan.paidFine
    );
}

/* ========================================
   TOTAL UNPAID FINES
======================================== */

export function getUnpaidFines(
    userId: string,
    now: Date = new Date()
): number {

    return getUserLoans(userId).reduce(
        (total, loan) =>
            total +
            getOutstandingFine(loan, now),
        0
    );
}

/* ========================================
   BORROWED BOOK IDS
======================================== */

export function getBorrowedBookIds(): string[] {

    return [
        ...new Set(
            readLoans()
                .filter(isActiveLoan)
                .map((loan) => loan.bookId)
        )
    ];
}
