import { getArchivedBooks } from '../data/books';
import { getAllLoans } from './loan.service';
import type { User } from '../types/user';

export type ReviewStatus = 'Pending' | 'Approved' | 'Rejected';
export type ArchiveDecision = Exclude<ReviewStatus, 'Pending'>;

export interface ArchiveReviewRecord {
    id: string;
    bookId: string;
    title: string;
    author: string;
    reason: string;
    archivedAt: string;
    lastUsed: string | null;
    status: ReviewStatus;
    reviewedAt: string | null;
    reviewedBy: string | null;
    note: string;
}

const STORAGE_KEY = 'librasense:archive-decisions:v1';
const REVIEW_EVENT = 'librasense:archive-review-updated';

function authorize(user: User): void {
    if (
        user.role !== 'head_librarian' ||
        user.accessLevel !== 3 ||
        user.status !== 'active'
    ) {
        throw new Error('Unauthorized archive review.');
    }
}

function validDate(value: unknown): value is string {
    return typeof value === 'string' &&
        Number.isFinite(Date.parse(value));
}

function isDecision(value: unknown): value is ArchiveReviewRecord {
    if (typeof value !== 'object' || value === null) return false;

    const record = value as Partial<ArchiveReviewRecord>;

    return (
        typeof record.id === 'string' &&
        typeof record.bookId === 'string' &&
        typeof record.title === 'string' &&
        typeof record.author === 'string' &&
        typeof record.reason === 'string' &&
        validDate(record.archivedAt) &&
        (record.lastUsed === null || validDate(record.lastUsed)) &&
        (record.status === 'Approved' || record.status === 'Rejected') &&
        validDate(record.reviewedAt) &&
        typeof record.reviewedBy === 'string' &&
        typeof record.note === 'string'
    );
}

function readDecisions(): ArchiveReviewRecord[] {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return [];

    const parsed: unknown = JSON.parse(stored);

    if (!Array.isArray(parsed) || !parsed.every(isDecision)) {
        throw new Error('Invalid archive decision records.');
    }

    return parsed;
}

/* ========================================
   INVENTORY REVIEW STATUS
======================================== */

export function getArchiveDecisionStatus(
    bookId: string,
    archivedAt: string
): ReviewStatus | 'Review Unavailable' {
    try {
        const id = JSON.stringify([bookId, archivedAt]);

        return readDecisions().find(
            record => record.id === id
        )?.status ?? 'Pending';
    } catch {
        return 'Review Unavailable';
    }
}

export function subscribeArchiveDecisions(
    listener: () => void
): () => void {
    function handleStorage(event: StorageEvent) {
        if (event.key === STORAGE_KEY || event.key === null) {
            listener();
        }
    }

    window.addEventListener(REVIEW_EVENT, listener);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', listener);

    return () => {
        window.removeEventListener(REVIEW_EVENT, listener);
        window.removeEventListener('storage', handleStorage);
        window.removeEventListener('focus', listener);
    };
}

export function getArchiveReview(user: User): {
    records: ArchiveReviewRecord[];
    archivedCount: number;
    usageUnavailable: boolean;
} {
    authorize(user);

    const archives = getArchivedBooks();
    const decisions = readDecisions();
    const decidedIds = new Set(decisions.map(record => record.id));
    const lastActivity = new Map<string, string>();
    let usageUnavailable = false;

    try {
        for (const loan of getAllLoans()) {
            const latest = loan.returnedAt ?? loan.borrowedAt;
            const previous = lastActivity.get(loan.bookId);

            if (!previous || Date.parse(latest) > Date.parse(previous)) {
                lastActivity.set(loan.bookId, latest);
            }
        }
    } catch {
        usageUnavailable = true;
    }

    const pending: ArchiveReviewRecord[] = archives.flatMap(record => {
        // A later withdrawal of the same book is a separate review.
        const id = JSON.stringify([record.bookId, record.archivedAt]);
        if (decidedIds.has(id)) return [];

        return [{
            id,
            bookId: record.bookId,
            title: record.book.title,
            author: record.book.author,
            reason: record.reason ?? 'Not recorded',
            archivedAt: record.archivedAt,
            lastUsed: lastActivity.get(record.bookId) ?? null,
            status: 'Pending' as const,
            reviewedAt: null,
            reviewedBy: null,
            note: ''
        }];
    });

    return {
        records: [...pending, ...decisions].sort((a, b) =>
            Date.parse(b.reviewedAt ?? b.archivedAt) -
            Date.parse(a.reviewedAt ?? a.archivedAt)
        ),
        archivedCount: archives.length,
        usageUnavailable
    };
}

export function recordArchiveDecision(
    user: User,
    id: string,
    decision: ArchiveDecision,
    note: string
): ArchiveReviewRecord {
    authorize(user);

    if (decision !== 'Approved' && decision !== 'Rejected') {
        throw new Error('Invalid archive decision.');
    }

    const comment = note.trim();
    if (decision === 'Rejected' && !comment) {
        throw new Error('Enter a reason for rejecting this archive request.');
    }
    if (comment.length > 500) {
        throw new Error('Review notes must not exceed 500 characters.');
    }

    const pending = getArchiveReview(user).records.find(record =>
        record.id === id && record.status === 'Pending'
    );

    if (!pending) {
        throw new Error('This record is no longer pending review. Refresh the list.');
    }

    const decisions = readDecisions();
    if (decisions.some(record => record.id === id)) {
        throw new Error('A decision has already been recorded.');
    }

    const reviewed: ArchiveReviewRecord = {
        ...pending,
        status: decision,
        reviewedAt: new Date().toISOString(),
        reviewedBy: user.fullName,
        note: comment
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify([...decisions, reviewed]));
    window.dispatchEvent(new Event(REVIEW_EVENT));
    return reviewed;
}