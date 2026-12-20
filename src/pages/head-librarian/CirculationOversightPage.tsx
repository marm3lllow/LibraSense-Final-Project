import { useEffect, useState } from 'react';

import {
    ArrowLeftRight,
    Info
} from 'lucide-react';

import type { User } from '../../types/user';

import { getBookById } from '../../data/books';

import {
    getLevelOneAccounts
} from '../../services/auth.service';

import {
    getAllLoans,
    getLoanFine,
    getOutstandingFine
} from '../../services/loan.service';

import {
    getUserReservations
} from '../../services/reservation.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/circulation-oversight.css';

/* ========================================
   PAGE PROPERTIES
======================================== */

interface CirculationOversightPageProps {
    user: User;
    searchQuery: string;
    initialView?: string;
}

const tabs = [
    'Loans',
    'Reservations',
    'Fines'
] as const;

type CirculationTab = (typeof tabs)[number];
const drilldowns = ['On Loan', 'Overdue', 'Active Reservations', 'Unpaid Fines', 'Borrowed (30 days)', 'Returned (30 days)'] as const;
type Drilldown = (typeof drilldowns)[number] | '';
function getDrilldownTab(view: Drilldown): CirculationTab {
    return view === 'Active Reservations' ? 'Reservations' : view === 'Unpaid Fines' ? 'Fines' : 'Loans';
}

/* ========================================
   FORMAT HELPERS
======================================== */

function formatMoney(amount: number): string {
    return amount.toLocaleString('en-PH', {
        style: 'currency',
        currency: 'PHP',
        minimumFractionDigits: 2
    });
}

function formatDate(value: string | null): string {

    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return date.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Manila'
    });
}

function statusClass(status: string): string {

    return status
        .toLowerCase()
        .replace(/\s+/g, '-');

}

/* ========================================
   CIRCULATION OVERSIGHT
======================================== */

export default function CirculationOversightPage({

    user,
    searchQuery,
    initialView = ""

}: CirculationOversightPageProps) {

    const [drilldown, setDrilldown] = useState<Drilldown>(
        () => drilldowns.find(view => view === initialView) ?? ''
    );
    const [activeTab, setActiveTab] = useState<CirculationTab>(() => getDrilldownTab(drilldown));

    function openDrilldown(view: Drilldown) {
        setDrilldown(view);
        setActiveTab(getDrilldownTab(view));
    }

    const [now, setNow] =
        useState(() => new Date());

    /* ========================================
       AUTOMATIC REFRESH
    ======================================== */

    useEffect(() => {

        function refresh() {
            setNow(new Date());
        }

        window.addEventListener('storage', refresh);
        window.addEventListener('focus', refresh);

        const interval = window.setInterval(
            refresh,
            60000
        );

        return () => {

            window.removeEventListener('storage', refresh);
            window.removeEventListener('focus', refresh);
            window.clearInterval(interval);

        };

    }, []);

    /* ========================================
       LOAD SHARED RECORDS
    ======================================== */

    let members: User[] = [];

    let loans: ReturnType<typeof getAllLoans> = [];

    let reservations:
        ReturnType<typeof getUserReservations> = [];

    let memberLoadError = false;

    let loanLoadError = false;

    let reservationLoadError = false;

    try {

        members = getLevelOneAccounts(user.userId);

    } catch {

        memberLoadError = true;

    }

    try {

        loans = getAllLoans();

    } catch {

        loanLoadError = true;

    }

    try {

        reservations = members.flatMap(
            (member) =>
                getUserReservations(member.idNumber)
        );

    } catch {

        reservationLoadError = true;

    }

    /* ========================================
       RECORD LOOKUP HELPERS
    ======================================== */

    function getMemberName(idNumber: string): string {

        return members.find(
            (member) =>
                member.idNumber === idNumber
        )?.fullName ?? idNumber;

    }

    function getBookTitle(bookId: string): string {

        return getBookById(bookId)?.title ?? bookId;

    }

    /* ========================================
       LOAN RECORDS
    ======================================== */

    const loanRecords = loans.map((loan) => {

        const status = loan.returnedAt

            ? 'Returned'

            : Date.parse(loan.dueAt) < now.getTime()

                ? 'Overdue'

                : 'On Loan';

        return {

            ...loan,

            memberName: getMemberName(loan.userId),

            title: getBookTitle(loan.bookId),

            status,

            totalFine: getLoanFine(loan, now),

            outstanding: getOutstandingFine(loan, now)

        };

    }).sort(
        (first, second) =>
            Date.parse(second.borrowedAt) -
            Date.parse(first.borrowedAt)
    );

    /* ========================================
       RESERVATION RECORDS
    ======================================== */

    const reservationRecords = reservations.map(
        (reservation) => ({

            ...reservation,

            memberName:
                getMemberName(reservation.userId),

            title:
                getBookTitle(reservation.bookId)

        })
    ).sort(
        (first, second) =>
            Date.parse(second.createdAt) -
            Date.parse(first.createdAt)
    );

    /* ========================================
       FINE RECORDS
    ======================================== */

    const fineRecords = loanRecords.filter(

        (record) =>
            record.totalFine > 0 ||
            record.paidFine > 0

    );

    /* ========================================
       STATISTICS
    ======================================== */

    const onLoanCount = loanRecords.filter(
        (record) => !record.returnedAt
    ).length;

    const overdueCount = loanRecords.filter(
        (record) => record.status === 'Overdue'
    ).length;

    const reservationCount =
        reservationRecords.filter(

            (record) =>
                record.status === 'Pending' ||
                record.status === 'Confirmed'

        ).length;

    const unpaidFines = fineRecords.reduce(

        (total, record) =>
            total + record.outstanding,

        0

    );

    const statistics = [
        {
            label: 'On Loan',
            target: 'On Loan' as const,
            value: loanLoadError ? '—' : onLoanCount,
            color: 'blue'
        },
        {
            label: 'Reservations',
            target: 'Active Reservations' as const,
            value: reservationLoadError || memberLoadError
                ? '—'
                : reservationCount,
            color: 'purple'
        },
        {
            label: 'Overdue',
            target: 'Overdue' as const,
            value: loanLoadError ? '—' : overdueCount,
            color: 'cyan'
        },
        {
            label: 'Unpaid Fines',
            target: 'Unpaid Fines' as const,
            value: loanLoadError
                ? '—'
                : formatMoney(unpaidFines),
            color: 'lavender'
        }
    ];

    /* ========================================
       GLOBAL SEARCH
    ======================================== */

    const query =
        searchQuery.trim().toLowerCase();

    function matchesSearch(record: {

        memberName: string;
        title: string;
        userId: string;
        bookId: string;

    }): boolean {

        return [
            record.memberName,
            record.title,
            record.userId,
            record.bookId
        ].some(
            (value) =>
                value.toLowerCase().includes(query)
        );

    }

    const periodStart = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const inPeriod = (date: string | null) => date !== null &&
        Date.parse(date) >= periodStart && Date.parse(date) <= now.getTime();

    const filteredLoans = loanRecords.filter(record => matchesSearch(record) &&
        (drilldown === 'On Loan' ? !record.returnedAt :
            drilldown === 'Overdue' ? record.status === 'Overdue' :
            drilldown === 'Borrowed (30 days)' ? inPeriod(record.borrowedAt) :
            drilldown === 'Returned (30 days)' ? inPeriod(record.returnedAt) : true));

    const filteredReservations = reservationRecords.filter(record => matchesSearch(record) &&
        (drilldown !== 'Active Reservations' || record.status === 'Pending' || record.status === 'Confirmed'));

    const filteredFines = fineRecords.filter(record => matchesSearch(record) &&
        (drilldown !== 'Unpaid Fines' || record.outstanding > 0));

    /* ========================================
       ACTIVE TAB INFORMATION
    ======================================== */

    const recordCount =

        activeTab === 'Loans'

            ? filteredLoans.length

            : activeTab === 'Reservations'

                ? filteredReservations.length

                : filteredFines.length;

    const panelTitle =

        activeTab === 'Loans'

            ? 'Recent Circulation'

            : activeTab === 'Reservations'

                ? 'Reservation Records'

                : 'Fine Records';

    const activeLoadError =

        activeTab === 'Reservations'

            ? reservationLoadError || memberLoadError

            : loanLoadError;

    /* ========================================
       PAGE CONTENT
    ======================================== */

    return (

        <div className="hd-page cov-page">

            {/* STATISTIC CARDS */}

            <section
                className="hd-statistics cov-statistics"
                aria-label="Circulation statistics"
            >

                {statistics.map((stat) => (

                    <button
                        type="button"
                        key={stat.label}
                        className={`hd-stat-card cov-stat-card hd-${stat.color}`}
                        onClick={() => openDrilldown(stat.target)}
                        aria-pressed={drilldown === stat.target}
                    >

                        <strong>{stat.value}</strong>

                        <span>{stat.label}</span>

                    </button>

                ))}

            </section>

            {/* LOADING ERROR */}

            {(memberLoadError ||
                loanLoadError ||
                reservationLoadError) && (

                <div
                    className="hd-notice hd-error"
                    role="alert"
                >

                    <Info size={17} />

                    <span>
                        Some library records could not be loaded.
                    </span>

                </div>

            )}

            {/* CIRCULATION TABS */}

            <div
                className="cov-tabs"
                aria-label="Circulation record type"
            >

                {tabs.map((tab) => (

                    <button
                        type="button"
                        key={tab}
                        className={`cov-tab ${
                            activeTab === tab
                                ? 'is-active'
                                : ''
                        }`}
                        aria-pressed={activeTab === tab}
                        onClick={() => { setDrilldown(""); setActiveTab(tab); }}
                    >

                        {tab}

                    </button>

                ))}

            </div>

            {drilldown && (
                <div className="hd-filter-summary" role="status">
                    <span>Showing: {drilldown}{drilldown === 'Active Reservations' ? ' (individual reservations)' : ''}</span>
                    <button type="button" className="hd-detail-link" onClick={() => setDrilldown('')}>Clear filter</button>
                </div>
            )}

            {/* RECORDS PANEL */}

            <section className="cov-panel">

                <div className="cov-panel-heading">

                    <h2>{drilldown || panelTitle}</h2>

                    <span>

                        {activeLoadError
                            ? 'Records unavailable'
                            : `${recordCount} ${
                                recordCount === 1
                                    ? 'record'
                                    : 'records'
                            }`}

                    </span>

                </div>

                {activeLoadError || recordCount === 0 ? (

                    <div className="cov-empty">

                        <ArrowLeftRight
                            size={40}
                            strokeWidth={1.4}
                        />

                        <h3>
                            {activeLoadError
                                ? 'Records unavailable'
                                : 'No matching records'}
                        </h3>

                        <p>
                            {activeLoadError
                                ? 'Unable to load the selected records.'
                                : 'Records will appear here when available.'}
                        </p>

                    </div>

                ) : (

                    <div className="cov-table-wrapper">

                        {/* LOANS TAB */}

                        {activeTab === 'Loans' && (

                            <table className="cov-table">

                                <thead>

                                    <tr>
                                        <th>Member</th>
                                        <th>Book</th>
                                        {drilldown === 'Borrowed (30 days)' && <th>Date Borrowed</th>}
                                        {drilldown === 'Returned (30 days)' && <th>Date Returned</th>}
                                        <th>Due Date</th>
                                        <th>Status</th>
                                    </tr>

                                </thead>

                                <tbody>

                                    {filteredLoans.map((record) => (

                                        <tr key={record.id}>

                                            <td>

                                                <div className="cov-record-info">
                                                    <strong>{record.memberName}</strong>
                                                    <small>{record.userId}</small>
                                                </div>

                                            </td>

                                            <td>

                                                <div className="cov-record-info">
                                                    <strong>{record.title}</strong>
                                                    <small>{record.bookId}</small>
                                                </div>

                                            </td>

                                            {drilldown === 'Borrowed (30 days)' && <td>{formatDate(record.borrowedAt)}</td>}
                                            {drilldown === 'Returned (30 days)' && <td>{formatDate(record.returnedAt)}</td>}
                                            <td>
                                                {formatDate(record.dueAt)}
                                            </td>

                                            <td>

                                                <span
                                                    className={`cov-status cov-status-${statusClass(record.status)}`}
                                                >

                                                    {record.status}

                                                </span>

                                            </td>

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                        )}

                        {/* RESERVATIONS TAB */}

                        {activeTab === 'Reservations' && (

                            <table className="cov-table">

                                <thead>

                                    <tr>
                                        <th>Member</th>
                                        <th>Book</th>
                                        <th>Pickup Date</th>
                                        <th>Status</th>
                                    </tr>

                                </thead>

                                <tbody>

                                    {filteredReservations.map((record) => (

                                        <tr key={record.id}>

                                            <td>

                                                <div className="cov-record-info">
                                                    <strong>{record.memberName}</strong>
                                                    <small>{record.userId}</small>
                                                </div>

                                            </td>

                                            <td>

                                                <div className="cov-record-info">
                                                    <strong>{record.title}</strong>
                                                    <small>{record.bookId}</small>
                                                </div>

                                            </td>

                                            <td>
                                                {record.pickupDate}
                                            </td>

                                            <td>

                                                <span
                                                    className={`cov-status cov-status-${statusClass(record.status)}`}
                                                >

                                                    {record.status}

                                                </span>

                                            </td>

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                        )}

                        {/* FINES TAB */}

                        {activeTab === 'Fines' && (

                            <table className="cov-table cov-fines-table">

                                <thead>

                                    <tr>
                                        <th>Member</th>
                                        <th>Book</th>
                                        <th>Total Fine</th>
                                        <th>Paid</th>
                                        <th>Balance</th>
                                        <th>Status</th>
                                    </tr>

                                </thead>

                                <tbody>

                                    {filteredFines.map((record) => (

                                        <tr key={record.id}>

                                            <td>

                                                <div className="cov-record-info">
                                                    <strong>{record.memberName}</strong>
                                                    <small>{record.userId}</small>
                                                </div>

                                            </td>

                                            <td>

                                                <div className="cov-record-info">
                                                    <strong>{record.title}</strong>
                                                    <small>{record.bookId}</small>
                                                </div>

                                            </td>

                                            <td>
                                                {formatMoney(record.totalFine)}
                                            </td>

                                            <td>
                                                {formatMoney(record.paidFine)}
                                            </td>

                                            <td>
                                                {formatMoney(record.outstanding)}
                                            </td>

                                            <td>

                                                <span
                                                    className={`cov-status ${
                                                        record.outstanding > 0
                                                            ? 'cov-status-unpaid'
                                                            : 'cov-status-settled'
                                                    }`}
                                                >

                                                    {record.outstanding > 0
                                                        ? 'Unpaid'
                                                        : 'Settled'}

                                                </span>

                                            </td>

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                        )}

                    </div>

                )}

            </section>

            {/* ADMINISTRATIVE NOTICE */}

            <div className="hd-notice">

                <Info size={17} />

                <span>
                    Circulation Oversight provides read-only
                    access to library transactions. Book issuance,
                    returns, reservation processing, and fine
                    payments are managed by Level 2 personnel.
                </span>

            </div>

        </div>

    );

}
