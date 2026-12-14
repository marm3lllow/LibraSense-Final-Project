import {
    BookOpen, Users, ArrowLeftRight, CalendarCheck, Clock,
    ChartNoAxesCombined, Receipt, ClipboardList, ArrowRight, Info
} from 'lucide-react';

import type { User } from '../../types/user';

import { bookCatalog } from '../../data/books';
import {
    getLevelOneAccounts,
    isAuthorizedLibraryOperator
} from '../../services/auth.service';

import { getAllLoans } from '../../services/loan.service';

import '../../styles/library-user.css';
import '../../styles/librarian-dashboard.css';

interface LibrarianDashboardProps {
    user: User;
    reservedBookIds: string[];
    borrowedBookIds: string[];
    reservationLoadError?: boolean;
    loanLoadError?: boolean;
    onNavigate: (page: string) => void;
}

const FIVE_HOURS = 5 * 60 * 60 * 1000;

export default function LibrarianDashboard({
    user,
    reservedBookIds,
    borrowedBookIds,
    reservationLoadError = false,
    loanLoadError = false,
    onNavigate
}: LibrarianDashboardProps) {

    const firstName = user.fullName.trim().split(/\s+/)[0];

    // Shared catalog and transaction data
    const loanedBooks = bookCatalog.filter(
        (book) => borrowedBookIds.includes(book.id)
    );

    const reservedBooks = bookCatalog.filter(
        (book) => reservedBookIds.includes(book.id)
    );

    // Dynamic member statistics
    let totalMembers = 0;
    let memberLoadError = false;

    try {
        if (!isAuthorizedLibraryOperator(user.userId)) {
            throw new Error('Unauthorized member access.');
        }

        const members = getLevelOneAccounts(user.userId);

        totalMembers = members.filter(
            (member) => member.status === 'active'
        ).length;

    } catch {
        memberLoadError = true;
    }

    // Dynamic due and overdue books
    let dueAndOverdueBooks = 0;
    let circulationLoadError = loanLoadError;

    try {
        if (!loanLoadError) {
            const loans = getAllLoans();
            const now = new Date().getTime();

            dueAndOverdueBooks = loans.filter((loan) => {
                if (loan.returnedAt !== null) return false;

                const dueTime = Date.parse(loan.dueAt);

                return dueTime - now <= FIVE_HOURS;
            }).length;
        }

    } catch {
        circulationLoadError = true;
    }

    // Dashboard statistics
    const statistics = [
        {
            label: 'Total Books',
            value: String(bookCatalog.length),
            icon: BookOpen,
            page: 'Books'
        },
        {
            label: 'Total Members',
            value: memberLoadError ? '—' : String(totalMembers),
            icon: Users,
            page: 'Members'
        },
        {
            label: 'Loaned Books',
            value: circulationLoadError ? '—' : String(loanedBooks.length),
            icon: ArrowLeftRight,
            page: 'Books Circulation'
        },
        {
            label: 'Reserved Books',
            value: reservationLoadError ? '—' : String(reservedBooks.length),
            icon: CalendarCheck,
            page: 'Books Reservation'
        },
        {
            label: 'Due and Overdue Books',
            value: circulationLoadError ? '—' : String(dueAndOverdueBooks),
            icon: Clock,
            page: 'Books Circulation'
        }
    ];

    return (
        <div className="ld-page">

            {/* Welcome banner */}
            <section className="lu-welcome">
                <div>
                    <h2>Welcome back, {firstName}!</h2>
                    <p>
                        Manage library resources, members, and circulation activities.
                    </p>
                </div>

                <BookOpen
                    className="lu-welcome-icon"
                    size={100}
                    strokeWidth={1}
                    aria-hidden="true"
                />
            </section>

            {/* Dashboard statistics */}
            <section className="ld-statistics" aria-label="Library statistics">

                {statistics.map((stat) => {
                    const Icon = stat.icon;

                    return (
                        <button
                            type="button"
                            key={stat.label}
                            className="ld-stat-card"
                            onClick={() => onNavigate(stat.page)}
                        >
                            <div className="ld-stat-icon">
                                <Icon
                                    size={22}
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                            </div>

                            <div className="ld-stat-info">
                                <strong>{stat.value}</strong>
                                <span>{stat.label}</span>
                            </div>
                        </button>
                    );
                })}

            </section>

            {/* Data load error */}
            {(reservationLoadError ||
                circulationLoadError ||
                memberLoadError) && (

                <div className="ld-notice ld-error" role="alert">
                    <Info size={18} aria-hidden="true" />
                    <p>Some library records could not be loaded.</p>
                </div>
            )}

            {/* Library analytics */}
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
                            Library usage statistics will appear when
                            activity analytics are connected.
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
                            Recorded fine payments will be summarized here.
                        </p>
                    </div>

                </section>

                {/* Issued Books */}
                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">
                        <h2>Issued Books</h2>
                        <span>Currently on loan</span>
                    </div>

                    {circulationLoadError ? (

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
                                Currently borrowed books will appear here.
                            </p>
                        </div>

                    ) : (

                        <div className="ld-issued-list">

                            {loanedBooks.slice(0, 5).map((book) => (

                                <article
                                    key={book.id}
                                    className="ld-issued-record"
                                >

                                    <div className={`lu-book-cover ${book.color}`}>
                                        <BookOpen size={23} aria-hidden="true" />
                                    </div>

                                    <div>
                                        <h3>{book.title}</h3>
                                        <p>{book.author}</p>
                                        <small>{book.id}</small>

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
                        onClick={() => onNavigate('Books Circulation')}
                    >
                        View Circulation
                        <ArrowRight size={15} />
                    </button>

                </section>

            </div>

            {/* Library Activity and Top Author */}
            <div className="ld-activity-grid">

                {/* Library Activity */}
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
                            Library-wide borrowing, reservation, and return
                            records will be connected here.
                        </p>

                    </div>

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={() => onNavigate('Books Circulation')}
                    >
                        View Transactions
                        <ArrowRight size={15} />
                    </button>

                </section>

                {/* Top Author */}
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
                            Author rankings will be generated
                            from borrowing activity.
                        </p>

                    </div>

                </section>

            </div>

            {/* Data information */}
            <div className="ld-notice">

                <Info size={18} aria-hidden="true" />

                <p>
                    Dashboard statistics use the shared demonstration
                    catalog, active member accounts, and locally recorded
                    transactions. A dash indicates unavailable records.
                </p>

            </div>

        </div>
    );
}