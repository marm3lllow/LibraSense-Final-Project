import {
    getCatalogSnapshot,
    getArchivedBooks
} from '../data/books';

import {
    getArchiveDecisionStatus
} from './archive-review.service';

/* ========================================
   INVENTORY CONDITIONS
======================================== */

export type InventoryCondition =
    | 'Good'
    | 'Damaged'
    | 'Missing'
    | 'Outdated'
    | 'Archived';

type CatalogBook =
    ReturnType<typeof getCatalogSnapshot>[number];

interface InventoryBook {
    book: CatalogBook;
    condition: InventoryCondition;
    archived: boolean;
}

/* APPROVED INVENTORY CONDITION */

function getReviewedInventoryCondition(
    bookId: string,
    archivedAt: string,
    reason?: string
): InventoryCondition {

    const status = getArchiveDecisionStatus(
        bookId,
        archivedAt
    );

    if (status !== 'Approved') {

        return 'Good';

    }

    switch (reason) {

        case 'Damaged':
            return 'Damaged';

        case 'Lost':
            return 'Missing';

        case 'Outdated':
            return 'Outdated';

        default:
            return 'Good';

    }

}

/* ========================================
   COMPLETE PHYSICAL INVENTORY
======================================== */

export function getInventoryBooks(
    catalog = getCatalogSnapshot()
): InventoryBook[] {

    const archivedBooks = getArchivedBooks()
        .filter(
            (record) =>
                record.book.format === 'Physical Book'
        );

    const archivedIds = new Set(
        archivedBooks.map(
            (record) => record.book.id
        )
    );

    const activeRecords: InventoryBook[] = catalog

        .filter(
            (book) =>
                book.format === 'Physical Book' &&
                !archivedIds.has(book.id)
        )

        .map((book) => ({
            book,
            condition: 'Good',
            archived: false
        }));

        const archivedRecords: InventoryBook[] =
            archivedBooks.map((record) => ({

                book: record.book,

                condition: getReviewedInventoryCondition(
                    record.bookId,
                    record.archivedAt,
                    record.reason
                ),

                archived: true

            }));

    return [
        ...activeRecords,
        ...archivedRecords
    ].sort(
        (first, second) =>
            first.book.id.localeCompare(second.book.id)
    );
}

/* ========================================
   INVENTORY DISCREPANCIES
======================================== */

export function getInventoryDiscrepancyCount(): number {

    return getInventoryBooks().filter(

        (record) =>

            record.condition === 'Damaged' ||

            record.condition === 'Missing'

    ).length;

}

/* ========================================
   INVENTORY EXPORT
======================================== */

export interface InventoryExportRow {
    id: string;
    title: string;
    location: string;
    condition: InventoryCondition;
}

function escapeCsv(value: string): string {

    const safeValue =
        /^\s*[=+\-@]/.test(value) ||
        /^[\t\r\n]/.test(value)
            ? `'${value}`
            : value;

    return `"${safeValue.replace(/"/g, '""')}"`;
}

export function exportInventoryCsv(
    records: InventoryExportRow[]
): void {

    const headers = [
        'Book ID',
        'Book',
        'Location',
        'Condition'
    ];

    const rows = records.map(
        (record) => [
            record.id,
            record.title,
            record.location,
            record.condition
        ]
    );

    const content = [
        headers,
        ...rows
    ].map(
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
        `LibraSense-Inventory-${new Date()
            .toISOString()
            .slice(0, 10)}.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    window.setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}