import { useEffect, useState } from 'react';

import {
    BookOpen, Users, ArrowLeftRight, CalendarCheck,
    Clock, ChartNoAxesCombined, Receipt,
    ClipboardList, ArrowRight, Info
} from 'lucide-react';

import type { User } from '../../types/user';

import {
    getDashboardAnalytics,
    formatCurrency,
    formatDate
} from '../../services/dashboard-analytics.service';

import type {
    ChartRecord
} from '../../services/dashboard-analytics.service';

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

function loadAnalytics(actorId: number) {
    try {
        return getDashboardAnalytics(actorId);
    } catch {
        return null;
    }
}

/* ========================================
   LIBRARY USAGE CHART
======================================== */

function UsageChart({ data }: { data: ChartRecord[] }) {

    const maximum = Math.max(1, ...data.map((item) => item.value));

    return (
        <div className="ld-usage-chart">

            {data.map((item) => (
                <div className="ld-usage-column"
                    key={item.label}
                    title={`${item.label}: ${item.value} visits`}>

                    <div className="ld-bar-track">

                        <span className="ld-bar-fill"
                            style={{
                                height: `${item.value / maximum * 100}%`
                            }}>
                            {item.value > 0 && (
                                <span className="ld-bar-value">
                                    {item.value}
                                </span>
                            )}
                        </span>

                    </div>

                    <small>{item.label}</small>
                </div>
            ))}

        </div>
    );
}

/* ========================================
   REVENUE LINE CHART
======================================== */

function RevenueChart({ data }: { data: ChartRecord[] }) {

    const maximum = Math.max(1, ...data.map((item) => item.value));

    const points = data.map((item, index) => ({
        x: 18 + index * 40,
        y: 130 - (item.value / maximum * 108),
        ...item
    }));

    const line = points.map(
        (point) => `${point.x},${point.y}`
    ).join(' ');

    return (
        <svg className="ld-revenue-chart"
            viewBox="0 0 316 160"
            role="img"
            aria-label="Monthly recorded fine payments">

            {[22, 58, 94, 130].map((y) => (
                <line key={y}
                    x1="10" y1={y}
                    x2="306" y2={y}
                    stroke="#e5e9f3"
                    strokeDasharray="4 4"
                />
            ))}

            <polygon
                points={`18,130 ${line} 298,130`}
                fill="#3168e9"
                opacity="0.06"
            />

            <polyline
                points={line}
                fill="none"
                stroke="#3168e9"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
            />

            {points.map((point) => (
                <g key={point.label}>
                    <circle
                        cx={point.x}
                        cy={point.y}
                        r="3.5"
                        fill="#3168e9">
                        <title>
                            {point.label}: {formatCurrency(point.value)}
                        </title>
                    </circle>

                    <text
                        x={point.x}
                        y="151"
                        textAnchor="middle"
                        fill="#647089"
                        fontSize="10">
                        {point.label}
                    </text>
                </g>
            ))}

        </svg>
    );
}

/* ========================================
   LIBRARIAN DASHBOARD
======================================== */

export default function LibrarianDashboard({
    user,
    reservedBookIds,
    reservationLoadError = false,
    loanLoadError = false,
    onNavigate
}: LibrarianDashboardProps) {

    const [analytics, setAnalytics] = useState(
        () => loadAnalytics(user.userId)
    );

    // Refresh dashboard data
    useEffect(() => {

        function refresh() {
            setAnalytics(loadAnalytics(user.userId));
        }

        window.addEventListener('storage', refresh);
        window.addEventListener('focus', refresh);

        const interval = window.setInterval(refresh, 60000);

        return () => {
            window.removeEventListener('storage', refresh);
            window.removeEventListener('focus', refresh);
            window.clearInterval(interval);
        };

    }, [user.userId]);

    const firstName = user.fullName.trim().split(/\s+/)[0];

    const loansUnavailable =
        loanLoadError || analytics?.loanLoadError || !analytics;

    const statistics = [
        {
            label: 'Total Books',
            value: analytics?.totalBooks ?? '—',
            icon: BookOpen,
            page: 'Books'
        },
        {
            label: 'Total Members',
            value: analytics?.totalMembers ?? '—',
            icon: Users,
            page: 'Members'
        },
        {
            label: 'Loaned Books',
            value: loansUnavailable
                ? '—' : analytics.totalLoanedBooks,
            icon: ArrowLeftRight,
            page: 'Books Circulation'
        },
        {
            label: 'Reserved Books',
            value: reservationLoadError
                ? '—' : new Set(reservedBookIds).size,
            icon: CalendarCheck,
            page: 'Books Reservation'
        },
        {
            label: 'Due and Overdue Books',
            value: loansUnavailable
                ? '—' : analytics.dueAndOverdueBooks,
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
                        Manage library resources, members,
                        and circulation activities.
                    </p>
                </div>

                <BookOpen className="lu-welcome-icon"
                    size={100}
                    strokeWidth={1}
                    aria-hidden="true" />

            </section>

            {/* Statistics */}
            <section className="ld-statistics"
                aria-label="Library statistics">

                {statistics.map((stat) => {

                    const Icon = stat.icon;

                    return (
                        <button type="button"
                            key={stat.label}
                            className="ld-stat-card"
                            onClick={() => onNavigate(stat.page)}>

                            <div className="ld-stat-icon">
                                <Icon size={22} strokeWidth={1.8} />
                            </div>

                            <div className="ld-stat-info">
                                <strong>{stat.value}</strong>
                                <span>{stat.label}</span>
                            </div>

                        </button>
                    );
                })}

            </section>

            {/* Data loading errors */}
            {(loansUnavailable ||
                reservationLoadError ||
                analytics?.activityLoadError) && (

                <div className="ld-notice ld-error" role="alert">
                    <Info size={18} />

                    <p>Some library records could not be loaded.</p>
                </div>
            )}

            {/* Dashboard analytics */}
            <div className="ld-analytics-grid">

                {/* Library Uses */}
                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">
                        <h2>Library Uses</h2>
                        <span>Last 7 days</span>
                    </div>

                    {!analytics || analytics.activityLoadError ? (

                        <div className="ld-chart-empty">
                            <ChartNoAxesCombined size={38} />
                            <h3>Visit records unavailable</h3>
                        </div>

                    ) : (
                        <>
                            <div className="ld-chart-total">
                                <strong>
                                    {analytics.totalWeeklyVisits}
                                </strong>
                                <span>Online visits</span>
                            </div>

                            <UsageChart data={analytics.weeklyUsage} />
                        </>
                    )}

                </section>

                {/* Revenue */}
                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">
                        <h2>Revenue</h2>
                        <span>Last 8 months</span>
                    </div>

                    {loansUnavailable ? (

                        <div className="ld-chart-empty">
                            <Receipt size={38} />
                            <h3>Payment records unavailable</h3>
                        </div>

                    ) : (
                        <>
                            <div className="ld-chart-total">
                                <strong>
                                    {formatCurrency(analytics.totalRevenue)}
                                </strong>

                                <span>Recorded fine payments</span>
                            </div>

                            <RevenueChart data={analytics.monthlyRevenue} />

                            {analytics.undatedPayments > 0 && (
                                <small className="ld-data-note">
                                    Older payments without dates are
                                    excluded from this chart.
                                </small>
                            )}
                        </>
                    )}

                </section>

                {/* Issued Books */}
                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">
                        <h2>Issued Books</h2>
                        <span>Currently on loan</span>
                    </div>

                    {loansUnavailable ? (

                        <div className="ld-chart-empty">
                            Loan records unavailable.
                        </div>

                    ) : analytics.issuedBooks.length === 0 ? (

                        <div className="ld-chart-empty">
                            <BookOpen size={38} strokeWidth={1.4} />
                            <h3>No issued books</h3>
                            <p>Currently borrowed books will appear here.</p>
                        </div>

                    ) : (

                        <div className="ld-issued-list">

                            {analytics.issuedBooks.map((book) => (
                                <article key={book.id}
                                    className="ld-issued-record">

                                    <div className={`lu-book-cover ${book.color}`}>
                                        <BookOpen size={23} />
                                    </div>

                                    <div>
                                        <h3>{book.title}</h3>
                                        <p>{book.author}</p>
                                        <small>{book.bookId}</small>

                                        <span className={`ld-loan-status ${book.status.toLowerCase()}`}>
                                            {book.status}
                                        </span>
                                    </div>

                                </article>
                            ))}

                        </div>
                    )}

                    <button type="button"
                        className="lu-outline-button"
                        onClick={() => onNavigate('Books Circulation')}>
                        View Circulation
                        <ArrowRight size={15} />
                    </button>

                </section>

            </div>

            {/* Activity and authors */}
            <div className="ld-activity-grid">

                {/* Library Activity */}
                <section className="lu-section ld-panel">

                    <div className="ld-panel-heading">
                        <h2>Library Activity</h2>
                        <span>Last 30 days</span>
                    </div>

                    {loansUnavailable ? (

                        <div className="ld-chart-empty">
                            <ClipboardList size={38} />
                            <h3>Activity records unavailable</h3>
                        </div>

                    ) : analytics.recentActivity.length === 0 ? (

                        <div className="ld-chart-empty">
                            <ClipboardList size={38} strokeWidth={1.4} />
                            <h3>No recent activity</h3>
                            <p>Borrowing and return records will appear here.</p>
                        </div>

                    ) : (

                        <div className="ld-activity-table-wrapper">

                            <table className="ld-activity-table">
                                <thead>
                                    <tr>
                                        <th>Books</th>
                                        <th>Member Info</th>
                                        <th>Loan & Due</th>
                                        <th>Return Date</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {analytics.recentActivity.map((record) => (
                                        <tr key={record.id}>

                                            <td>
                                                <strong>{record.title}</strong>
                                            </td>

                                            <td>
                                                {record.memberName}
                                                <small>{record.memberId}</small>
                                            </td>

                                            <td>
                                                {formatDate(record.borrowedAt)}

                                                <small>
                                                    Due: {formatDate(record.dueAt)}
                                                </small>
                                            </td>

                                            <td>
                                                {formatDate(record.returnedAt)}
                                            </td>

                                            <td>
                                                <span className={`ld-loan-status ${record.status.toLowerCase()}`}>
                                                    {record.status}
                                                </span>
                                            </td>

                                        </tr>
                                    ))}

                                </tbody>
                            </table>

                        </div>
                    )}

                    <button type="button"
                        className="lu-outline-button"
                        onClick={() => onNavigate('Books Circulation')}>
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

                    {loansUnavailable ? (

                        <div className="ld-chart-empty">
                            Author records unavailable.
                        </div>

                    ) : analytics.topAuthors.length === 0 ? (

                        <div className="ld-chart-empty">
                            <Users size={38} strokeWidth={1.4} />
                            <h3>No ranking available</h3>
                            <p>Authors are ranked by recorded loans.</p>
                        </div>

                    ) : (

                        <div className="ld-author-list">

                            {analytics.topAuthors.map((author, index) => (
                                <article key={author.author}
                                    className="ld-author-record">

                                    <span className="ld-author-rank">
                                        {index + 1}
                                    </span>

                                    <span className="ld-author-avatar">
                                        {author.author.charAt(0).toUpperCase()}
                                    </span>

                                    <div className="ld-author-info">
                                        <strong>{author.author}</strong>

                                        <small>
                                            {author.books} Books · {author.loans} Loans
                                        </small>
                                    </div>

                                </article>
                            ))}

                        </div>
                    )}

                </section>

            </div>

            {/* Analytics information */}
            <div className="ld-notice">
                <Info size={18} />

                <p>
                    Analytics are based on locally recorded
                    library transactions and online visits.
                </p>
            </div>

        </div>
    );
}