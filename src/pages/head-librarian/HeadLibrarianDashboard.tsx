import {
    useEffect,
    useState,
    useSyncExternalStore
} from 'react';

import {
    Info,
    ArrowLeftRight
} from 'lucide-react';

import {
    subscribeCatalog,
    getCatalogSnapshot
} from '../../data/books';

import {
    getAllLoans
} from '../../services/loan.service';

import type { Loan } from '../../types/loan';

import {
    getInventoryDiscrepancyCount
} from '../../services/inventory.service';

import '../../styles/head-librarian-dashboard.css';

/* ========================================
   EXECUTIVE DASHBOARD PROPERTIES
======================================== */

interface HeadLibrarianDashboardProps {
    pendingArchiveCount: number | null;
    reservedBookIds: string[];
    reservationLoadError?: boolean;
    onNavigate: (page: string, view?: string) => void;
}

/* ========================================
   EXECUTIVE DASHBOARD
======================================== */

export default function HeadLibrarianDashboard({

    pendingArchiveCount,
    reservedBookIds,
    reservationLoadError = false,
    onNavigate

}: HeadLibrarianDashboardProps) {

    const catalog = useSyncExternalStore(
        subscribeCatalog,
        getCatalogSnapshot
    );

    const [now, setNow] = useState(
        () => Date.now()
    );

    /* ========================================
       AUTOMATIC DATA REFRESH
    ======================================== */

    useEffect(() => {

        function refresh() {
            setNow(Date.now());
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

    }, []);

    /* ========================================
       LOAD CIRCULATION RECORDS
    ======================================== */

    let loans: Loan[] = [];
    let loanLoadError = false;

    try {

        loans = getAllLoans();

    } catch {

        loanLoadError = true;

    }

    /* ========================================
       COLLECTION STATISTICS
    ======================================== */

    const totalPhysicalBooks = catalog.filter(

        (book) =>
            book.format === 'Physical Book'

    ).length;

    const activeLoans = loans.filter(

        (loan) =>
            loan.returnedAt === null

    );

    const overdueLoans = activeLoans.filter(

        (loan) =>
            Date.parse(loan.dueAt) < now

    );

    const totalReservedBooks = new Set(
        reservedBookIds
    ).size;

    /* ========================================
       CIRCULATION ACTIVITY
       LAST 30 DAYS
    ======================================== */

    const periodStart =
        now - 30 * 24 * 60 * 60 * 1000;

    const borrowedDuringPeriod = loans.filter(

        (loan) =>

            Date.parse(loan.borrowedAt) >=
                periodStart &&

            Date.parse(loan.borrowedAt) <= now

    ).length;

    const returnedDuringPeriod = loans.filter(

        (loan) =>

            loan.returnedAt !== null &&

            Date.parse(loan.returnedAt) >=
                periodStart &&

            Date.parse(loan.returnedAt) <= now

    ).length;

    /* ========================================
       EXECUTIVE STATISTICS
    ======================================== */

    const statistics = [
        {
            label: 'Physical Books',
            value: totalPhysicalBooks,
            page: 'Collection Oversight',
            view: 'Physical',
            color: 'blue'
        },
        {
            label: 'Active Loans',
            value: loanLoadError
                ? '—'
                : activeLoans.length,
            page: 'Circulation Oversight',
            view: 'On Loan',
            color: 'purple'
        },
        {
            label: 'Overdue',
            value: loanLoadError
                ? '—'
                : overdueLoans.length,
            page: 'Circulation Oversight',
            view: 'Overdue',
            color: 'cyan'
        },
        {
            label: 'Archive Requests',
            value: pendingArchiveCount ?? '—',
            page: 'Archive Review',
            view: '',
            color: 'lavender'
        }
    ];

    /* ========================================
       CIRCULATION SNAPSHOT
    ======================================== */

    const circulationSnapshot = [
        {
            label: 'Borrowed',
            value: borrowedDuringPeriod
        },
        {
            label: 'Returned',
            value: returnedDuringPeriod
        },
        {
            label: 'Reserved',
            value: totalReservedBooks
        },
        {
            label: 'Overdue',
            value: overdueLoans.length
        }
    ];

    const maximumValue = Math.max(

        1,

        ...circulationSnapshot.map(
            (item) => item.value
        )

    );

    /* ========================================
    INVENTORY DISCREPANCIES
    ======================================== */

    let inventoryDiscrepancies: number | string;

    try {

        inventoryDiscrepancies =
            getInventoryDiscrepancyCount();

    } catch {

        inventoryDiscrepancies = '—';

    }

    /* ========================================
       ATTENTION ITEMS
    ======================================== */

    const attentionItems = [
        {
            title: 'Archive requests to review',
            value: pendingArchiveCount ?? '—',
            page: 'Archive Review',
            view: '',
            color: 'warning'
        },
        {
            title: 'Overdue books recorded',
            value: loanLoadError
                ? '—'
                : overdueLoans.length,
            page: 'Circulation Oversight',
            view: 'Overdue',
            color: 'danger'
        },
        {
            title: 'Inventory discrepancies',
            value: inventoryDiscrepancies,
            page: 'Inventory',
            view: '',
            color: 'primary'
        }
    ];

    /* ========================================
       DASHBOARD CONTENT
    ======================================== */

    return (

        <div className="hd-page hd-executive-page">

            {/* ========================================
                EXECUTIVE STATISTIC CARDS
            ======================================== */}

            <section
                className="hd-statistics"
                aria-label="Executive statistics"
            >

                {statistics.map((stat) => (

                    <button
                        type="button"
                        key={stat.label}
                        className={`hd-stat-card hd-${stat.color}`}
                        onClick={() =>
                            onNavigate(stat.page, stat.view)
                        }
                    >

                        <strong>

                            {typeof stat.value === 'number'
                                ? stat.value.toLocaleString('en-PH')
                                : stat.value}

                        </strong>

                        <span>

                            {stat.label}

                        </span>

                    </button>

                ))}

            </section>

            {/* ========================================
                RECORD LOADING ERROR
            ======================================== */}

            {(loanLoadError ||
                reservationLoadError) && (

                <div
                    className="hd-notice hd-error"
                    role="alert"
                >

                    <Info size={17} />

                    <span>

                        Some circulation records
                        could not be loaded.

                    </span>

                </div>

            )}

            <div className="hd-content-grid">

                {/* ========================================
                    CIRCULATION SNAPSHOT
                ======================================== */}

                <section className="hd-panel">

                    <div className="hd-panel-header">

                        <h2>
                            Circulation Snapshot
                        </h2>

                    </div>

                    {loanLoadError ||
                        reservationLoadError ? (

                        <div className="hd-empty">

                            <ArrowLeftRight
                                size={36}
                                strokeWidth={1.4}
                            />

                            <p>
                                Circulation records unavailable.
                            </p>

                        </div>

                    ) : (

                        <div className="hd-snapshot-content">

                            <div
                                className="hd-horizontal-chart"
                                aria-label="Circulation activity"
                            >

                                {circulationSnapshot.map(
                                    (item) => (

                                        <button
                                            type="button"
                                            className="hd-horizontal-row hd-clickable-row"
                                            key={item.label}
                                            onClick={() => onNavigate("Circulation Oversight", item.label === "Borrowed" ? "Borrowed (30 days)" : item.label === "Returned" ? "Returned (30 days)" : item.label === "Reserved" ? "Active Reservations" : "Overdue")}
                                        >

                                            <span className="hd-horizontal-label">

                                                {item.label}

                                            </span>

                                            <span className="hd-horizontal-track">

                                                <span
                                                    className="hd-horizontal-bar"
                                                    style={{
                                                        width: `${
                                                            item.value /
                                                            maximumValue *
                                                            100
                                                        }%`
                                                    }}
                                                />

                                                <span className="hd-horizontal-value">

                                                    {item.value}

                                                </span>

                                            </span>

                                        </button>

                                    )
                                )}

                            </div>

                            <p className="hd-chart-note">

                                Borrowed and returned:
                                last 30 days.
                                Reserved and overdue:
                                current records.

                            </p>

                        </div>

                    )}

                </section>

                {/* ========================================
                    NEEDS YOUR ATTENTION
                ======================================== */}

                <section className="hd-panel">

                    <div className="hd-panel-header">

                        <h2>
                            Needs Your Attention
                        </h2>

                    </div>

                    <div className="hd-attention-list">

                        {attentionItems.map((item) => (

                            <button
                                type="button"
                                key={item.title}
                                className="hd-attention-item"
                                onClick={() =>
                                    onNavigate(item.page, item.view)
                                }
                            >

                                <span
                                    className={`hd-attention-count hd-count-${item.color}`}
                                >

                                    {item.value}

                                </span>

                                <span className="hd-attention-title">

                                    {item.title}

                                </span>

                            </button>

                        ))}

                    </div>

                </section>

            </div>

        </div>

    );
}
