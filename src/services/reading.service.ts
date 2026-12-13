
import type {
    ReadingProgress
} from '../types/reading';

import {
    getEBookById
} from '../data/ebooks';

/* ========================================
   READING PROGRESS STORAGE
======================================== */

const STORAGE_PREFIX =
    'librasense:reading-progress:';

function getStorageKey(
    userId: string
): string {

    return STORAGE_PREFIX +
        encodeURIComponent(userId);
}

/* ========================================
   VALIDATE READING RECORD
======================================== */

function isReadingProgress(
    value: unknown
): value is ReadingProgress {

    if (
        typeof value !== 'object' ||
        value === null
    ) {
        return false;
    }

    const record =
        value as Partial<ReadingProgress>;

    return (
        typeof record.userId === 'string' &&
        typeof record.bookId === 'string' &&

        typeof record.lastPage === 'number' &&
        Number.isInteger(record.lastPage) &&
        record.lastPage >= 1 &&

        typeof record.totalPages === 'number' &&
        Number.isInteger(record.totalPages) &&
        record.totalPages >= record.lastPage &&

        typeof record.startedAt === 'string' &&
        Number.isFinite(
            Date.parse(record.startedAt)
        ) &&

        typeof record.lastReadAt === 'string' &&
        Number.isFinite(
            Date.parse(record.lastReadAt)
        ) &&

        typeof record.completed === 'boolean'
    );
}

/* ========================================
   LOAD USER READING HISTORY
======================================== */

export function getReadingHistory(
    userId: string
): ReadingProgress[] {

    const stored = localStorage.getItem(
        getStorageKey(userId)
    );

    if (!stored) {
        return [];
    }

    const parsed: unknown =
        JSON.parse(stored);

    if (
        !Array.isArray(parsed) ||
        !parsed.every(isReadingProgress)
    ) {
        throw new Error(
            'Invalid reading history.'
        );
    }

    return parsed
        .filter(
            (record) =>
                record.userId === userId
        )
        .sort(
            (first, second) =>
                Date.parse(second.lastReadAt) -
                Date.parse(first.lastReadAt)
        );
}

/* ========================================
   RETRIEVE INDIVIDUAL BOOK PROGRESS
======================================== */

export function getReadingProgress(
    userId: string,
    bookId: string
): ReadingProgress | undefined {

    return getReadingHistory(userId).find(
        (record) => record.bookId === bookId
    );
}

/* ========================================
   RESUME READING
======================================== */

export function getResumePage(
    userId: string,
    bookId: string
): number {

    const ebook = getEBookById(bookId);

    if (!ebook || ebook.pages.length === 0) {
        return 1;
    }

    const progress = getReadingProgress(
        userId,
        bookId
    );

    return Math.min(
        ebook.pages.length,
        Math.max(
            1,
            progress?.lastPage ?? 1
        )
    );
}

/* ========================================
   SAVE READING PROGRESS
======================================== */

export function saveReadingProgress(
    userId: string,
    bookId: string,
    page: number
): boolean {

    try {

        const ebook = getEBookById(bookId);

        if (
            !ebook ||
            !Number.isInteger(page) ||
            page < 1 ||
            page > ebook.pages.length
        ) {
            return false;
        }

        const records =
            getReadingHistory(userId);

        const existing = records.find(
            (record) =>
                record.bookId === bookId
        );

        const now =
            new Date().toISOString();

        const progress: ReadingProgress = {
            userId,
            bookId,

            lastPage: page,

            totalPages:
                ebook.pages.length,

            startedAt:
                existing?.startedAt ?? now,

            lastReadAt: now,

            completed:
                existing?.completed === true ||
                page === ebook.pages.length
        };

        const updatedRecords = [
            progress,

            ...records.filter(
                (record) =>
                    record.bookId !== bookId
            )
        ];

        localStorage.setItem(
            getStorageKey(userId),

            JSON.stringify(
                updatedRecords
            )
        );

        return true;

    } catch {

        return false;
    }
}

/* ========================================
   READING PROGRESS PERCENTAGE
======================================== */

export function getReadingPercentage(
    progress: ReadingProgress
): number {

    if (progress.totalPages <= 0) {
        return 0;
    }

    if (progress.completed) {
        return 100;
    }

    return Math.min(
        100,
        Math.max(
            0,

            Math.round(
                (
                    progress.lastPage /
                    progress.totalPages
                ) * 100
            )
        )
    );
}

/* ========================================
   CLEAR USER READING HISTORY
======================================== */

export function clearReadingHistory(
    userId: string
): boolean {

    try {

        localStorage.removeItem(
            getStorageKey(userId)
        );

        return true;

    } catch {

        return false;
    }
}
