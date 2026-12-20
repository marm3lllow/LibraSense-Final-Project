
import type {
    ReadingProgress, ManualReadingRecord, ReadingHistoryRecord
} from '../types/reading';

import {
    getEBookById
} from '../data/ebooks';
import { getBookById, isBookArchived } from '../data/books';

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

// Manual reading marks never enter the page-progress storage.
const MANUAL_PREFIX = 'librasense:manual-reading:';
const READING_EVENT = 'librasense:reading-history-changed';

function manualStorageKey(userId: string): string {
    return MANUAL_PREFIX + encodeURIComponent(userId);
}

function announceReadingChange() {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(READING_EVENT));
}

export function subscribeReadingHistory(userId: string, listener: () => void): () => void {
    function onStorage(event: StorageEvent) {
        if (event.key === null || event.key === getStorageKey(userId) ||
            event.key === manualStorageKey(userId)) listener();
    }

    window.addEventListener(READING_EVENT, listener);
    window.addEventListener('storage', onStorage);
    return () => {
        window.removeEventListener(READING_EVENT, listener);
        window.removeEventListener('storage', onStorage);
    };
}

function isManualReadingRecord(value: unknown): value is ManualReadingRecord {
    if (!value || typeof value !== 'object') return false;
    const record = value as Partial<ManualReadingRecord>;
    return record.source === 'manual' &&
        typeof record.userId === 'string' &&
        typeof record.bookId === 'string' &&
        typeof record.lastReadAt === 'string' &&
        Number.isFinite(Date.parse(record.lastReadAt));
}

export function getManualReadingHistory(userId: string): ManualReadingRecord[] {
    const raw = localStorage.getItem(manualStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isManualReadingRecord)) {
        throw new Error('Invalid manual reading history.');
    }
    return parsed.filter(record => record.userId === userId);
}

export function getManualReadingRecord(userId: string, bookId: string): ManualReadingRecord | undefined {
    return getManualReadingHistory(userId).find(record => record.bookId === bookId);
}

export function markBookAsRead(userId: string, bookId: string): boolean {
    try {
        const book = getBookById(bookId);
        if (!userId.trim() || !book || book.format !== 'Physical Book' || isBookArchived(bookId)) return false;
        const records = getManualReadingHistory(userId);
        // One manual mark per user/book. A repeated click keeps the original date.
        if (records.some(record => record.bookId === bookId)) return true;
        const record: ManualReadingRecord = {
            source: 'manual', userId, bookId, lastReadAt: new Date().toISOString()
        };
        localStorage.setItem(manualStorageKey(userId), JSON.stringify([record, ...records]));
        announceReadingChange();
        return true;
    } catch {
        return false;
    }
}

export function removeManualReadingMark(userId: string, bookId: string): boolean {
    try {
        const records = getManualReadingHistory(userId).filter(record => record.bookId !== bookId);
        localStorage.setItem(manualStorageKey(userId), JSON.stringify(records));
        announceReadingChange();
        return true;
    } catch {
        return false;
    }
}

export function getCombinedReadingHistory(userId: string): ReadingHistoryRecord[] {
    const online: ReadingHistoryRecord[] = getReadingHistory(userId).map(record => ({
        ...record, source: 'online' as const
    }));
    const readings: ReadingHistoryRecord[] = [...online, ...getManualReadingHistory(userId)];
    readings.sort((first, second) => Date.parse(second.lastReadAt) - Date.parse(first.lastReadAt));
    const unique = new Map<string, ReadingHistoryRecord>();
    for (const record of readings) {
        if (!unique.has(record.bookId)) unique.set(record.bookId, record);
    }
    return [...unique.values()];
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
        announceReadingChange();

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
        localStorage.removeItem(manualStorageKey(userId));
        announceReadingChange();

        return true;

    } catch {

        return false;
    }
}
