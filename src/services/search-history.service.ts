
/* ========================================
   LIBRASENSE SEARCH HISTORY
======================================== */

export interface SearchHistoryRecord {
    query: string;
    searchedAt: string;
}

/* ========================================
   STORAGE CONFIGURATION
======================================== */

const STORAGE_PREFIX =
    'librasense:search-history:';

const MAX_HISTORY_RECORDS = 50;

function getStorageKey(userId: string): string {

    return STORAGE_PREFIX +
        encodeURIComponent(userId);
}

/* ========================================
   VALIDATE SEARCH RECORD
======================================== */

function isSearchHistoryRecord(
    value: unknown
): value is SearchHistoryRecord {

    if (
        typeof value !== 'object' ||
        value === null
    ) {
        return false;
    }

    const record =
        value as Partial<SearchHistoryRecord>;

    return (
        typeof record.query === 'string' &&
        record.query.trim().length > 0 &&
        typeof record.searchedAt === 'string' &&
        Number.isFinite(
            Date.parse(record.searchedAt)
        )
    );
}

/* ========================================
   GET USER SEARCH HISTORY
======================================== */

export function getSearchHistory(
    userId: string
): SearchHistoryRecord[] {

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
        !parsed.every(isSearchHistoryRecord)
    ) {
        throw new Error(
            'Invalid search history records.'
        );
    }

    return parsed.sort(
        (first, second) =>
            Date.parse(second.searchedAt) -
            Date.parse(first.searchedAt)
    );
}

/* ========================================
   SAVE SEARCH HISTORY
======================================== */

export function saveSearchHistory(
    userId: string,
    query: string
): boolean {

    const normalizedQuery =
        query.trim().replace(/\s+/g, ' ');

    if (!normalizedQuery) {
        return false;
    }

    try {

        const records =
            getSearchHistory(userId);

        const updatedRecords = [
            {
                query: normalizedQuery,
                searchedAt:
                    new Date().toISOString()
            },

            ...records.filter(
                (record) =>
                    record.query.toLowerCase() !==
                    normalizedQuery.toLowerCase()
            )

        ].slice(0, MAX_HISTORY_RECORDS);

        localStorage.setItem(
            getStorageKey(userId),
            JSON.stringify(updatedRecords)
        );

        return true;

    } catch {

        return false;
    }
}

/* ========================================
   CLEAR USER SEARCH HISTORY
======================================== */

export function clearSearchHistory(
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

export function removeSearchHistory(userId: string, query: string): boolean {
    try {
        const records = getSearchHistory(userId).filter(
            record => record.query.toLowerCase() !== query.trim().toLowerCase()
        );
        localStorage.setItem(getStorageKey(userId), JSON.stringify(records));
        return true;
    } catch {
        return false;
    }
}
