import type { Loan } from '../types/loan';
import { isCirculatingLoan } from './loan.service';

const DAY = 86400000;
const MANILA_OFFSET = 8 * 60 * 60 * 1000;
const dateFormat = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', month: 'short', day: 'numeric'
});
export interface AnalyticsBook {
    id: string;
    title: string;
}

export function buildLibrarianAnalytics(
    loans: readonly Loan[], currentBooks: readonly AnalyticsBook[], now: Date
) {
    const active = loans.filter(isCirculatingLoan);
    const returned = loans.filter(loan => loan.returnedAt !== null);
    const overdue = active.filter(loan => Date.parse(loan.dueAt) < now.getTime());
    const activeBorrowers = [...new Set(active.map(loan => loan.userId))];
    const countByBook = new Map<string, number>();
    for (const loan of loans) {
        countByBook.set(loan.bookId, (countByBook.get(loan.bookId) ?? 0) + 1);
    }
    // Four consecutive seven-day windows, ending at the end of today's Manila date.
    const tomorrow = Math.floor((now.getTime() + MANILA_OFFSET) / DAY) * DAY - MANILA_OFFSET + DAY;
    const weeks = Array.from({ length: 4 }, (_, index) => {
        const start = tomorrow - (4 - index) * 7 * DAY;
        const end = start + 7 * DAY;
        const inWeek = (date: string) => Date.parse(date) >= start && Date.parse(date) < end;
        return {
            label: `${dateFormat.format(new Date(start))} – ${dateFormat.format(new Date(end - 1))}`,
            borrowed: loans.filter(loan => inWeek(loan.borrowedAt)),
            returned: returned.filter(loan => loan.returnedAt !== null && inWeek(loan.returnedAt))
        };
    });
    const usage = currentBooks.map(book => ({
        ...book, count: countByBook.get(book.id) ?? 0
    }));
    const mostBorrowed = usage.filter(book => book.count > 0)
        .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)).slice(0, 4);
    const underused = usage.filter(book => book.count <= 2)
        .sort((a, b) => a.count - b.count || a.title.localeCompare(b.title)).slice(0, 5);

    return { active, returned, overdue, activeBorrowers, weeks, mostBorrowed, underused };
}
