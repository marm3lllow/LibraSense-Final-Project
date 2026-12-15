import { bookCatalog, getBookById } from '../data/books';

import {
    getLevelOneAccounts,
    isAuthorizedLibraryOperator
} from './auth.service';

import { getAllLoans, getLoanStatus } from './loan.service';

import {
    getMemberActivity,
    getLibraryDateKey
} from './member-activity.service';

export interface ChartRecord {
    label: string;
    value: number;
}

type AnalyticsLoan = ReturnType<typeof getAllLoans>[number] & {
    finePayments?: {
        amount: number;
        paidAt: string;
    }[];
};

// Philippine currency
export function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(amount);
}

// Philippine date formatting
export function formatDate(value: string | null): string {
    if (!value) return '—';

    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Manila'
    }).format(new Date(value));
}

// Dashboard analytics
export function getDashboardAnalytics(actorId: number) {

    if (!isAuthorizedLibraryOperator(actorId)) {
        throw new Error('Unauthorized analytics access.');
    }

    const now = new Date();
    const today = getLibraryDateKey(now);
    const currentMonth = today.slice(0, 7);

    const members = getLevelOneAccounts(actorId);
    const memberActivity = getMemberActivity();

    let loans: AnalyticsLoan[] = [];
    let loanLoadError = false;

    try {
        loans = getAllLoans();
    } catch {
        loanLoadError = true;
    }

    // Active borrowing records
    const activeLoans = loans.filter(
        (loan) => loan.returnedAt === null
    );

    // Books due today or already overdue
    const dueLoans = activeLoans.filter((loan) =>
        getLibraryDateKey(new Date(loan.dueAt)) <= today
    );

    /* ========================================
       LIBRARY USES — LAST SEVEN DAYS
    ======================================== */

    const weeklyUsage: ChartRecord[] = Array.from(
        { length: 7 },
        (_, index) => {

            const date = new Date(
                now.getTime() - (6 - index) * 86400000
            );

            const key = getLibraryDateKey(date);

            const label = new Intl.DateTimeFormat('en-US', {
                weekday: 'short',
                timeZone: 'Asia/Manila'
            }).format(date);

            const value = Object.values(memberActivity ?? {})
                .reduce((total, member) =>
                    total + (member.dailyVisits?.[key] ?? 0),
                    0
                );

            return { label, value };
        }
    );

    const totalWeeklyVisits = weeklyUsage.reduce(
        (total, day) => total + day.value, 0
    );

    /* ========================================
       REVENUE — LAST EIGHT MONTHS
    ======================================== */

    const [year, month] = currentMonth.split('-').map(Number);

    const payments = loans.flatMap(
        (loan) => loan.finePayments ?? []
    );

    const monthlyRevenue: ChartRecord[] = Array.from(
        { length: 8 },
        (_, index) => {

            const date = new Date(Date.UTC(
                year, month - 1 - (7 - index), 1
            ));

            const key = date.toISOString().slice(0, 7);

            const label = new Intl.DateTimeFormat('en-US', {
                month: 'short',
                timeZone: 'UTC'
            }).format(date);

            const value = payments
                .filter((payment) =>
                    getLibraryDateKey(
                        new Date(payment.paidAt)
                    ).slice(0, 7) === key
                )
                .reduce((total, payment) =>
                    total + payment.amount, 0
                );

            return { label, value };
        }
    );

    const totalRevenue = monthlyRevenue.reduce(
        (total, item) => total + item.value, 0
    );

    // Older payments without transaction dates
    const undatedPayments = loans.reduce((total, loan) => {

        const recorded = (loan.finePayments ?? []).reduce(
            (sum, payment) => sum + payment.amount, 0
        );

        return total + Math.max(0, loan.paidFine - recorded);

    }, 0);

    /* ========================================
       CURRENTLY ISSUED BOOKS
    ======================================== */

    const issuedBooks = [...activeLoans]
        .sort((first, second) =>
            Date.parse(second.borrowedAt) -
            Date.parse(first.borrowedAt)
        )
        .slice(0, 5)
        .map((loan) => {

            const book = getBookById(loan.bookId);

            return {
                id: loan.id,
                bookId: loan.bookId,
                title: book?.title ?? loan.bookId,
                author: book?.author ?? 'Unknown author',
                color: book?.color ?? '',
                status: getLoanStatus(loan, now)
            };
        });

    /* ========================================
       LIBRARY ACTIVITY — LAST 30 DAYS
    ======================================== */

    const activityStart = new Date(
        now.getTime() - 30 * 86400000
    ).getTime();

    const recentActivity = loans
        .filter((loan) =>
            Date.parse(loan.borrowedAt) >= activityStart ||
            (
                loan.returnedAt !== null &&
                Date.parse(loan.returnedAt) >= activityStart
            )
        )
        .sort((first, second) =>
            Date.parse(second.returnedAt ?? second.borrowedAt) -
            Date.parse(first.returnedAt ?? first.borrowedAt)
        )
        .slice(0, 8)
        .map((loan) => {

            const book = getBookById(loan.bookId);

            const member = members.find(
                (item) => item.idNumber === loan.userId
            );

            return {
                id: loan.id,
                title: book?.title ?? loan.bookId,
                memberName: member?.fullName ?? 'Unknown member',
                memberId: loan.userId,
                borrowedAt: loan.borrowedAt,
                dueAt: loan.dueAt,
                returnedAt: loan.returnedAt,
                status: getLoanStatus(loan, now)
            };
        });

    /* ========================================
       TOP AUTHORS — CURRENT MONTH
    ======================================== */

    const authorRecords = new Map<string, {
        author: string;
        books: Set<string>;
        loans: number;
    }>();

    loans.forEach((loan) => {

        const monthKey = getLibraryDateKey(
            new Date(loan.borrowedAt)
        ).slice(0, 7);

        if (monthKey !== currentMonth) return;

        const book = getBookById(loan.bookId);

        if (
            !book?.author ||
            book.author === 'Not specified'
        ) return;

        const key = book.author.trim().toLowerCase();

        const record = authorRecords.get(key) ?? {
            author: book.author,
            books: new Set<string>(),
            loans: 0
        };

        record.books.add(book.id);
        record.loans += 1;

        authorRecords.set(key, record);
    });

    const topAuthors = [...authorRecords.values()]
        .sort((first, second) =>
            second.loans - first.loans ||
            first.author.localeCompare(second.author)
        )
        .slice(0, 5)
        .map((record) => ({
            author: record.author,
            books: record.books.size,
            loans: record.loans
        }));

    return {
        totalBooks: bookCatalog.length,
        totalMembers: members.length,
        totalLoanedBooks: activeLoans.length,
        dueAndOverdueBooks: dueLoans.length,

        weeklyUsage,
        totalWeeklyVisits,

        monthlyRevenue,
        totalRevenue,
        undatedPayments,

        issuedBooks,
        recentActivity,
        topAuthors,

        loanLoadError,
        activityLoadError: memberActivity === null
    };
}