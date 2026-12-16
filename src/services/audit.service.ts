import type { User } from '../types/user';
import { getAccountAuditHistory } from './auth.service';
import { getArchiveReview } from './archive-review.service';
import { getReportHistory } from './reports.service';

/* ========================================
   AUDIT RECORDS
======================================== */

export type AuditCategory = 'Accounts' | 'Archive' | 'Reports' | 'Catalog' | 'Policy';
export type AuditResult = 'Saved' | 'Approved' | 'Rejected' | 'Generated';

export interface AuditRecord {
    id: string;
    loggedAt: string;
    actor: string;
    action: string;
    category: AuditCategory;
    result: AuditResult;
}

const STORAGE_KEY = 'librasense:administrative-audit:v1';
const AUDIT_EVENT = 'librasense:audit-updated';

export const auditCategories: AuditCategory[] = [
    'Accounts', 'Archive', 'Reports', 'Catalog', 'Policy'
];

function isAuditRecord(value: unknown): value is AuditRecord {
    if (!value || typeof value !== 'object') return false;

    const record = value as Partial<AuditRecord>;

    return (
        typeof record.id === 'string' &&
        typeof record.loggedAt === 'string' &&
        Number.isFinite(Date.parse(record.loggedAt)) &&
        typeof record.actor === 'string' &&
        typeof record.action === 'string' &&
        auditCategories.some(category => category === record.category) &&
        ['Saved', 'Approved', 'Rejected', 'Generated'].some(result => result === record.result)
    );
}

function readAdditionalRecords(): AuditRecord[] {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');

    if (!Array.isArray(stored) || !stored.every(isAuditRecord)) {
        throw new Error('Invalid administrative audit records.');
    }

    return stored;
}

/* Future modules can record successful actions here. Do not pass passwords,
   email addresses, private reading histories or search terms. */
export function recordAuditActivity(
    user: User,
    category: 'Catalog' | 'Policy',
    action: string
): boolean {
    const head = user.role === 'head_librarian' && user.accessLevel === 3;
    const operator = (user.role === 'librarian' || user.role === 'library_staff') && user.accessLevel === 2;

    if (user.status !== 'active' || !(head || operator) || (category === 'Policy' && !head) || !action.trim()) {
        return false;
    }

    try {
        const record: AuditRecord = {
            id: crypto.randomUUID(),
            loggedAt: new Date().toISOString(),
            actor: user.fullName,
            action: action.trim(),
            category,
            result: 'Saved'
        };

        localStorage.setItem(STORAGE_KEY, JSON.stringify([...readAdditionalRecords(), record]));
        window.dispatchEvent(new Event(AUDIT_EVENT));
        return true;
    } catch {
        return false;
    }
}

/* ========================================
   EXISTING ADMINISTRATIVE HISTORY
======================================== */

export function getAuditRecords(user: User): {
    records: AuditRecord[];
    unavailable: string[];
} {
    if (user.role !== 'head_librarian' || user.accessLevel !== 3 || user.status !== 'active') {
        throw new Error('Unauthorized audit history request.');
    }

    const records: AuditRecord[] = [];
    const unavailable: string[] = [];

    try {
        for (const entry of getAccountAuditHistory(user.userId)) {
            records.push({
                id: `account:${entry.id}`,
                loggedAt: entry.loggedAt,
                actor: entry.actor,
                action: `${entry.action.charAt(0).toUpperCase()}${entry.action.slice(1)} account ${entry.accountId}`,
                category: 'Accounts',
                result: 'Saved'
            });
        }
    } catch {
        unavailable.push('Account history');
    }

    try {
        for (const entry of getArchiveReview(user).records) {
            if (entry.status === 'Pending' || !entry.reviewedAt || !entry.reviewedBy) continue;

            records.push({
                id: `archive:${entry.id}`,
                loggedAt: entry.reviewedAt,
                actor: entry.reviewedBy,
                action: `${entry.status} archive request for ${entry.bookId}`,
                category: 'Archive',
                result: entry.status
            });
        }
    } catch {
        unavailable.push('Archive decisions');
    }

    try {
        for (const entry of getReportHistory(user.userId)) {
            records.push({
                id: `report:${entry.id}`,
                loggedAt: entry.generatedAt,
                actor: entry.preparedBy,
                action: `Generated ${entry.type} preview (${entry.format})`,
                category: 'Reports',
                result: 'Generated'
            });
        }
    } catch {
        unavailable.push('Report preview history');
    }

    try {
        records.push(...readAdditionalRecords());
    } catch {
        unavailable.push('Additional audit records');
    }

    return {
        records: [...new Map(records.map(record => [record.id, record])).values()]
            .sort((first, second) => Date.parse(second.loggedAt) - Date.parse(first.loggedAt)),
        unavailable
    };
}

/* ========================================
   EXPORT FILTERED AUDIT RECORDS
======================================== */

export function formatAuditDate(value: string): string {
    return new Date(value).toLocaleString('en-GB', {
        timeZone: 'Asia/Manila',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

function escapeCsv(value: string): string {
    const safe = /^\s*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value)
        ? `'${value}`
        : value;

    return `"${safe.replace(/"/g, '""')}"`;
}

export function exportAuditCsv(user: User, records: AuditRecord[]): void {
    if (user.role !== 'head_librarian' || user.accessLevel !== 3 || user.status !== 'active') {
        throw new Error('Unauthorized audit export.');
    }

    if (!records.length) throw new Error('There are no matching audit records to export.');

    const rows = [
        ['Date / Time (Asia/Manila)', 'User', 'Action', 'Result'],
        ...records.map(record => [formatAuditDate(record.loggedAt), record.actor, record.action, record.result])
    ];

    const csv = rows.map(row => row.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'LibraSense-Audit-History.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}