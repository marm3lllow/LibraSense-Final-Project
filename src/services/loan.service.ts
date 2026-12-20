import type { Loan, LoanStatus, BookIssue, BookIssueKind, BookIssueDisposition, UnusableCopyCondition, CopyWithdrawalRequest } from '../types/loan';
import { isAuthorizedLibrarian, isAuthorizedLibraryOperator, getActiveUser } from './auth.service';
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

function validIssue(value: unknown): value is BookIssue {
    if (!value || typeof value !== 'object') return false;
    const issue = value as BookIssue;
    const stamp = (at: unknown) => typeof at === 'string' && Number.isFinite(Date.parse(at));
    const note = (text: unknown) => typeof text === 'string' && text.trim().length > 0;
    const actor = (by: unknown) => typeof by === 'number' && Number.isFinite(by);
    if (typeof issue.id !== 'string' || !['Lost', 'Damaged'].includes(issue.kind) ||
        !['Pending', 'Confirmed', 'Declined', 'Resolved'].includes(issue.status) ||
        !note(issue.remarks) || !stamp(issue.reportedAt) || !actor(issue.reportedBy) ||
        !['member','staff'].includes(issue.reporter)) return false;
    if (issue.status !== 'Pending' && (!issue.decision || !stamp(issue.decision.at) ||
        !actor(issue.decision.by) || !note(issue.decision.note))) return false;
    if (issue.assessment && (!Number.isFinite(issue.assessment.amount) ||
        issue.assessment.amount < 0 || !note(issue.assessment.note) ||
        !stamp(issue.assessment.at) || !actor(issue.assessment.by))) return false;
    if (issue.status === 'Resolved' && (!issue.assessment || !issue.settlement ||
        !['Restored','Unavailable'].includes(issue.settlement.disposition) ||
        !note(issue.settlement.note) || typeof issue.settlement.receipt !== 'string' ||
        issue.settlement.amount !== issue.assessment.amount ||
        !stamp(issue.settlement.at) || !actor(issue.settlement.by))) return false;
    const validNote = (value: unknown): boolean => {
        if (!value || typeof value !== 'object') return false;
        const record = value as { at?: unknown; by?: unknown; note?: unknown };
        return stamp(record.at) && actor(record.by) && note(record.note);
    };
    const verified = issue.status === 'Confirmed' || issue.status === 'Resolved';
    if (issue.repair !== undefined && (!verified || issue.kind !== 'Damaged' || !validNote(issue.repair))) return false;
    if (issue.restoredToStock !== undefined && (issue.status !== 'Resolved' ||
        issue.settlement?.disposition !== 'Unavailable' || !validNote(issue.restoredToStock))) return false;
    if (issue.withdrawals !== undefined) {
        if (!verified || !Array.isArray(issue.withdrawals)) return false;
        const ids = new Set<string>();
        for (let i = 0; i < issue.withdrawals.length; i++) {
            const request = issue.withdrawals[i];
            if (!request || typeof request.id !== 'string' || ids.has(request.id) ||
                !['Pending','Approved','Declined'].includes(request.status) || !validNote(request.requested) ||
                (request.status === 'Pending' ? request.reviewed !== undefined : !validNote(request.reviewed)) ||
                (i < issue.withdrawals.length - 1 && request.status !== 'Declined')) return false;
            ids.add(request.id);
        }
        const latest = issue.withdrawals[issue.withdrawals.length - 1];
        if (latest && latest.status !== 'Declined' &&
            (issue.restoredToStock || issue.settlement?.disposition === 'Restored')) return false;
    }
    return true;
}

export function getBookIssue(loan: Loan): BookIssue | undefined {
    const issues = loan.bookIssues;
    return issues?.[issues.length - 1];
}

export function getIssueLabel(loan: Loan): string | undefined {
    const issue = getBookIssue(loan);
    if (!issue) return undefined;
    if (issue.status === 'Pending') return `${issue.kind} (Pending Verification)`;
    if (issue.status === 'Confirmed') return `${issue.kind} (Confirmed)`;
    if (issue.status === 'Resolved') return `${issue.kind} (Resolved)`;
    return undefined;
}

export function hasOpenBookIssue(loan: Loan): boolean {
    const status = getBookIssue(loan)?.status;
    return status === 'Pending' || status === 'Confirmed';
}

// Pending claims are still ordinary circulating loans. Verified copies are
// accounted for separately, not counted twice as both circulating and missing.
export function isCirculatingLoan(loan: Loan): boolean {
    const status = getBookIssue(loan)?.status;
    return loan.returnedAt === null && status !== 'Confirmed' && status !== 'Resolved';
}

export function latestCopyWithdrawal(issue: BookIssue): CopyWithdrawalRequest | undefined {
    const requests = issue.withdrawals;
    return requests?.[requests.length - 1];
}

// The financial settlement and the physical condition are separate. Each
// verified loan incident represents one copy, never every copy of a title.
export function getUnavailableCopyCondition(issue?: BookIssue): UnusableCopyCondition | null {
    if (!issue || (issue.status !== 'Confirmed' && issue.status !== 'Resolved') ||
        issue.settlement?.disposition === 'Restored' || issue.restoredToStock) return null;
    if (latestCopyWithdrawal(issue)?.status === 'Approved') return 'Withdrawn';
    return issue.repair ? 'Under Repair' : issue.kind;
}

export interface CopyConditionRecord {
    loanId: string;
    bookId: string;
    memberId: string;
    issue: BookIssue;
    condition: UnusableCopyCondition;
}

export function getCopyConditionRecords(): CopyConditionRecord[] {
    return readLoans().flatMap(loan => {
        const issue = getBookIssue(loan);
        const condition = getUnavailableCopyCondition(issue);
        return issue && condition ? [{ loanId: loan.id, bookId: loan.bookId, memberId: loan.userId, issue, condition }] : [];
    });
}

export type CopyConditionSummary = {
    total: number;
    usable: number;
    lost: number;
    damaged: number;
    repair: number;
    withdrawn: number;
    pendingWithdrawal: number;
};

export function summarizeCopyConditions(book: { id: string; totalCopies?: number }, records: readonly CopyConditionRecord[]): CopyConditionSummary {
    const total = Number.isInteger(book.totalCopies) && (book.totalCopies ?? 0) > 0 ? book.totalCopies! : 1;
    const summary: CopyConditionSummary = { total, usable: total, lost: 0, damaged: 0, repair: 0, withdrawn: 0, pendingWithdrawal: 0 };
    for (const record of records) {
        if (record.bookId !== book.id) continue;
        summary.usable = Math.max(0, summary.usable - 1);
        if (record.condition === 'Lost') summary.lost++;
        if (record.condition === 'Damaged') summary.damaged++;
        if (record.condition === 'Under Repair') summary.repair++;
        if (record.condition === 'Withdrawn') summary.withdrawn++;
        if (latestCopyWithdrawal(record.issue)?.status === 'Pending') summary.pendingWithdrawal++;
    }
    return summary;
}

export function getUnavailableCopyCount(bookId: string): number {
    return getCopyConditionRecords().filter(record => record.bookId === bookId).length;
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
        (loan.bookIssues === undefined || (Array.isArray(loan.bookIssues) && loan.bookIssues.every(validIssue))) &&
        (loan.finePayments === undefined || (
            Array.isArray(loan.finePayments) &&
            loan.finePayments.every(isFinePayment)
        )) &&
        (loan.fineWaiver === undefined || (
          (
    loan.returnedAt !== null ||
    loan.bookIssues?.some(issue => issue.status === 'Resolved') === true
) &&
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
    return loan.returnedAt === null && getBookIssue(loan)?.status !== 'Resolved';
}

export function getActiveLoans(userId: string): Loan[] {
    return getUserLoans(userId).filter(isActiveLoan);
}

export function getActiveLoanCount(userId: string): number {
    return getActiveLoans(userId).length;
}

export function getBorrowingHistory(userId: string): Loan[] {
    return getUserLoans(userId)
        .filter((loan) => !isActiveLoan(loan))
        .sort((first, second) =>
            Date.parse(second.returnedAt ?? '') -
            Date.parse(first.returnedAt ?? '')
        );
}

// Dynamic loan status
export function getLoanStatus(loan: Loan, now: Date = new Date()): LoanStatus {
    const issue = getBookIssue(loan);
    if (issue?.status === 'Resolved') return 'Resolved';
    if (issue?.status === 'Confirmed') return issue.kind;
    if (loan.returnedAt !== null) return 'Returned';
    return now.getTime() > Date.parse(loan.dueAt) ? 'Overdue' : 'Borrowed';
}

// Overdue fine calculation
export function getOverdueDays(loan: Loan, now: Date = new Date()): number {
    const issue = getBookIssue(loan);
    const verifiedAt = issue && (issue.status === 'Confirmed' || issue.status === 'Resolved') ? issue.decision?.at : undefined;
    const endTime = verifiedAt ? Date.parse(verifiedAt) : loan.returnedAt ? Date.parse(loan.returnedAt) : now.getTime();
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
        readLoans().filter(isCirculatingLoan).map((loan) => loan.bookId)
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

        if (isActiveLoan(loan)) {
            return {
                success: false,
                message: 'Close the loan or resolve the book issue before settling its final fine.'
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

        if (isActiveLoan(loan)) {
            return {
                success: false,
                message: 'Close the loan or resolve the book issue before waiving its final fine.'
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


// Book condition incidents are distinct from overdue fines. All mutations use
// the exact loan ID and reread the current record before saving.
type IssueResult = { success: boolean; message: string };
const failure = (message: string): IssueResult => ({ success: false, message });
const saved = (message: string): IssueResult => ({ success: true, message });

function writeIssue(loans: PenaltyLoan[], loan: PenaltyLoan, issue: BookIssue, append = false) {
    const issues = loan.bookIssues ?? [];
    const next = append ? [...issues, issue] : [...issues.slice(0, -1), issue];
    const updated = loans.map(item => item.id === loan.id ? { ...item, bookIssues: next } : item);
    if (!updated.every(isLoan)) throw new Error('Invalid issue record.');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

export function reportBookIssue(actorId: number, loanId: string, kind: BookIssueKind, remarks: string): IssueResult {
    try {
        const actor = getActiveUser(actorId);
        if (!actor || (actor.accessLevel !== 1 && !isAuthorizedLibraryOperator(actorId))) return failure('Unauthorized report.');
        const loans = readLoans();
        const loan = loans.find(item => item.id === loanId);
        if (!loan || (actor.accessLevel === 1 && loan.userId !== actor.idNumber)) return failure('Loan not found.');
        if (!isCirculatingLoan(loan) || hasOpenBookIssue(loan)) return failure('This loan already has an issue or is closed.');
        if (kind !== 'Lost' && kind !== 'Damaged') return failure('Select a valid book condition.');
        if (!remarks.trim()) return failure('Describe the incident.');
        writeIssue(loans, loan, {
            id: crypto.randomUUID(), kind, status: 'Pending', remarks: remarks.trim(),
            reportedAt: new Date().toISOString(), reportedBy: actorId,
            reporter: actor.accessLevel === 1 ? 'member' : 'staff'
        }, true);
        return saved('Report submitted for librarian verification.');
    } catch { return failure('Unable to save the book issue.'); }
}

function updateIssue(actorId: number, loanId: string, issueId: string, transform: (issue: BookIssue) => BookIssue | string, role: 'operator' | 'head' = 'operator'): IssueResult {
    try {
        const actor = getActiveUser(actorId);
        if (role === 'head' ? !(actor?.role === 'head_librarian' && actor.accessLevel === 3) : !isAuthorizedLibraryOperator(actorId)) return failure('Unauthorized action.');
        const loans = readLoans();
        const loan = loans.find(item => item.id === loanId);
        const issue = loan && getBookIssue(loan);
        if (!loan || !issue || issue.id !== issueId || loan.returnedAt !== null) return failure('The issue has changed. Refresh the records.');
        const next = transform(issue);
        if (typeof next === 'string') return failure(next);
        writeIssue(loans, loan, next);
        return saved('Book issue updated successfully.');
    } catch { return failure('Unable to update the book issue.'); }
}

export function reviewBookIssue(actorId: number, loanId: string, issueId: string, decision: 'Confirmed' | 'Declined', note: string): IssueResult {
    return updateIssue(actorId, loanId, issueId, issue => {
        if (issue.status !== 'Pending') return 'Only pending reports can be verified.';
        if (decision !== 'Confirmed' && decision !== 'Declined') return 'Invalid decision.';
        if (!note.trim()) return 'Add a verification or decline note.';
        return { ...issue, status: decision, decision: { at: new Date().toISOString(), by: actorId, note: note.trim() } };
    });
}

export function assessBookIssue(actorId: number, loanId: string, issueId: string, amount: number, note: string): IssueResult {
    return updateIssue(actorId, loanId, issueId, issue => {
        if (issue.status !== 'Confirmed') return 'Verify the report before assessing charges.';
        if (!Number.isFinite(amount) || amount < 0 || !note.trim()) return 'Enter a nonnegative policy-based charge and assessment note.';
        return { ...issue, assessment: { amount: Math.round(amount * 100) / 100, note: note.trim(), by: actorId, at: new Date().toISOString() } };
    });
}

export function settleBookIssue(actorId: number, loanId: string, issueId: string, disposition: BookIssueDisposition, note: string, receipt: string): IssueResult {
    return updateIssue(actorId, loanId, issueId, issue => {
        if (issue.status !== 'Confirmed' || !issue.assessment) return 'Verify and assess the issue first.';
        if (disposition !== 'Restored' && disposition !== 'Unavailable') return 'Select the actual copy disposition.';
        const withdrawal = latestCopyWithdrawal(issue);
        if (disposition === 'Restored' && withdrawal && withdrawal.status !== 'Declined')
            return 'This copy has a pending or approved withdrawal and cannot be restored.';
        if (!note.trim()) return 'Describe the resolution.';
        if (issue.assessment.amount > 0 && !receipt.trim()) return 'Enter the official receipt or settlement reference.';
        return { ...issue, status: 'Resolved', settlement: {
            disposition, note: note.trim(), receipt: receipt.trim(), amount: issue.assessment.amount,
            by: actorId, at: new Date().toISOString()
        } };
    });
}

export function markCopyUnderRepair(actorId: number, loanId: string, issueId: string, note: string): IssueResult {
    return updateIssue(actorId, loanId, issueId, issue => {
        if (getUnavailableCopyCondition(issue) !== 'Damaged') return 'Only a verified damaged copy can be sent for repair.';
        if (latestCopyWithdrawal(issue)?.status === 'Pending') return 'Wait for the withdrawal decision first.';
        if (!note.trim()) return 'Enter the repair details.';
        return { ...issue, repair: { at: new Date().toISOString(), by: actorId, note: note.trim() } };
    });
}

export function requestCopyWithdrawal(actorId: number, loanId: string, issueId: string, note: string): IssueResult {
    return updateIssue(actorId, loanId, issueId, issue => {
        const condition = getUnavailableCopyCondition(issue);
        if (!condition || condition === 'Withdrawn') return 'Only a verified unavailable copy can be requested for withdrawal.';
        if (latestCopyWithdrawal(issue)?.status === 'Pending') return 'A withdrawal request is already awaiting review.';
        if (!note.trim()) return 'Enter the reason for permanent withdrawal.';
        return { ...issue, withdrawals: [...(issue.withdrawals ?? []), {
            id: crypto.randomUUID(), status: 'Pending', requested: { at: new Date().toISOString(), by: actorId, note: note.trim() }
        }] };
    });
}

export function reviewCopyWithdrawal(actorId: number, loanId: string, issueId: string, requestId: string, decision: 'Approved' | 'Declined', note: string): IssueResult {
    return updateIssue(actorId, loanId, issueId, issue => {
        const request = latestCopyWithdrawal(issue);
        if (!request || request.id !== requestId || request.status !== 'Pending' || !getUnavailableCopyCondition(issue))
            return 'This request is no longer pending. Refresh the records.';
        if (!['Approved','Declined'].includes(decision) || !note.trim()) return 'Enter a valid decision and review note.';
        return { ...issue, withdrawals: [...(issue.withdrawals ?? []).slice(0,-1), {
            ...request, status: decision, reviewed: { at: new Date().toISOString(), by: actorId, note: note.trim() }
        }] };
    }, 'head');
}

// Physical recovery can occur after the member's charge has been settled.
// Do not rewrite the historical financial settlement.
export function restoreSettledCopy(actorId: number, loanId: string, issueId: string, note: string): IssueResult {
    return updateIssue(actorId, loanId, issueId, issue => {
        if (issue.status !== 'Resolved' || !getUnavailableCopyCondition(issue)) return 'Only a settled unavailable copy can be restored here.';
        const withdrawal = latestCopyWithdrawal(issue);
        if (withdrawal && withdrawal.status !== 'Declined') return 'A pending or approved withdrawal prevents restoration.';
        if (!note.trim()) return 'Record the recovery, completed repair or replacement inspection.';
        return { ...issue, restoredToStock: { at: new Date().toISOString(), by: actorId, note: note.trim() } };
    });
}
