import {
    BookOpen,
    CalendarCheck,
    CalendarClock,
    LibraryBig,
    Receipt,
    ArrowRight
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Loan } from '../../types/loan';

import {
    recommendedBooks,
    applyReservationAvailability,
    getBookById
} from '../../data/books';

import '../../styles/library-user.css';

/* ========================================
   DASHBOARD PROPERTIES
======================================== */

interface LibraryUserDashboardProps {
    user: User;
    onNavigate: (page: string) => void;
    onViewBook: (bookId: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
    reservationCount: number;
    unpaidFines: number | null;
    loans: Loan[];
    loanLoadError: boolean;
    reservationLoadError: boolean;
    loanClock: Date;
}

const DUE_SOON_MS = 5 * 60 * 60 * 1000;

const dateFormat = new Intl.DateTimeFormat('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
    timeZone: 'Asia/Manila'
});

const timeFormat = new Intl.DateTimeFormat('en-PH', {
    hour: 'numeric', minute: '2-digit', hour12: true,
    timeZone: 'Asia/Manila'
});

function formatRemaining(milliseconds: number): string {
    if (milliseconds <= 0) return 'Due now';
    if (milliseconds < 60000) return 'Due in less than 1 minute';
    const minutes = Math.ceil(milliseconds / 60000);
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    if (!hours) return `Due in ${minutes} min`;
    return `Due in ${hours} hr${remainder ? ` ${remainder} min` : ''}`;
}

export default function LibraryUserDashboard({
    user,
    onNavigate,
    onViewBook,
    reservedBookIds,
    borrowedBookIds,
    reservationCount,
    unpaidFines,
    loans,
    loanLoadError,
    reservationLoadError,
    loanClock
}: LibraryUserDashboardProps) {
    const updatedRecommendedBooks = applyReservationAvailability(
        recommendedBooks,
        reservedBookIds,
        borrowedBookIds
    );

    const firstName = user.fullName.trim().split(/\s+/)[0];
    const isStudent = user.role === 'student';
    const now = loanClock.getTime();

    // The shared dashboard receives only the signed-in user's loans.
    const activeLoans = loans.filter(loan =>
        loan.userId === user.idNumber && loan.returnedAt === null
    ).sort((first, second) => Date.parse(first.dueAt) - Date.parse(second.dueAt));

    const dueSoonLoans = activeLoans.filter(loan => {
        const remaining = Date.parse(loan.dueAt) - now;
        return remaining >= 0 && remaining <= DUE_SOON_MS;
    });

    const statistics = [
        {
            label: 'Borrowed Books',
            value: loanLoadError ? '—' : isStudent
                ? `${activeLoans.length}/1` : activeLoans.length,
            note: isStudent ? 'Borrowing limit: 1 book' : 'Current active loans',
            icon: LibraryBig
        },
        {
            label: 'Reservations',
            value: reservationLoadError ? '—' : reservationCount,
            note: isStudent ? '1 active loan or reservation combined' : 'Active reservations',
            icon: CalendarCheck
        },
        {
            label: 'Unpaid Fines',
            value: unpaidFines === null ? '—' : new Intl.NumberFormat('en-PH', {
                style: 'currency', currency: 'PHP'
            }).format(unpaidFines),
            note: unpaidFines === null ? 'Balance unavailable' : 'Outstanding balance',
            icon: Receipt
        }
    ];

    return (
        <div className="lu-dashboard">
            <section className="lu-welcome">
                <div>
                    <h2>Welcome back, {firstName}!</h2>
                    <p>Discover books, manage your reservations, and read online anytime, anywhere.</p>
                </div>
                <BookOpen className="lu-welcome-icon" size={100} strokeWidth={1} aria-hidden="true" />
            </section>

            <section className="lu-statistics" aria-label="Library statistics">
                {statistics.map(stat => {
                    const Icon = stat.icon;
                    return (
                        <article className="lu-stat-card" key={stat.label}>
                            <div className="lu-stat-icon">
                                <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                            </div>
                            <div className="lu-stat-info">
                                <strong>{stat.value}</strong>
                                <span>{stat.label}</span>
                                <small className="lu-dash-stat-note">{stat.note}</small>
                            </div>
                        </article>
                    );
                })}
            </section>

            {/* Current borrowing and upcoming deadlines */}
            <div className="lu-dash-loan-grid">
                <section className="lu-section lu-dash-loan-panel">
                    <div className="lu-dash-loan-heading">
                        <LibraryBig size={20} aria-hidden="true" />
                        <h2>Currently Borrowed</h2>
                    </div>
                    {loanLoadError ? (
                        <p className="lu-dash-loan-message" role="alert">Unable to load borrowing records.</p>
                    ) : activeLoans.length === 0 ? (
                        <div className="lu-dash-loan-empty">
                            <BookOpen size={32} strokeWidth={1.5} aria-hidden="true" />
                            <strong>No active loans</strong>
                            <p>Your borrowed books will appear here.</p>
                        </div>
                    ) : (
                        <div className="lu-dash-loan-list">
                            {activeLoans.map(loan => {
                                const book = getBookById(loan.bookId);
                                const borrowed = new Date(loan.borrowedAt);
                                const overdue = Date.parse(loan.dueAt) < now;
                                return (
                                    <article className="lu-dash-loan-item" key={loan.id}>
                                        <div className={`lu-book-cover ${book?.color ?? 'blue'}`}>
                                            <BookOpen size={26} strokeWidth={1.5} aria-hidden="true" />
                                        </div>
                                        <div className="lu-dash-loan-info">
                                            <h3>{book?.title ?? `Book ${loan.bookId}`}</h3>
                                            <p>{book?.author || 'Author not recorded'}</p>
                                            <p>Borrowed: {dateFormat.format(borrowed)}</p>
                                            <p>Time: {timeFormat.format(borrowed)}</p>
                                            <span className={`lu-book-status ${overdue ? 'status-borrowed' : 'status-in-use'}`}>
                                                {overdue ? 'Overdue' : 'Borrowed'}
                                            </span>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                    <button type="button" className="lu-book-button lu-dash-loan-link" onClick={() => onNavigate('My Library')}>
                        View My Library
                        <ArrowRight size={15} aria-hidden="true" />
                    </button>
                </section>

                <section className="lu-section lu-dash-loan-panel">
                    <div className="lu-dash-loan-heading">
                        <CalendarClock size={20} aria-hidden="true" />
                        <h2>Due Soon</h2>
                    </div>
                    {loanLoadError ? (
                        <p className="lu-dash-loan-message" role="alert">Unable to load due dates.</p>
                    ) : dueSoonLoans.length === 0 ? (
                        <div className="lu-dash-loan-empty">
                            <CalendarClock size={32} strokeWidth={1.5} aria-hidden="true" />
                            <strong>No books due soon</strong>
                            <p>Books due within five hours will appear here.</p>
                        </div>
                    ) : (
                        <div className="lu-dash-loan-list">
                            {dueSoonLoans.map(loan => {
                                const book = getBookById(loan.bookId);
                                const due = new Date(loan.dueAt);
                                return (
                                    <article className="lu-dash-loan-item" key={loan.id}>
                                        <div className={`lu-book-cover ${book?.color ?? 'blue'}`}>
                                            <BookOpen size={26} strokeWidth={1.5} aria-hidden="true" />
                                        </div>
                                        <div className="lu-dash-loan-info">
                                            <h3>{book?.title ?? `Book ${loan.bookId}`}</h3>
                                            <p>Due: {dateFormat.format(due)}</p>
                                            <p>Due time: {timeFormat.format(due)}</p>
                                            <span className="lu-dash-due-badge">{formatRemaining(due.getTime() - now)}</span>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                    <button type="button" className="lu-book-button lu-dash-loan-link" onClick={() => onNavigate('My Library')}>
                        View Details
                        <ArrowRight size={15} aria-hidden="true" />
                    </button>
                </section>
            </div>

            {/* Existing recommended books */}
            <section className="lu-section">
                <div className="lu-section-heading">
                    <h2>Recommended for You</h2>
                    <button type="button" className="lu-outline-button" onClick={() => onNavigate('Book Categories')}>
                        View Categories
                        <ArrowRight size={15} />
                    </button>
                </div>
                <div className="lu-book-grid">
                    {updatedRecommendedBooks.map(book => (
                        <article className="lu-book-card" key={book.id}>
                            <div className="lu-book-info">
                                <div className={`lu-book-cover ${book.color}`}>
                                    <BookOpen size={30} strokeWidth={1.5} aria-hidden="true" />
                                </div>
                                <div className="lu-book-details">
                                    <h3>{book.title}</h3>
                                    <p>{book.category}</p>
                                    <span className={`lu-book-status status-${book.status.toLowerCase().replace(/\s+/g, '-')} ${book.status === 'Reserved' ? 'is-reserved' : ''}`}>
                                        {book.status}
                                    </span>
                                </div>
                            </div>
                            <button type="button" className="lu-book-button" onClick={() => onViewBook(book.id)}>
                                View Book
                            </button>
                        </article>
                    ))}
                </div>
            </section>
        </div>
    );
}