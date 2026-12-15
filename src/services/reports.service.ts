import { getArchivedBooks, getBookById, getEffectiveBookStatus } from '../data/books';
import { getLevelOneAccounts } from './auth.service';
import { getReadingHistory } from './reading.service';
import { getSearchHistory } from './search-history.service';
import { getAllLoans, getLoanFine, getOutstandingFine, getBorrowedBookIds } from './loan.service';
import { getReservedBookIds } from './reservation.service';
import { getInventoryBooks } from './inventory.service';
import { getArchiveReview } from './archive-review.service';
import type { User } from '../types/user';

export const reportTypes = ['Circulation Report', 'Reading Usage', 'Inventory Summary', 'Archive Decisions', 'Fines and Payments'] as const;
export type ReportType = typeof reportTypes[number];
export type ReportFormat = 'PDF' | 'CSV';
export interface LibraryReport {
    id: string;
    type: ReportType;
    format: ReportFormat;
    period: string;
    generatedAt: string;
    preparedBy: string;
    summary: [string, string][];
    headers: string[];
    rows: string[][];
    note: string;
}
export type ReportHistory = Pick<LibraryReport, 'id' | 'type' | 'format' | 'period' | 'generatedAt' | 'preparedBy'>;

export function manilaDay(value: Date): string {
    const parts = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value);
    return ['year', 'month', 'day'].map(key => parts.find(part => part.type === key)?.value ?? '').join('-');
}

function displayDate(value: string): string {
    return new Date(value).toLocaleString('en-GB', { timeZone: 'Asia/Manila', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
}
const money = (value: number) => value.toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });

export function generateReport(user: User, type: ReportType, format: ReportFormat, from: string, to: string): LibraryReport {
    if (user.role !== 'head_librarian' || user.accessLevel !== 3 || user.status !== 'active') throw new Error('Unauthorized report request.');
    const now = new Date();
    const today = manilaDay(now);
    const snapshot = type === 'Inventory Summary';
    if (!snapshot && (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to || to > today || !Number.isFinite(Date.parse(from)) || !Number.isFinite(Date.parse(to)))) {
        throw new Error('Select a valid date range ending today or earlier.');
    }
    const inRange = (value: string) => {
        const day = manilaDay(new Date(value));
        return day >= from && day <= to;
    };
    const report: LibraryReport = {
        id: `${now.getTime()}-${Math.random().toString(36).slice(2, 9)}`,
        type, format, period: snapshot ? `Current snapshot — ${today}` : `${from} to ${to}`,
        generatedAt: now.toISOString(), preparedBy: user.fullName,
        summary: [], headers: [], rows: [], note: ''
    };
    const title = (id: string) => getBookById(id)?.title ?? getArchivedBooks().find(record => record.book.id === id)?.book.title ?? id;

    if (type === 'Circulation Report') {
        const allLoans = getAllLoans();
        const loans = allLoans.filter(loan => inRange(loan.borrowedAt));
        const returned = allLoans.filter(loan => loan.returnedAt && inRange(loan.returnedAt)).length;
        const open = loans.filter(loan => !loan.returnedAt);
        report.summary = [['Books issued in range', String(loans.length)], ['Returns in range (all loans)', String(returned)], ['Currently on loan (issued in range)', String(open.length)], ['Currently overdue (issued in range)', String(open.filter(loan => Date.parse(loan.dueAt) < now.getTime()).length)]];
        report.headers = ['Book ID', 'Book', 'Issue date', 'Due date', 'Current status'];
        report.rows = loans.map(loan => [loan.bookId, title(loan.bookId), displayDate(loan.borrowedAt), displayDate(loan.dueAt), loan.returnedAt ? 'Returned' : Date.parse(loan.dueAt) < now.getTime() ? 'Overdue' : 'On Loan']);
        report.note = 'The detail table includes loans issued in the selected period. Return totals use actual return dates, including loans issued before the period. Status is current, not a historical snapshot.';
    } else if (type === 'Reading Usage') {
        const ids = [...new Set(getLevelOneAccounts(user.userId).map(member => member.idNumber))];
        const reads = ids.flatMap(id => getReadingHistory(id)).filter(record => inRange(record.lastReadAt));
        const searches = ids.flatMap(id => getSearchHistory(id)).filter(record => inRange(record.searchedAt));
        const categories = new Map<string, number>();
        for (const record of reads) {
            const category = getBookById(record.bookId)?.category ?? getArchivedBooks().find(item => item.book.id === record.bookId)?.book.category ?? 'Uncategorized';
            categories.set(category, (categories.get(category) ?? 0) + 1);
        }
        report.summary = [['Saved reading records', String(reads.length)], ['Retained unique searches', String(searches.length)], ['Completed reading records', String(reads.filter(record => record.completed).length)]];
        report.headers = ['Category', 'Reading records', 'Share'];
        report.rows = [...categories.entries()].sort((a,b) => b[1] - a[1]).map(([category,count]) => [category, String(count), `${(count / reads.length * 100).toFixed(1)}%`]);
        report.note = 'Counts use current member IDs and retained histories with latest activity dates in the selected range. They are not complete event logs. Individual search terms and reading histories are not exported.';
    } else if (type === 'Inventory Summary') {
        const reserved = getReservedBookIds();
        const borrowed = getBorrowedBookIds();
        const records = getInventoryBooks();
        const available = records.filter(record => !record.archived && getEffectiveBookStatus(record.book, reserved, borrowed) === 'Available').length;
        report.summary = [['Total recorded physical copies', String(records.length)], ['Available', String(available)], ...(['Good', 'Damaged', 'Missing', 'Outdated'] as const).map((condition): [string,string] => [condition, String(records.filter(record => record.condition === condition).length)])];
        report.headers = ['Book ID', 'Book', 'Location', 'Condition'];
        report.rows = records.map(record => [record.book.id, record.book.title, record.book.shelfLocation || 'Not assigned', record.condition]);
        report.note = 'Current inventory snapshot, not date-filtered. One physical book record represents one copy; Good is the default until a recognized archive reason is approved, not a verified inspection or an indication of availability. Pending and rejected decisions are tracked separately in Archive Review.';
    } else if (type === 'Archive Decisions') {
        const records = getArchiveReview(user).records.filter(record =>
            record.reviewedAt !== null && inRange(record.reviewedAt)
        );
        report.summary = [
            ['Decisions in range', String(records.length)],
            ['Approved', String(records.filter(record => record.status === 'Approved').length)],
            ['Rejected', String(records.filter(record => record.status === 'Rejected').length)]
        ];
        report.headers = ['Book ID', 'Book', 'Reason', 'Decision', 'Reviewed date', 'Reviewed by'];
        report.rows = records.map(record => [
            record.bookId,
            record.title,
            record.reason,
            record.status,
            record.reviewedAt ? displayDate(record.reviewedAt) : '',
            record.reviewedBy ?? ''
        ]);
        report.note = 'Head Librarian decisions recorded within the selected dates, including decisions for books later restored. Pending withdrawals are not counted as decisions.';
    } else {
        const loans = getAllLoans().filter(loan => inRange(loan.borrowedAt));
        const fines = loans.map(loan => ({ loan, assessed: getLoanFine(loan, now), paid: loan.paidFine, balance: getOutstandingFine(loan, now) })).filter(record => record.assessed > 0 || record.paid > 0 || record.balance > 0);
        const sum = (key: 'assessed' | 'paid' | 'balance') => fines.reduce((total, record) => total + record[key], 0);
        report.summary = [['Total assessed fines', money(sum('assessed'))], ['Recorded payments', money(sum('paid'))], ['Outstanding balance', money(sum('balance'))]];
        report.headers = ['Book ID', 'Book', 'Issue date', 'Assessed', 'Paid', 'Balance'];
        report.rows = fines.map(({loan, assessed, paid, balance}) => [loan.bookId, title(loan.bookId), displayDate(loan.borrowedAt), money(assessed), money(paid), money(balance)]);
        report.note = 'Current fine balances for loans issued within the chosen dates. Payments and waivers may have occurred outside the range. Existing fine rules determine the balance; this is not a payment-date revenue report.';
    }
    return report;
}

const historyKey = (userId: number) => `librasense:report-previews:${userId}`;
function isHistory(value: unknown): value is ReportHistory {
    if (!value || typeof value !== 'object') return false;
    const record = value as Partial<ReportHistory>;
    return typeof record.id === 'string' && reportTypes.some(type => type === record.type) && (record.format === 'PDF' || record.format === 'CSV') && typeof record.period === 'string' && typeof record.generatedAt === 'string' && Number.isFinite(Date.parse(record.generatedAt)) && typeof record.preparedBy === 'string';
}
export function getReportHistory(userId: number): ReportHistory[] {
    const raw: unknown = JSON.parse(localStorage.getItem(historyKey(userId)) ?? '[]');
    if (!Array.isArray(raw) || !raw.every(isHistory)) throw new Error('Invalid report history.');
    return raw;
}
export function saveReportHistory(userId: number, report: LibraryReport): ReportHistory[] {
    const { id, type, format, period, generatedAt, preparedBy } = report;
    const history = [{ id, type, format, period, generatedAt, preparedBy }, ...getReportHistory(userId)].slice(0, 20);
    localStorage.setItem(historyKey(userId), JSON.stringify(history));
    return history;
}
function escapeCsv(value: string): string {
    const safe = /^[\s]*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
}
export function downloadReportCsv(report: LibraryReport): void {
    const rows = [['LibraSense — ' + report.type], ['Period', report.period], ['Prepared by', report.preparedBy], ['Generated', displayDate(report.generatedAt)], ['Metric', 'Value'], ...report.summary, [], report.headers, ...report.rows, [], ['Note', report.note]];
    const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map(row => row.map(escapeCsv).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `LibraSense-${report.type.replace(/\s+/g, '-')}-${manilaDay(new Date(report.generatedAt))}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// PDF is generated by the browser's Print / Save as PDF feature.
export function printReport(report: LibraryReport): void {
    const popup = window.open('', '_blank');
    if (!popup) throw new Error('Allow pop-ups to print or save this report as PDF.');
    popup.opener = null;
    const doc = popup.document;
    doc.title = `LibraSense — ${report.type}`;
    const style = doc.createElement('style');
    style.textContent = 'body{font:12px Arial,sans-serif;color:#222939;margin:32px}h1{color:#40519a;font-size:23px}h2{font-size:15px}p{line-height:1.5}table{border-collapse:collapse;width:100%;margin:12px 0 22px}th,td{border:1px solid #d5dbea;padding:8px;text-align:left;overflow-wrap:anywhere}th{background:#edf1fc}thead{display:table-header-group}tr{break-inside:avoid} @page{size:A4 landscape;margin:14mm} @media print{body{margin:0}}';
    doc.head.appendChild(style);
    function addText(tag: 'h1'|'h2'|'p', text: string) {
        const node = doc.createElement(tag); node.textContent = text; doc.body.appendChild(node);
    }
    function addTable(headers: string[], rows: string[][]) {
        const table = doc.createElement('table');
        const head = table.createTHead().insertRow();
        headers.forEach(value => { const th = doc.createElement('th'); th.textContent = value; head.appendChild(th); });
        const body = table.createTBody();
        rows.forEach(values => { const row = body.insertRow(); values.forEach(value => { row.insertCell().textContent = value; }); });
        doc.body.appendChild(table);
    }
    addText('h1', `LibraSense — ${report.type}`);
    addText('p', 'Mindanao State University at Naawan | E-Library');
    addText('p', `Period: ${report.period}`);
    addText('p', `Prepared by: ${report.preparedBy} | Generated: ${displayDate(report.generatedAt)}`);
    addText('h2', 'Summary'); addTable(['Metric', 'Value'], report.summary);
    addText('h2', 'Report records');
    if (report.rows.length) addTable(report.headers, report.rows); else addText('p', 'No matching records.');
    addText('p', report.note);
    popup.focus();
    popup.print();
}