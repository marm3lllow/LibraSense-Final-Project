
import { useEffect, useState } from 'react';

import {
    BookOpen,
    CalendarCheck,
    Receipt,
    History,
    Info
} from 'lucide-react';

import type { Loan } from '../../types/loan';
import type { Reservation } from '../../types/reservation';

import { getBookById } from '../../data/books';

import {
    isActiveLoan,
    getLoanStatus,
    getLoanFine,
    getOverdueDays,
    getOutstandingFine
} from '../../services/loan.service';

import {
    isActiveReservation
} from '../../services/reservation.service';

import '../../styles/library-user.css';
import '../../styles/my-library.css';

/* ========================================
   MY LIBRARY TYPES
======================================== */

type LibraryTab =
    | 'Current Loans'
    | 'Reservations'
    | 'Borrowing History'
    | 'Fines';

interface MyLibraryPageProps {
    loans: Loan[];
    reservations: Reservation[];
    onNavigate: (page: string) => void;
    onViewBook: (bookId: string) => void;
}

const libraryTabs: LibraryTab[] = [
    'Current Loans',
    'Reservations',
    'Borrowing History',
    'Fines'
];

/* ========================================
   FORMATTING FUNCTIONS
======================================== */

function formatDateTime(value: string): string {
    return new Intl.DateTimeFormat('en-PH', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    }).format(new Date(value));
}

function formatPickupDate(value: string): string {
    return new Intl.DateTimeFormat('en-PH', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    }).format(new Date(`${value}T00:00:00+08:00`));
}

function formatCurrency(value: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(value);
}

/* ========================================
   MY LIBRARY COMPONENT
======================================== */

export default function MyLibraryPage({
    loans,
    reservations,
    onNavigate,
    onViewBook
}: MyLibraryPageProps) {

    const [activeTab, setActiveTab] =
        useState<LibraryTab>('Current Loans');

    const [now, setNow] =
        useState(() => new Date());

    /* Update overdue calculations every minute */

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNow(new Date());
        }, 60000);

        return () => window.clearInterval(timer);
    }, []);

    /* ========================================
       LIBRARY RECORDS
    ======================================== */

    const activeLoans = loans.filter(
        isActiveLoan
    );

    const activeReservations = reservations.filter(
        isActiveReservation
    );

    const borrowingHistory = loans
        .filter((loan) => loan.returnedAt !== null)
        .sort(
            (first, second) =>
                Date.parse(second.returnedAt ?? '') -
                Date.parse(first.returnedAt ?? '')
        );

    const sortedReservations = [...reservations]
        .sort(
            (first, second) =>
                Date.parse(second.createdAt) -
                Date.parse(first.createdAt)
        );

    const outstandingLoans = loans.filter(
        (loan) => getOutstandingFine(loan, now) > 0
    );

    const unpaidFines = loans.reduce(
        (total, loan) =>
            total + getOutstandingFine(loan, now),
        0
    );

    /* ========================================
       DASHBOARD STATISTICS
    ======================================== */

    const statistics = [
        {
            label: 'Active Loans',
            value: activeLoans.length,
            icon: BookOpen
        },
        {
            label: 'Reservations',
            value: activeReservations.length,
            icon: CalendarCheck
        },
        {
            label: 'Unpaid Fines',
            value: formatCurrency(unpaidFines),
            icon: Receipt
        }
    ];

    /* ========================================
       LOAN RECORD CARD
    ======================================== */

    function renderLoan(loan: Loan) {

        const book = getBookById(loan.bookId);

        const status = getLoanStatus(loan, now);

        const overdueDays = getOverdueDays(loan, now);

        const outstandingFine =
            getOutstandingFine(loan, now);

        return (
            <article
                key={loan.id}
                className="ml-record"
            >

                <div className="ml-book-visual">

                    <div
                        className={`lu-book-cover ml-book-cover ${
                            book?.color ?? 'blue'
                        }`}
                    >
                        <BookOpen
                            size={30}
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />
                    </div>

                    <span
                        className={`ml-status status-${status.toLowerCase()}`}
                    >
                        {status}
                    </span>

                </div>

                <div className="ml-record-info">

                    <h3>
                        {book?.title ?? 'Unknown book'}
                    </h3>

                    {book && (
                        <p>{book.author}</p>
                    )}

                    <dl className="ml-record-dates">

                        <div>
                            <dt>Borrowed</dt>
                            <dd>
                                {formatDateTime(loan.borrowedAt)}
                            </dd>
                        </div>

                        <div>
                            <dt>Due Date</dt>
                            <dd>
                                {formatDateTime(loan.dueAt)}
                            </dd>
                        </div>

                        {loan.returnedAt && (
                            <div>
                                <dt>Returned</dt>
                                <dd>
                                    {formatDateTime(
                                        loan.returnedAt
                                    )}
                                </dd>
                            </div>
                        )}

                    </dl>

                    {overdueDays > 0 && (
                        <p className="ml-overdue-text">
                            {overdueDays} chargeable overdue
                            {' '}
                            {overdueDays === 1
                                ? 'day'
                                : 'days'}
                        </p>
                    )}

                    {outstandingFine > 0 && (
                        <p className="ml-overdue-text">
                            Outstanding fine:
                            {' '}
                            {formatCurrency(outstandingFine)}
                        </p>
                    )}

                    {book && (
                        <button
                            type="button"
                            className="lu-outline-button ml-view-button"
                            onClick={() =>
                                onViewBook(book.id)
                            }
                        >
                            View Book
                        </button>
                    )}

                </div>

            </article>
        );
    }

    /* ========================================
       RESERVATION RECORD CARD
    ======================================== */

    function renderReservation(
        reservation: Reservation
    ) {

        const book = getBookById(
            reservation.bookId
        );

        return (
            <article
                key={reservation.id}
                className="ml-record"
            >

                <div className="ml-book-visual">

                    <div
                        className={`lu-book-cover ml-book-cover ${
                            book?.color ?? 'blue'
                        }`}
                    >
                        <BookOpen
                            size={30}
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />
                    </div>

                    <span
                        className={`ml-status status-${
                            reservation.status.toLowerCase()
                        }`}
                    >
                        {reservation.status}
                    </span>

                </div>

                <div className="ml-record-info">

                    <h3>
                        {book?.title ?? 'Unknown book'}
                    </h3>

                    {book && (
                        <p>{book.author}</p>
                    )}

                    <dl className="ml-record-dates">

                        <div>
                            <dt>Pickup Date</dt>
                            <dd>
                                {formatPickupDate(
                                    reservation.pickupDate
                                )}
                            </dd>
                        </div>

                        <div>
                            <dt>Requested</dt>
                            <dd>
                                {formatDateTime(
                                    reservation.createdAt
                                )}
                            </dd>
                        </div>

                    </dl>

                    {reservation.status === 'Pending' && (
                        <p>
                            Awaiting librarian confirmation.
                        </p>
                    )}

                    {reservation.remarks && (
                        <p>
                            Remarks: {reservation.remarks}
                        </p>
                    )}

                    <div className="ml-record-actions">

                        {book && (
                            <button
                                type="button"
                                className="lu-outline-button"
                                onClick={() =>
                                    onViewBook(book.id)
                                }
                            >
                                View Book
                            </button>
                        )}

                        {reservation.status === 'Pending' && (
                            <button
                                type="button"
                                className="lu-outline-button"
                                onClick={() =>
                                    onNavigate('Book Reservation')
                                }
                            >
                                Manage Reservation
                            </button>
                        )}

                    </div>

                </div>

            </article>
        );
    }

    /* ========================================
       TAB CONTENT
    ======================================== */

    function renderTabContent() {

        switch (activeTab) {

            /* Current Loans */

            case 'Current Loans':
                return (
                    <>
                        <h2>Current Loans</h2>

                        {activeLoans.length === 0 ? (
                            <div className="ml-empty-state">

                                <BookOpen
                                    size={40}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />

                                <h3>No active loans</h3>

                                <p>
                                    Books borrowed through the
                                    library will appear here.
                                </p>

                                <button
                                    type="button"
                                    className="lu-primary-button"
                                    onClick={() =>
                                        onNavigate('Search Books')
                                    }
                                >
                                    Browse Books
                                </button>

                            </div>
                        ) : (
                            <div className="ml-record-list">
                                {activeLoans.map(renderLoan)}
                            </div>
                        )}
                    </>
                );

            /* Reservations */

            case 'Reservations':
                return (
                    <>
                        <h2>My Reservations</h2>

                        {sortedReservations.length === 0 ? (
                            <div className="ml-empty-state">

                                <CalendarCheck
                                    size={40}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />

                                <h3>No reservations yet</h3>

                                <p>
                                    Your reservation requests
                                    will appear here.
                                </p>

                                <button
                                    type="button"
                                    className="lu-primary-button"
                                    onClick={() =>
                                        onNavigate('Book Reservation')
                                    }
                                >
                                    Reserve a Book
                                </button>

                            </div>
                        ) : (
                            <div className="ml-record-list">
                                {sortedReservations.map(
                                    renderReservation
                                )}
                            </div>
                        )}
                    </>
                );

            /* Borrowing History */

            case 'Borrowing History':
                return (
                    <>
                        <h2>Borrowing History</h2>

                        {borrowingHistory.length === 0 ? (
                            <div className="ml-empty-state">

                                <History
                                    size={40}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />

                                <h3>No borrowing history</h3>

                                <p>
                                    Your previously returned
                                    books will appear here.
                                </p>

                            </div>
                        ) : (
                            <div className="ml-record-list">
                                {borrowingHistory.map(renderLoan)}
                            </div>
                        )}
                    </>
                );

            /* Fines */

            case 'Fines':
                return (
                    <>
                        <h2>Fines and Accountabilities</h2>

                        <div className="ml-fine-summary">

                            <span>
                                Total Outstanding Balance
                            </span>

                            <strong
                                className={
                                    unpaidFines > 0
                                        ? 'has-fine'
                                        : 'no-fine'
                                }
                            >
                                {formatCurrency(unpaidFines)}
                            </strong>

                        </div>

                        <div className="ml-policy-notice">

                            <Info
                                size={18}
                                aria-hidden="true"
                            />

                            <p>
                                The overdue fine is PHP 25.00
                                per chargeable day.
                                Payments are recorded by
                                authorized personnel.
                            </p>

                        </div>

                        {outstandingLoans.length === 0 ? (
                            <div className="ml-empty-state">

                                <Receipt
                                    size={40}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />

                                <h3>No unpaid fines</h3>

                                <p>
                                    You have no outstanding
                                    overdue fines.
                                </p>

                            </div>
                        ) : (
                            <div className="ml-record-list">

                                {outstandingLoans.map((loan) => {

                                    const book = getBookById(
                                        loan.bookId
                                    );

                                    return (
                                        <article
                                            key={loan.id}
                                            className="ml-fine-record"
                                        >

                                            <h3>
                                                {book?.title ??
                                                    'Unknown book'}
                                            </h3>

                                            <dl>

                                                <div>
                                                    <dt>
                                                        Overdue Days
                                                    </dt>
                                                    <dd>
                                                        {getOverdueDays(
                                                            loan,
                                                            now
                                                        )}
                                                    </dd>
                                                </div>

                                                <div>
                                                    <dt>
                                                        Total Fine
                                                    </dt>
                                                    <dd>
                                                        {formatCurrency(
                                                            getLoanFine(
                                                                loan,
                                                                now
                                                            )
                                                        )}
                                                    </dd>
                                                </div>

                                                <div>
                                                    <dt>
                                                        Amount Paid
                                                    </dt>
                                                    <dd>
                                                        {formatCurrency(
                                                            loan.paidFine
                                                        )}
                                                    </dd>
                                                </div>

                                                <div>
                                                    <dt>
                                                        Outstanding
                                                    </dt>
                                                    <dd className="ml-overdue-text">
                                                        {formatCurrency(
                                                            getOutstandingFine(
                                                                loan,
                                                                now
                                                            )
                                                        )}
                                                    </dd>
                                                </div>

                                            </dl>

                                        </article>
                                    );
                                })}

                            </div>
                        )}

                    </>
                );
        }
    }

    /* ========================================
       PAGE INTERFACE
    ======================================== */

    return (
        <div className="ml-page">

            {/* Quick action */}

            <div className="ml-page-actions">

                <button
                    type="button"
                    className="lu-primary-button"
                    onClick={() =>
                        onNavigate('Book Reservation')
                    }
                >
                    <CalendarCheck size={18} />
                    Book a Borrow
                </button>

            </div>

            {/* Statistics */}

            <section
                className="lu-statistics ml-statistics"
                aria-label="My Library statistics"
            >

                {statistics.map((stat) => {

                    const Icon = stat.icon;

                    return (
                        <article
                            key={stat.label}
                            className="lu-stat-card"
                        >

                            <div className="lu-stat-icon">
                                <Icon
                                    size={22}
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                            </div>

                            <div className="lu-stat-info">
                                <strong>{stat.value}</strong>
                                <span>{stat.label}</span>
                            </div>

                        </article>
                    );
                })}

            </section>

            {/* Library records */}

            <section className="lu-section ml-content">

                <nav
                    className="ml-tabs"
                    aria-label="Library records"
                >

                    {libraryTabs.map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            className={`ml-tab ${
                                activeTab === tab
                                    ? 'is-active'
                                    : ''
                            }`}
                            aria-pressed={activeTab === tab}
                            onClick={() => setActiveTab(tab)}
                        >
                            {tab}
                        </button>
                    ))}

                </nav>

                <div className="ml-tab-content">
                    {renderTabContent()}
                </div>

            </section>

        </div>
    );
}
