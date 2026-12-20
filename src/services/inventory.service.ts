import {
    getCatalogSnapshot,
    getArchivedBooks
} from '../data/books';

import { getCopyConditionRecords, summarizeCopyConditions } from './loan.service';
import type { CopyConditionRecord, CopyConditionSummary } from './loan.service';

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
    | 'Archived'
    | 'Under Repair'
    | 'Withdrawn'
    | 'Unknown';

type CatalogBook =
    ReturnType<typeof getCatalogSnapshot>[number];

interface InventoryBook {
    book: CatalogBook;
    condition: InventoryCondition;
    archived: boolean;
    copies: CopyConditionSummary | null;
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

    let copyRecords: CopyConditionRecord[] | null = null;
    try { copyRecords = getCopyConditionRecords(); } catch { /* Keep unknown condition visible. */ }

    const activeRecords: InventoryBook[] = catalog

        .filter(
            (book) =>
                book.format === 'Physical Book' &&
                !archivedIds.has(book.id)
        )

        .map((book): InventoryBook => {
            const copies = copyRecords ? summarizeCopyConditions(book, copyRecords) : null;
            const condition: InventoryCondition = !copies ? 'Unknown' : copies.lost > 0 ? 'Missing' :
                copies.damaged > 0 ? 'Damaged' : copies.repair > 0 ? 'Under Repair' :
                copies.withdrawn > 0 ? 'Withdrawn' : 'Good';
            return { book, condition, archived: false, copies };
        });

        const archivedRecords: InventoryBook[] =
            archivedBooks.map((record) => ({

                book: record.book,

                condition: getReviewedInventoryCondition(
                    record.bookId,
                    record.archivedAt,
                    record.reason
                ),

                archived: true,
                copies: null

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
            record.condition === 'Missing' ||
            record.condition === 'Under Repair' ||
            Boolean(record.copies && (record.copies.lost + record.copies.damaged + record.copies.repair > 0))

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
    copies?: CopyConditionSummary | null;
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
        'Condition',
        'Total Copies',
        'Usable Copies',
        'Copy Details'
    ];

    const rows = records.map(
        (record) => [
            record.id,
            record.title,
            record.location,
            record.condition,
            record.copies ? String(record.copies.total) : '',
            record.copies ? String(record.copies.usable) : '',
            record.copies ? `Good: ${record.copies.usable}; Damaged: ${record.copies.damaged}; Lost: ${record.copies.lost}; Under Repair: ${record.copies.repair}; Withdrawn: ${record.copies.withdrawn}; Pending Withdrawal: ${record.copies.pendingWithdrawal}` : ''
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
