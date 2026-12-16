import { getBookById } from '../data/books';

import {
    getLevelOneAccounts
} from './auth.service';

import {
    getReadingHistory
} from './reading.service';

import {
    getSearchHistory
} from './search-history.service';

import {
    getAllLoans
} from './loan.service';

/* ========================================
   ANALYTICS TYPES
======================================== */

export interface MonthlyUsage {
    key: string;
    month: string;
    reads: number;
    searches: number;
    borrowings: number;
    total: number;
}

export interface CategoryUsage {
    category: string;
    reads: number;
    percentage: number;
}

export interface HeadAnalytics {
    onlineReads: number;
    bookSearches: number;
    borrowings: number;
    returnedLoans: number;
    returnRate: number | null;
    monthlyUsage: MonthlyUsage[];
    categories: CategoryUsage[];
}

/* ========================================
   PHILIPPINE MONTH AND YEAR
======================================== */

function getMonthKey(value: string | Date): string {

    const date = new Date(value);

    const parts = new Intl.DateTimeFormat('en-PH', {
        year: 'numeric',
        month: '2-digit',
        timeZone: 'Asia/Manila'
    }).formatToParts(date);

    const year = parts.find(
        (part) => part.type === 'year'
    )?.value;

    const month = parts.find(
        (part) => part.type === 'month'
    )?.value;

    return `${year}-${month}`;
}

/* ========================================
   LATEST SIX MONTHS
======================================== */

function createMonthlyUsage(
    now: Date
): MonthlyUsage[] {

    const [year, month] = getMonthKey(now)
        .split('-')
        .map(Number);

    return Array.from(
        { length: 6 },
        (_, index) => {

            const date = new Date(
                Date.UTC(
                    year,
                    month - 1 - (5 - index),
                    1
                )
            );

            return {
                key: getMonthKey(date),

                month: date.toLocaleString('en-PH', {
                    month: 'short',
                    timeZone: 'UTC'
                }),

                reads: 0,
                searches: 0,
                borrowings: 0,
                total: 0
            };
        }
    );
}

/* ========================================
   CALCULATE HEAD LIBRARIAN ANALYTICS
======================================== */

export function getHeadAnalytics(
    actorId: number,
    now: Date
): HeadAnalytics {

    const members = getLevelOneAccounts(actorId);

    const memberIds = [
        ...new Set(
            members.map((member) => member.idNumber)
        )
    ];

    const readingRecords = memberIds.flatMap(
        (idNumber) => getReadingHistory(idNumber)
    );

    const searchRecords = memberIds.flatMap(
        (idNumber) => getSearchHistory(idNumber)
    );

    const loans = getAllLoans();

    /* Overall statistics */

    const onlineReads = readingRecords.length;

    const bookSearches = searchRecords.length;

    const borrowings = loans.length;

    const returnedLoans = loans.filter(
        (loan) => loan.returnedAt !== null
    ).length;

    const returnRate = borrowings > 0
        ? Math.round(
            (returnedLoans / borrowings) * 100
        )
        : null;

    /* Monthly resource usage */

    const monthlyUsage = createMonthlyUsage(now);

    const monthMap = new Map(
        monthlyUsage.map(
            (record) => [record.key, record]
        )
    );

    for (const record of readingRecords) {

        const month = monthMap.get(
            getMonthKey(record.lastReadAt)
        );

        if (month) {
            month.reads += 1;
        }
    }

    for (const record of searchRecords) {

        const month = monthMap.get(
            getMonthKey(record.searchedAt)
        );

        if (month) {
            month.searches += 1;
        }
    }

    for (const loan of loans) {

        const month = monthMap.get(
            getMonthKey(loan.borrowedAt)
        );

        if (month) {
            month.borrowings += 1;
        }
    }

    for (const month of monthlyUsage) {

        month.total =
            month.reads +
            month.searches +
            month.borrowings;

    }

    /* Most-read categories */

    const categoryCounts = new Map<string, number>();

    for (const record of readingRecords) {

        const book = getBookById(record.bookId);

        const category =
            book?.category || 'Uncategorized';

        categoryCounts.set(
            category,
            (categoryCounts.get(category) ?? 0) + 1
        );

    }

    const categories: CategoryUsage[] = Array.from(
        categoryCounts.entries()
    ).map(([category, reads]) => ({

        category,

        reads,

        percentage: onlineReads > 0
            ? Math.round(
                (reads / onlineReads) * 100
            )
            : 0

    })).sort(
        (first, second) =>
            second.reads - first.reads ||
            first.category.localeCompare(second.category)
    );

    return {
        onlineReads,
        bookSearches,
        borrowings,
        returnedLoans,
        returnRate,
        monthlyUsage,
        categories
    };
}

/* ========================================
   CSV VALUE FORMATTING
======================================== */

function escapeCsv(
    value: string | number
): string {

    const text = String(value);

    const safeValue =
        /^\s*[=+\-@]/.test(text) ||
        /^[\t\r\n]/.test(text)
            ? `'${text}`
            : text;

    return `"${safeValue.replace(/"/g, '""')}"`;
}

/* ========================================
   EXPORT ANALYTICS
======================================== */

export function exportHeadAnalytics(
    analytics: HeadAnalytics
): void {

    const rows: (string | number)[][] = [

        ['LibraSense Library Analytics'],

        ['Metric', 'Value'],

        ['Online Reads (saved progress records)',
            analytics.onlineReads],

        ['Book Searches (retained unique queries)',
            analytics.bookSearches],

        ['Borrowings', analytics.borrowings],

        ['Returned Loans', analytics.returnedLoans],

        ['Return Rate',
            analytics.returnRate === null
                ? 'N/A'
                : `${analytics.returnRate}%`],

        [],

        ['Monthly Resource Usage'],

        [
            'Month',
            'Reading Records',
            'Search Records',
            'Borrowings',
            'Total'
        ],

        ...analytics.monthlyUsage.map(
            (month) => [
                month.key,
                month.reads,
                month.searches,
                month.borrowings,
                month.total
            ]
        ),

        [],

        ['Most-Read Categories'],

        ['Category', 'Reading Records', 'Percentage'],

        ...analytics.categories.map(
            (category) => [
                category.category,
                category.reads,
                `${category.percentage}%`
            ]
        ),

        [],

        ['Notes'],

        ['Reading and search counts represent retained histories, not complete event logs.']

    ];

    const content = rows.map(
        (row) => row.map(escapeCsv).join(',')
    ).join('\r\n');

    const blob = new Blob(
        ['\uFEFF', content],
        {
            type: 'text/csv;charset=utf-8;'
        }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download =
        `LibraSense-Analytics-${
            new Date().toISOString().slice(0, 10)
        }.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    window.setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}