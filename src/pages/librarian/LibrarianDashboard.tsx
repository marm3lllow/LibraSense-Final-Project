
import {
    BookOpen,
    Users,
    ArrowLeftRight,
    CalendarCheck,
    Clock,
    ChartNoAxesCombined,
    Receipt,
    ClipboardList,
    ArrowRight,
    Info
} from 'lucide-react';

import type { User } from '../../types/user';

import { bookCatalog } from '../../data/books';

import '../../styles/library-user.css';
import '../../styles/librarian-dashboard.css';

/* ========================================
   LIBRARIAN DASHBOARD PROPERTIES
======================================== */

interface LibrarianDashboardProps {
    user: User;
    reservedBookIds: string[];
    borrowedBookIds: string[];
    reservationLoadError?: boolean;
    loanLoadError?: boolean;
    onNavigate: (page: string) => void;
}

/* ========================================
   LIBRARIAN DASHBOARD
======================================== */

export default function LibrarianDashboard({
    user,
    reservedBookIds,
    borrowedBookIds,
    reservationLoadError = false,
    loanLoadError = false,
    onNavigate
}: LibrarianDashboardProps) {

    const firstName = user.fullName
        .trim()
        .split(/\s+/)[0];

    /* ========================================
       SHARED CATALOG AND TRANSACTION DATA
    ======================================== */

    const loanedBooks = bookCatalog.filter(
        (book) =>
            borrowedBookIds.includes(book.id)
    );

    const reservedBooks = bookCatalog.filter(
        (book) =>
            reservedBookIds.includes(book.id)
    );

    /* ========================================
       DASHBOARD STATISTICS
    ======================================== */

    const statistics = [
        {
            label: 'Total Books',
            value: String(bookCatalog.length),
            icon: BookOpen,
            page: 'Books'
        },
        {
            label: 'Total Members',
            value: '—',
            icon: Users,
            page: 'Members'
        },
        {
            label: 'Loaned Books',
            value: loanLoadError
                ? '—'
                : String(loanedBooks.length),
            icon: ArrowLeftRight,
            page: 'Books Circulation'
        },
        {
            label: 'Reserved Books',
            value: reservationLoadError
                ? '—'
                : String(reservedBooks.length),
            icon: CalendarCheck,
            page: 'Books Reservation'
        },
        {
            label: 'Due and Overdue Books',
            value: '—',
            icon: Clock,
            page: 'Books Circulation'
        }
    ];

    return (
        <div className="ld-page">

            {/* ========================================
                WELCOME BANNER
            ======================================== */}

            <section className="lu-welcome">

                <div>

                    <h2>
                        Welcome back, {firstName}!
                    </h2>

                    <p>
                        Manage library resources,
                        members, and circulation
                        activities.
                    </p>

                </div>

                <BookOpen
                    className="lu-welcome-icon"
                    size={100}
                    strokeWidth={1}
                    aria-hidden="true"
                />

            </section>

            {/* ========================================
                STATISTICS
            ======================================== */}

            <section
                className="ld-statistics"
                aria-label="Library statistics"
            >

                {statistics.map((stat) => {

                    const Icon = stat.icon;

                    return (

                        <button
                            type="button"
                            key={stat.label}
                            className="ld-stat-card"
                            onClick={() =>
                                onNavigate(stat.page)
                            }
                        >

                            <div className="ld-stat-icon">

                                <Icon
                                    size={22}
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />

                            </div>

                            <div className="ld-stat-info">

                                <strong>
                                    {stat.value}
                                </strong>

                                <span>
                                    {stat.label}
                                </span>

                            </div>

                        </button>

                    );

                })}

            </section>

            {/* ========================================
                DATA LOAD ERROR
            ======================================== */}

            {(reservationLoadError ||
                loanLoadError) && (

                <div
                    className="ld-notice ld-error"
                    role="alert"
                >

                    <Info
                        size={18}
                        aria-hidden="true"
                    />

                    <p>
                        Some transaction records
                        could not be loaded.
                    </p>

                </div>

            )}

            {/* ========================================
                LIBRARY ANALYTICS
            ======================================== */}

            <div className="ld-analytics-grid">

                {/* Library Uses */}

                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">

                        <h2>Library Uses</h2>

                        <span>Last week</span>

                    </div>

                    <div className="ld-chart-empty">

                        <ChartNoAxesCombined
                            size={38}
                            strokeWidth={1.4}
                            aria-hidden="true"
                        />

                        <h3>No analytics available</h3>

                        <p>
                            Library usage statistics
                            will appear when activity
                            analytics are connected.
                        </p>

                    </div>

                </section>

                {/* Revenue */}

                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">

                        <h2>Revenue</h2>

                        <span>Last 8 months</span>

                    </div>

                    <div className="ld-chart-empty">

                        <Receipt
                            size={38}
                            strokeWidth={1.4}
                            aria-hidden="true"
                        />

                        <h3>No revenue data available</h3>

                        <p>
                            Recorded fine payments
                            will be summarized here.
                        </p>

                    </div>

                </section>

                {/* Issued Books */}

                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">

                        <h2>Issued Books</h2>

                        <span>Currently on loan</span>

                    </div>

                    {loanLoadError ? (

                        <div className="ld-chart-empty">
                            Loan records unavailable.
                        </div>

                    ) : loanedBooks.length === 0 ? (

                        <div className="ld-chart-empty">

                            <BookOpen
                                size={38}
                                strokeWidth={1.4}
                                aria-hidden="true"
                            />

                            <h3>No issued books</h3>

                            <p>
                                Currently borrowed books
                                will appear here.
                            </p>

                        </div>

                    ) : (

                        <div className="ld-issued-list">

                            {loanedBooks
                                .slice(0, 5)
                                .map((book) => (

                                    <article
                                        key={book.id}
                                        className="ld-issued-record"
                                    >

                                        <div
                                            className={`lu-book-cover ${book.color}`}
                                        >

                                            <BookOpen
                                                size={23}
                                                aria-hidden="true"
                                            />

                                        </div>

                                        <div>

                                            <h3>
                                                {book.title}
                                            </h3>

                                            <p>
                                                {book.author}
                                            </p>

                                            <small>
                                                {book.id}
                                            </small>

                                            <span className="lu-book-status status-borrowed">
                                                Borrowed
                                            </span>

                                        </div>

                                    </article>

                                ))}

                        </div>

                    )}

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={() =>
                            onNavigate(
                                'Books Circulation'
                            )
                        }
                    >

                        View Circulation

                        <ArrowRight size={15} />

                    </button>

                </section>

            </div>

            {/* ========================================
                LIBRARY ACTIVITY AND TOP AUTHOR
            ======================================== */}

            <div className="ld-activity-grid">

                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">

                        <h2>Library Activity</h2>

                        <span>Last month</span>

                    </div>

                    <div className="ld-chart-empty">

                        <ClipboardList
                            size={40}
                            strokeWidth={1.4}
                            aria-hidden="true"
                        />

                        <h3>Activity records unavailable</h3>

                        <p>
                            Library-wide borrowing,
                            reservation, and return
                            records will be connected
                            here.
                        </p>

                    </div>

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={() =>
                            onNavigate(
                                'Books Circulation'
                            )
                        }
                    >

                        View Transactions

                        <ArrowRight size={15} />

                    </button>

                </section>

                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">

                        <h2>Top Author</h2>

                        <span>This month</span>

                    </div>

                    <div className="ld-chart-empty">

                        <Users
                            size={38}
                            strokeWidth={1.4}
                            aria-hidden="true"
                        />

                        <h3>No ranking available</h3>

                        <p>
                            Author rankings will be
                            generated from borrowing
                            activity.
                        </p>

                    </div>

                </section>

            </div>

            {/* ========================================
                DATA INFORMATION
            ======================================== */}

            <div className="ld-notice">

                <Info
                    size={18}
                    aria-hidden="true"
                />

                <p>
                    Dashboard statistics currently
                    use the shared demonstration
                    catalog and locally recorded
                    transactions. A dash indicates
                    data that has not yet been
                    connected.
                </p>

            </div>

        </div>
    );
}
