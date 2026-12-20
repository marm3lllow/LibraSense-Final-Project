import {
    useEffect,
    useState
} from 'react';

import type { FormEvent } from 'react';

import {
    BookOpen,
    Info
} from 'lucide-react';

import type { User } from '../../types/user';

import {
    getHeadAnalytics,
    exportHeadAnalytics
} from '../../services/head-analytics.service';

import type {
    HeadAnalytics
} from '../../services/head-analytics.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/head-analytics.css';

/* ========================================
   PAGE PROPERTIES
======================================== */

interface AnalyticsPageProps {
    user: User;
}

interface AnalyticsState {
    data: HeadAnalytics | null;
    error: boolean;
}

/* ========================================
   LOAD ANALYTICS DATA
======================================== */

function loadAnalytics(
    actorId: number
): AnalyticsState {

    try {

        return {
            data: getHeadAnalytics(
                actorId,
                new Date()
            ),
            error: false
        };

    } catch {

        return {
            data: null,
            error: true
        };

    }
}

/* ========================================
   HEAD LIBRARIAN ANALYTICS
======================================== */

export default function AnalyticsPage({
    user
}: AnalyticsPageProps) {

    const [analytics, setAnalytics] =
        useState(
            () => loadAnalytics(user.userId)
        );

    const [selectedMetric, setSelectedMetric] = useState<string | null>(null);

    const [feedback, setFeedback] =
        useState('');

    const [feedbackError, setFeedbackError] =
        useState(false);

    /* ========================================
       AUTOMATIC DATA REFRESH
    ======================================== */

    useEffect(() => {

        function refresh() {

            setAnalytics(
                loadAnalytics(user.userId)
            );

        }

        window.addEventListener(
            'storage',
            refresh
        );

        window.addEventListener(
            'focus',
            refresh
        );

        const interval = window.setInterval(
            refresh,
            60000
        );

        return () => {

            window.removeEventListener(
                'storage',
                refresh
            );

            window.removeEventListener(
                'focus',
                refresh
            );

            window.clearInterval(interval);

        };

    }, [user.userId]);

    const data = analytics.data;

    /* ========================================
       STATISTIC CARDS
    ======================================== */

    const statistics = [

        {
            label: 'Online Reads',
            value: data?.onlineReads ?? '—',
            color: 'blue',
            hint: 'Saved reading progress records'
        },

        {
            label: 'Book Searches',
            value: data?.bookSearches ?? '—',
            color: 'purple',
            hint: 'Retained unique search records'
        },

        {
            label: 'Borrowings',
            value: data?.borrowings ?? '—',
            color: 'cyan',
            hint: 'All recorded book loans'
        },

        {
            label: 'Return Rate',

            value:
                data?.returnRate != null
                    ? `${data.returnRate}%`
                    : '—',

            color: 'lavender',
            hint: 'Returned loans as a percentage of all loans'
        }

    ];

    /* ========================================
       CHART CALCULATION
    ======================================== */

    const monthlyUsage =
        data?.monthlyUsage ?? [];

    const maximumUsage = Math.max(
        1,
        ...monthlyUsage.map(
            (month) => month.total
        )
    );

    const categories =
        data?.categories ?? [];

    /* ========================================
       EXPORT ANALYTICS
    ======================================== */

    function handleExport(
        event: FormEvent<HTMLFormElement>
    ) {

        event.preventDefault();

        if (!data) {

            setFeedback(
                'Analytics records are unavailable.'
            );

            setFeedbackError(true);

            return;
        }

        try {

            exportHeadAnalytics(data);

            setFeedback(
                'Analytics CSV export generated.'
            );

            setFeedbackError(false);

        } catch {

            setFeedback(
                'Unable to export analytics.'
            );

            setFeedbackError(true);

        }
    }

    /* ========================================
       PAGE CONTENT
    ======================================== */

    return (

        <div className="hd-page ha-page">

            {/* EXPORT FORM */}

            <form
                id="head-analytics-export-form"
                onSubmit={handleExport}
                hidden
            />

            {/* STATISTIC CARDS */}

            <section
                className="hd-statistics"
                aria-label="Library analytics statistics"
            >

                {statistics.map((stat) => (

                    <button
                        type="button"
                        key={stat.label}
                        title={stat.hint}
                        className={`hd-stat-card ha-stat-card hd-${stat.color}`}
                        aria-pressed={selectedMetric === stat.label}
                        onClick={() => setSelectedMetric(selectedMetric === stat.label ? null : stat.label)}
                    >

                        <strong>

                            {typeof stat.value === 'number'
                                ? stat.value.toLocaleString('en-PH')
                                : stat.value}

                        </strong>

                        <span>{stat.label}</span>

                    </button>

                ))}

            </section>

            {selectedMetric && (
                <section className="hd-panel hd-detail-panel" aria-label={`${selectedMetric} details`}>
                    <div className="hd-panel-header">
                        <h2>{selectedMetric} details</h2>
                        <button type="button" className="hd-detail-link" onClick={() => setSelectedMetric(null)}>Close</button>
                    </div>
                    <p>{statistics.find(stat => stat.label === selectedMetric)?.hint}</p>
                    <strong className="hd-detail-total">{statistics.find(stat => stat.label === selectedMetric)?.value}</strong>
                    {!data ? <p>Records are unavailable.</p> : selectedMetric === 'Return Rate' ? (
                        <p>Returned loans divided by all recorded loans, expressed as a percentage. Total recorded loans: {data.borrowings}. Monthly return rates are not available in the current data.</p>
                    ) : (
                        <>
                            <h3>Latest six months</h3>
                            {monthlyUsage.length === 0 ? <p>No monthly records available.</p> : (
                                <div className="hd-detail-list">
                                    {monthlyUsage.map(month => (
                                        <div className="hd-detail-row" key={month.key}>
                                            <span>{month.month}</span>
                                            <strong>{selectedMetric === 'Online Reads' ? month.reads : selectedMetric === 'Book Searches' ? month.searches : month.borrowings}</strong>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <p>Totals may include records outside these six months. Reading and search counts reflect retained records, not complete activity logs.</p>
                        </>
                    )}
                </section>
            )}

            {/* EXPORT FEEDBACK */}

            {feedback && (

                <div
                    className={`ha-feedback ${
                        feedbackError
                            ? 'ha-feedback-error'
                            : 'ha-feedback-success'
                    }`}
                    role={feedbackError ? 'alert' : 'status'}
                >

                    {feedback}

                </div>

            )}

            {/* DATA LOADING ERROR */}

            {analytics.error && (

                <div
                    className="hd-notice hd-error"
                    role="alert"
                >

                    <Info size={17} />

                    <span>
                        Unable to load library analytics records.
                    </span>

                </div>

            )}

            {/* ========================================
                MONTHLY RESOURCE USAGE
            ======================================== */}

            <section className="ha-panel">

                <div className="ha-panel-heading">

                    <h2>
                        Monthly Resource Usage
                    </h2>

                    <p>
                        Latest six months
                    </p>

                </div>

                {analytics.error ? (

                    <div className="ha-empty">

                        <p>Usage records are unavailable.</p>

                    </div>

                ) : (

                    <div
                        className="ha-chart"
                        aria-label="Monthly resource usage chart"
                    >

                        {monthlyUsage.map((month) => (

                            <div
                                key={month.key}
                                className="ha-chart-column"
                            >

                                <div className="ha-bar-track">

                                    <strong className="ha-chart-value">

                                        {month.total}

                                    </strong>

                                    <div
                                        className="ha-bar"
                                        style={{
                                            height: `${
                                                (month.total / maximumUsage) * 85
                                            }%`
                                        }}
                                        title={`${month.month}: ${month.reads} reading records, ${month.searches} searches, ${month.borrowings} borrowings`}
                                    />

                                </div>

                                <span className="ha-chart-label">

                                    {month.month}

                                </span>

                            </div>

                        ))}

                    </div>

                )}

                <p className="ha-chart-note">

                    Reading and search records are grouped
                    by their latest recorded activity.
                    Loans are grouped by their issue date.

                </p>

            </section>

            {/* ========================================
                MOST-READ CATEGORIES
            ======================================== */}

            <section className="ha-panel">

                <div className="ha-panel-heading">

                    <h2>
                        Most-Read Categories
                    </h2>

                </div>

                {categories.length === 0 ? (

                    <div className="ha-empty">

                        <BookOpen
                            size={40}
                            strokeWidth={1.4}
                        />

                        <h3>

                            {analytics.error
                                ? 'Records unavailable'
                                : 'No reading activity recorded'}

                        </h3>

                        <p>
                            {analytics.error
                                ? 'Unable to load category statistics.'
                                : 'Category statistics will appear when users read e-books.'}
                        </p>

                    </div>

                ) : (

                    <div>

                        {categories.map((category) => (

                            <div
                                className="ha-category-row"
                                key={category.category}
                            >

                                <div className="ha-category-info">

                                    <span>

                                        {category.category}

                                    </span>

                                    <small>

                                        {category.reads} reading
                                        {' '}
                                        {category.reads === 1
                                            ? 'record'
                                            : 'records'}

                                    </small>

                                </div>

                                <strong>

                                    {category.percentage}%

                                </strong>

                            </div>

                        ))}

                    </div>

                )}

            </section>

            {/* ANALYTICS INFORMATION */}

            <div className="hd-notice">

                <Info size={17} />

                <span>

                    Analytics are based on retained reading
                    progress, recent unique searches, and
                    recorded library loans in this browser.
                    Reading and search histories are not
                    complete activity logs.

                </span>

            </div>

        </div>

    );
}
