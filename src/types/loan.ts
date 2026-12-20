/* ========================================
   LIBRASENSE LOAN TYPES
======================================== */

export type LoanStatus =
    | 'Borrowed'
    | 'Overdue'
    | 'Returned'
    | 'Lost'
    | 'Damaged'
    | 'Resolved';

/* ========================================
   LOAN RECORD
======================================== */

export type BookIssueKind = 'Lost' | 'Damaged';
export type BookIssueStatus = 'Pending' | 'Confirmed' | 'Declined' | 'Resolved';
export type BookIssueDisposition = 'Restored' | 'Unavailable';

export type UnusableCopyCondition = 'Lost' | 'Damaged' | 'Under Repair' | 'Withdrawn';

export interface CopyConditionNote { at: string; by: number; note: string }
export interface CopyWithdrawalRequest {
    id: string;
    status: 'Pending' | 'Approved' | 'Declined';
    requested: CopyConditionNote;
    reviewed?: CopyConditionNote;
}

export interface BookIssue {
    id: string;
    kind: BookIssueKind;
    status: BookIssueStatus;
    remarks: string;
    reportedAt: string;
    reportedBy: number;
    reporter: 'member' | 'staff';
    decision?: { at: string; by: number; note: string };
    repair?: CopyConditionNote;
    restoredToStock?: CopyConditionNote;
    withdrawals?: CopyWithdrawalRequest[];
    assessment?: { amount: number; note: string; at: string; by: number };
    settlement?: { disposition: BookIssueDisposition; note: string; receipt: string; amount: number; at: string; by: number };
}

export interface Loan {
    id: string;
    userId: string;
    bookId: string;

    borrowedAt: string;
    dueAt: string;
    returnedAt: string | null;

    paidFine: number;
    bookIssues?: BookIssue[];
}
