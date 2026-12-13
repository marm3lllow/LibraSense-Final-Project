
/* ========================================
   LIBRASENSE LOAN TYPES
======================================== */

export type LoanStatus =
    | 'Borrowed'
    | 'Overdue'
    | 'Returned';

/* ========================================
   LOAN RECORD
======================================== */

export interface Loan {
    id: string;
    userId: string;
    bookId: string;

    borrowedAt: string;
    dueAt: string;
    returnedAt: string | null;

    paidFine: number;
}
