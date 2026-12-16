import type { Loan, LoanStatus } from '../types/loan';
import { isAuthorizedLibrarian, isAuthorizedLibraryOperator } from './auth.service';
import { getDailyFineForLoan } from './policy.service';

const STORAGE_KEY = 'librasense:loans';
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface FinePayment {
    receiptNumber: string;
    paidAt: string;
    librarianId: number;
    amount: number;
}

export interface FineWaiver {
    reason: string;
    waivedAt: string;
    librarianId: number;
    amount: number;
}

export type PenaltyLoan = Loan & {
    finePayments?: FinePayment[];
    fineWaiver?: FineWaiver;
};

// Validate waiver record
function isFineWaiver(value: unknown): value is FineWaiver {
    if (typeof value !== 'object' || value === null) return false;
    const waiver = value as Partial<FineWaiver>;

    return (
        typeof waiver.reason === 'string' &&
        waiver.reason.trim().length > 0 &&
        typeof waiver.waivedAt === 'string' &&
        Number.isFinite(Date.parse(waiver.waivedAt)) &&
        typeof waiver.librarianId === 'number' &&
        Number.isFinite(waiver.librarianId) &&
        typeof waiver.amount === 'number' &&
        Number.isFinite(waiver.amount) &&
        waiver.amount > 0
    );
}

// Validate payment record
function isFinePayment(value: unknown): value is FinePayment {
    if (typeof value !== 'object' || value === null) return false;
    const payment = value as Partial<FinePayment>;

    return (
        typeof payment.receiptNumber === 'string' &&
        payment.receiptNumber.trim().length > 0 &&
        typeof payment.paidAt === 'string' &&
        Number.isFinite(Date.parse(payment.paidAt)) &&
        typeof payment.librarianId === 'number' &&
        Number.isFinite(payment.librarianId) &&
        typeof payment.amount === 'number' &&
        Number.isFinite(payment.amount) &&
        payment.amount > 0
    );
}

// Validate loan record
function isLoan(value: unknown): value is PenaltyLoan {
    if (typeof value !== 'object' || value === null) return false;
    const loan = value as Partial<PenaltyLoan>;

    return (
        typeof loan.id === 'string' &&
        typeof loan.userId === 'string' &&
        typeof loan.bookId === 'string' &&
        typeof loan.borrowedAt === 'string' &&
        Number.isFinite(Date.parse(loan.borrowedAt)) &&
        typeof loan.dueAt === 'string' &&
        Number.isFinite(Date.parse(loan.dueAt)) &&
        (loan.returnedAt === null || (
            typeof loan.returnedAt === 'string' &&
            Number.isFinite(Date.parse(loan.returnedAt))
        )) &&
        typeof loan.paidFine === 'number' &&
        Number.isFinite(loan.paidFine) &&
        loan.paidFine >= 0 &&
        (loan.finePayments === undefined || (
            Array.isArray(loan.finePayments) &&
            loan.finePayments.every(isFinePayment)
        )) &&
        (loan.fineWaiver === undefined || (
            loan.returnedAt !== null &&
            isFineWaiver(loan.fineWaiver)
        ))
    );
}

// Read stored loans
function readLoans(): PenaltyLoan[] {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);

    if (!Array.isArray(parsed) || !parsed.every(isLoan)) {
        throw new Error('Invalid loan records.');
    }

    return parsed;
}

// User-specific loans
export function getUserLoans(userId: string): Loan[] {
    return readLoans().filter((loan) => loan.userId === userId);
}

export function isActiveLoan(loan: Loan): boolean {
    return loan.returnedAt === null;
}

export function getActiveLoans(userId: string): Loan[] {
    return getUserLoans(userId).filter(isActiveLoan);
}

export function getActiveLoanCount(userId: string): number {
    return getActiveLoans(userId).length;
}

export function getBorrowingHistory(userId: string): Loan[] {
    return getUserLoans(userId)
        .filter((loan) => loan.returnedAt !== null)
        .sort((first, second) =>
            Date.parse(second.returnedAt ?? '') -
            Date.parse(first.returnedAt ?? '')
        );
}

// Dynamic loan status
export function getLoanStatus(loan: Loan, now: Date = new Date()): LoanStatus {
    if (loan.returnedAt !== null) return 'Returned';
    return now.getTime() > Date.parse(loan.dueAt) ? 'Overdue' : 'Borrowed';
}

// Overdue fine calculation
export function getOverdueDays(loan: Loan, now: Date = new Date()): number {
    const endTime = loan.returnedAt ? Date.parse(loan.returnedAt) : now.getTime();
    const overdueTime = endTime - Date.parse(loan.dueAt);

    return overdueTime <= 0 ? 0 : Math.ceil(overdueTime / MILLISECONDS_PER_DAY);
}

// POLICY-BASED FINE CALCULATION

export function getLoanFine(
    loan: Loan,
    now: Date = new Date()
): number {

    const dailyFine = getDailyFineForLoan(
        loan.borrowedAt
    );

    const overdueDays = getOverdueDays(
        loan,
        now
    );

    return overdueDays * dailyFine;

}

export function getOutstandingFine(loan: Loan, now: Date = new Date()): number {
    const waivedAmount = (loan as PenaltyLoan).fineWaiver?.amount ?? 0;
    return Math.max(0, getLoanFine(loan, now) - loan.paidFine - waivedAmount);
}

export function getUnpaidFines(userId: string, now: Date = new Date()): number {
    return getUserLoans(userId).reduce(
        (total, loan) => total + getOutstandingFine(loan, now), 0
    );
}

export function getBorrowedBookIds(): string[] {
    return [...new Set(
        readLoans().filter(isActiveLoan).map((loan) => loan.bookId)
    )];
}

export function getAllLoans(): PenaltyLoan[] {
    return readLoans();
}

// Save loan records: Librarian and Library Staff
export function saveLoanRecords(actorId: number, loans: Loan[]): void {
    if (!isAuthorizedLibraryOperator(actorId)) {
        throw new Error('Unauthorized circulation action.');
    }

    if (!loans.every(isLoan)) {
        throw new Error('Invalid loan records.');
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(loans));
}

// Record verified fine payment
export function recordFinePayment(
    actorId: number,
    loanId: string,
    receiptNumber: string = ''
): { success: boolean; message: string } {
    try {
        if (!isAuthorizedLibraryOperator(actorId)) {
            return { success: false, message: 'Unauthorized action.' };
        }

        const receipt = receiptNumber.trim();

        if (!receipt) {
            return { success: false, message: 'Official receipt number is required.' };
        }

        const loans = readLoans();
        const loan = loans.find((item) => item.id === loanId);

        if (!loan) return { success: false, message: 'Loan record not found.' };

        if (loan.returnedAt === null) {
            return {
                success: false,
                message: 'Record the book return before settling its final fine.'
            };
        }

        const now = new Date();
        const amount = getOutstandingFine(loan, now);

        if (amount <= 0) {
            return { success: false, message: 'There is no outstanding fine.' };
        }

        const payment: FinePayment = {
            receiptNumber: receipt,
            paidAt: now.toISOString(),
            librarianId: actorId,
            amount
        };

        const updatedLoans = loans.map((item) => item.id === loanId ? {
            ...item,
            paidFine: item.paidFine + amount,
            finePayments: [...(item.finePayments ?? []), payment]
        } : item);

        saveLoanRecords(actorId, updatedLoans);

        return {
            success: true,
            message: `Payment of \u20B1${amount.toFixed(2)} recorded successfully.`
        };

    } catch {
        return { success: false, message: 'Unable to record fine payment.' };
    }
}

// Waive fine: Librarian only
export function waiveFine(
    actorId: number,
    loanId: string,
    reason: string
): { success: boolean; message: string } {
    try {
        if (!isAuthorizedLibrarian(actorId)) {
            return { success: false, message: 'Unauthorized action.' };
        }

        const note = reason.trim();

        if (!note) return { success: false, message: 'A waiver reason is required.' };

        const loans = readLoans();
        const loan = loans.find((item) => item.id === loanId);

        if (!loan) return { success: false, message: 'Loan record not found.' };

        if (loan.returnedAt === null) {
            return {
                success: false,
                message: 'Record the book return before waiving its final fine.'
            };
        }

        if (loan.fineWaiver) {
            return { success: false, message: 'This fine has already been waived.' };
        }

        const now = new Date();
        const amount = getOutstandingFine(loan, now);

        if (amount <= 0) {
            return { success: false, message: 'There is no outstanding fine.' };
        }

        const fineWaiver: FineWaiver = {
            reason: note,
            waivedAt: now.toISOString(),
            librarianId: actorId,
            amount
        };

        saveLoanRecords(actorId, loans.map((item) =>
            item.id === loanId ? { ...item, fineWaiver } : item
        ));

        return {
            success: true,
            message: `Fine of \u20B1${amount.toFixed(2)} waived successfully.`
        };

    } catch {
        return { success: false, message: 'Unable to waive fine.' };
    }
}