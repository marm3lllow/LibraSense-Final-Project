import { useState } from 'react';

import {
    CalendarCheck,
    Clock,
    CheckCircle,
    XCircle
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Reservation } from '../../types/reservation';

import { getBookById } from '../../data/books';

import {
    issueBook
} from '../../services/circulation.service';

import {
    getLevelOneAccounts
} from '../../services/auth.service';

import {
    getAllReservations,
    reviewReservation
} from '../../services/reservation.service';

import ConfirmActionDialog from './ConfirmActionDialog';

import '../../styles/books-management.css';
import '../../styles/archiving.css';
import '../../styles/books-circulation.css';

/* ========================================
   RESERVATION PAGE TYPES
======================================== */

interface BooksReservationPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    onTransactionChange: () => void;
}

const filters = [
    'All',
    'Pending',
    'Confirmed',
    'Collected',
    'Rejected',
    'Cancelled',
    'Expired'
] as const;

type ReservationFilter = (typeof filters)[number];

interface ReviewTarget {
    id: string;
    decision: 'Confirmed' | 'Rejected';
}

/* ========================================
   BOOKS RESERVATION PAGE
======================================== */

export default function BooksReservationPage({
    user,
    searchQuery,
    onSearchChange,
    onTransactionChange
}: BooksReservationPageProps) {

    const [filter, setFilter] =
        useState<ReservationFilter>('All');

    const [feedback, setFeedback] =
        useState('');

    const [reviewTarget, setReviewTarget] =
        useState<ReviewTarget | null>(null);

    /* ========================================
       LOAD RESERVATION RECORDS
    ======================================== */

    let reservations: Reservation[] = [];
    let members: User[] = [];
    let loadError = false;

    try {

        reservations = getAllReservations(
            user.userId
        );

        members = getLevelOneAccounts(
            user.userId
        );

    } catch {

        loadError = true;

    }

    /* ========================================
       RESERVATION STATISTICS
    ======================================== */

    const statistics = [
        {
            label: 'Pending Requests',
            value: reservations.filter(
                (item) => item.status === 'Pending'
            ).length,
            icon: Clock
        },
        {
            label: 'Confirmed',
            value: reservations.filter(
                (item) => item.status === 'Confirmed'
            ).length,
            icon: CalendarCheck
        },
        {
            label: 'Collected',
            value: reservations.filter(
                (item) => item.status === 'Collected'
            ).length,
            icon: CheckCircle
        },
        {
            label: 'Rejected',
            value: reservations.filter(
                (item) => item.status === 'Rejected'
            ).length,
            icon: XCircle
        }
    ];

    /* ========================================
       PREPARE RESERVATION RECORDS
    ======================================== */

    const records = reservations.map((reservation) => {

        const book = getBookById(
            reservation.bookId
        );

        const member = members.find(
            (item) =>
                item.idNumber === reservation.userId
        );

        return {
            ...reservation,
            title: book?.title ?? 'Book not recorded',
            memberName: member?.fullName ??
                'Member not recorded'
        };

    }).filter((record) => {

        const term =
            searchQuery.trim().toLowerCase();

        return (
            (
                filter === 'All' ||
                record.status === filter
            ) &&
            [
                record.title,
                record.memberName,
                record.userId,
                record.bookId
            ].some(
                (value) =>
                    value.toLowerCase().includes(term)
            )
        );

    }).sort(
        (first, second) =>
            Date.parse(second.createdAt) -
            Date.parse(first.createdAt)
    );

    /* ========================================
       OPEN CONFIRMATION POP-UP
    ======================================== */

    function handleReview(
        id: string,
        decision: 'Confirmed' | 'Rejected'
    ) {

        setFeedback('');

        setReviewTarget({
            id,
            decision
        });

    }

    /* ========================================
       SELECTED RESERVATION INFORMATION
    ======================================== */

    const selectedReservation = reviewTarget
        ? reservations.find(
            (item) => item.id === reviewTarget.id
        )
        : undefined;

    const selectedBook = selectedReservation
        ? getBookById(selectedReservation.bookId)
        : undefined;

    const selectedMember = selectedReservation
        ? members.find(
            (item) =>
                item.idNumber ===
                selectedReservation.userId
        )
        : undefined;

    /* ========================================
       CONFIRM AND ISSUE RESERVED BOOK
    ======================================== */

    function handleConfirmAndIssue(
        reservationId: string
    ): {
        success: boolean;
        message: string;
    } {

        let confirmationSaved = false;

        try {

            const latestReservations =
                getAllReservations(user.userId);

            const reservation = latestReservations.find(
                (item) => item.id === reservationId
            );

            if (!reservation) {

                return {
                    success: false,
                    message: 'Reservation record not found.'
                };

            }

            /* Prevent duplicate collection */

            if (reservation.status === 'Collected') {

                return {
                    success: false,
                    message:
                        'This reservation has already been collected.'
                };

            }

            /* Validate reservation status */

            if (
                reservation.status !== 'Pending' &&
                reservation.status !== 'Confirmed'
            ) {

                return {
                    success: false,
                    message:
                        'This reservation is no longer available for issuance.'
                };

            }

            /* Validate book record */

            const book = getBookById(
                reservation.bookId
            );

            if (!book) {

                return {
                    success: false,
                    message: 'Book record not found.'
                };

            }

            /* Validate borrower account */

            const borrower = getLevelOneAccounts(
                user.userId
            ).find(
                (item) =>
                    item.idNumber === reservation.userId
            );

            if (
                !borrower ||
                borrower.status !== 'active' ||
                borrower.accessLevel !== 1
            ) {

                return {
                    success: false,
                    message:
                        'The borrower does not have an active library account.'
                };

            }

            /* Confirm pending reservation */

            if (reservation.status === 'Pending') {

                const confirmation = reviewReservation(
                    user.userId,
                    reservation.id,
                    'Confirmed'
                );

                if (!confirmation.success) {

                    return {
                        success: false,
                        message: confirmation.message ??
                            'Unable to confirm the reservation.'
                    };

                }

                confirmationSaved = true;

            }

            /* ========================================
               AUTOMATIC BOOK ISSUANCE
            ======================================== */

            const result = issueBook(
                user.userId,
                {
                    borrowerId: reservation.userId,
                    bookId: reservation.bookId
                }
            );

            if (!result.success) {

                return {
                    success: false,
                    message: confirmationSaved
                        ? `Reservation confirmed, but issuance failed. ${
                            result.message ??
                            'Please try issuing the book again.'
                        }`
                        : result.message ??
                            'Unable to issue the reserved book.'
                };

            }

            /* Display successful issuance */

            setFeedback(
                `${book.title} has been successfully issued to ${borrower.fullName}.`
            );

            setReviewTarget(null);

            return {
                success: true,
                message: 'Reserved book issued successfully.'
            };

        } catch {

            return {
                success: false,
                message: confirmationSaved
                    ? 'Reservation confirmed, but issuance could not be completed. Please check the current records.'
                    : 'Unable to complete the reservation issuance.'
            };

        } finally {

            onTransactionChange();

        }

    }

    /* ========================================
       CONFIRMATION AND REJECTION HANDLER
    ======================================== */

    function handleReservationAction() {

        if (!reviewTarget) {

            return {
                success: false,
                message: 'No reservation selected.'
            };

        }

        /* Confirm and automatically issue */

        if (reviewTarget.decision === 'Confirmed') {

            return handleConfirmAndIssue(
                reviewTarget.id
            );

        }

        /* Reject reservation */

        try {

            const result = reviewReservation(
                user.userId,
                reviewTarget.id,
                'Rejected'
            );

            if (result.success) {

                setFeedback(
                    'Reservation rejected successfully.'
                );

                setReviewTarget(null);

            }

            return result;

        } catch {

            return {
                success: false,
                message: 'Unable to reject the reservation.'
            };

        } finally {

            onTransactionChange();

        }

    }

    /* ========================================
       PAGE CONTENT
    ======================================== */

    return (

        <div className="bm-page cc-page">

            {/* ========================================
                RESERVATION CONFIRMATION DIALOG
            ======================================== */}

            {reviewTarget && (

                <ConfirmActionDialog

                    variant={
                        reviewTarget.decision === 'Confirmed'
                            ? 'confirm'
                            : 'reject'
                    }

                    title={
                        reviewTarget.decision === 'Confirmed'
                            ? 'Confirm Book Issuance'
                            : 'Reject this reservation?'
                    }

                    description={
                        reviewTarget.decision === 'Confirmed'
                            ? 'Review the reservation information before issuing the book.'
                            : 'Review the reservation information before rejecting this request.'
                    }

                    details={
                        selectedReservation && (

                            <dl className="br-issuance-details">

                                <div className="br-detail-field br-detail-full">

                                    <dt>Book Title</dt>

                                    <dd>
                                        {selectedBook?.title ??
                                            selectedReservation.bookId}
                                    </dd>

                                </div>

                                <div className="br-detail-field">

                                    <dt>Book ID</dt>

                                    <dd>
                                        {selectedReservation.bookId}
                                    </dd>

                                </div>

                                <div className="br-detail-field">

                                    <dt>Borrower ID</dt>

                                    <dd>
                                        {selectedReservation.userId}
                                    </dd>

                                </div>

                                <div className="br-detail-field">

                                    <dt>Borrower</dt>

                                    <dd>
                                        {selectedMember?.fullName ??
                                            'Member not recorded'}
                                    </dd>

                                </div>

                                <div className="br-detail-field">

                                    <dt>Pickup Date</dt>

                                    <dd>
                                        {new Date(
                                            `${selectedReservation.pickupDate}T00:00:00+08:00`
                                        ).toLocaleDateString('en-US', {
                                            month: 'long',
                                            day: 'numeric',
                                            year: 'numeric',
                                            timeZone: 'Asia/Manila'
                                        })}
                                    </dd>

                                </div>

                            </dl>

                        )
                    }

                    notice={
                        reviewTarget.decision === 'Confirmed'
                            ? 'Confirm that the borrower has physically received the book. The circulation record and due date will be generated automatically, and the reservation will be marked as collected.'
                            : 'The reservation will be rejected and the reserved book will be released.'
                    }

                    confirmLabel={
                        reviewTarget.decision === 'Confirmed'
                            ? 'Confirm & Issue'
                            : 'Reject Reservation'
                    }

                    onClose={() =>
                        setReviewTarget(null)
                    }

                    onConfirm={
                        handleReservationAction
                    }

                />

            )}

            {/* ========================================
                SUCCESS FEEDBACK
            ======================================== */}

            {feedback && (

                <div
                    className="cc-issue-feedback"
                    role="status"
                >

                    {feedback}

                </div>

            )}

            {/* ========================================
                LOADING ERROR
            ======================================== */}

            {loadError && (

                <div
                    className="cc-issue-error"
                    role="alert"
                >

                    Unable to load reservation records.

                </div>

            )}

            {/* ========================================
                STATISTICS
            ======================================== */}

            <section
                className="ar-statistics"
                aria-label="Reservation statistics"
            >

                {statistics.map((stat) => {

                    const Icon = stat.icon;

                    return (

                        <article
                            className="ar-stat-card"
                            key={stat.label}
                        >

                            <div className="ar-stat-icon">

                                <Icon
                                    size={22}
                                    aria-hidden="true"
                                />

                            </div>

                            <div className="ar-stat-info">

                                <strong>

                                    {loadError
                                        ? '—'
                                        : stat.value}

                                </strong>

                                <span>{stat.label}</span>

                            </div>

                        </article>

                    );

                })}

            </section>

            {/* ========================================
                RESERVATION RECORDS
            ======================================== */}

            <section className="bm-panel">

                <div className="bm-heading">

                    <h2>Reservation Records</h2>

                    <input
                        type="search"
                        className="bm-search"
                        placeholder="Search by book or member"
                        aria-label="Search reservation records"
                        value={searchQuery}
                        onChange={(event) =>
                            onSearchChange(
                                event.target.value
                            )
                        }
                    />

                </div>

                {/* Status filters */}

                <div className="ar-filters">

                    {filters.map((item) => (

                        <button
                            type="button"
                            key={item}
                            className={`bm-sort-button ${
                                filter === item
                                    ? 'is-active'
                                    : ''
                            }`}
                            onClick={() =>
                                setFilter(item)
                            }
                            aria-pressed={
                                filter === item
                            }
                        >

                            {item}

                        </button>

                    ))}

                </div>

                <div className="bm-sort-note">

                    {records.length}
                    {' '}
                    records found

                </div>

                {/* ========================================
                    EMPTY STATE
                ======================================== */}

                {records.length === 0 ? (

                    <div className="bm-empty">

                        <CalendarCheck size={38} />

                        <h3>

                            {loadError
                                ? 'Records unavailable'
                                : 'No matching reservations'}

                        </h3>

                    </div>

                ) : (

                    <div style={{ overflowX: 'auto' }}>

                        <table
                            className="cc-table br-table"
                            style={{ minWidth: '750px' }}
                        >

                            <thead>

                                <tr>

                                    <th scope="col">Book</th>

                                    <th scope="col">Member</th>

                                    <th scope="col">
                                        Pickup Date
                                    </th>

                                    <th scope="col">Status</th>

                                    <th scope="col">Action</th>

                                </tr>

                            </thead>

                            <tbody>

                                {records.map((record) => (

                                    <tr key={record.id}>

                                        {/* Book information */}

                                        <td>

                                            <div className="cc-title">

                                                <span className="bm-book-initial cc-initial">

                                                    {record.title
                                                        .charAt(0)
                                                        .toUpperCase()}

                                                </span>

                                                <div>

                                                    {record.title}

                                                    <small>
                                                        {record.bookId}
                                                    </small>

                                                </div>

                                            </div>

                                        </td>

                                        {/* Member information */}

                                        <td>

                                            <div className="cc-member">

                                                {record.memberName}

                                                <small>
                                                    {record.userId}
                                                </small>

                                            </div>

                                        </td>

                                        {/* Pickup date */}

                                        <td>

                                            {record.pickupDate}

                                        </td>

                                        {/* Reservation status */}

                                        <td>

                                            <span
                                                className={`cc-status br-${record.status.toLowerCase()}`}
                                            >

                                                {record.status}

                                            </span>

                                        </td>

                                        {/* ========================================
                                            RESERVATION ACTIONS
                                        ======================================== */}

                                        <td>

                                            {record.status === 'Pending' ? (

                                                <div className="cc-record-actions">

                                                    <button
                                                        type="button"
                                                        className="lu-primary-button"
                                                        disabled={loadError}
                                                        onClick={() =>
                                                            handleReview(
                                                                record.id,
                                                                'Confirmed'
                                                            )
                                                        }
                                                    >

                                                        Confirm

                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="lu-outline-button"
                                                        disabled={loadError}
                                                        onClick={() =>
                                                            handleReview(
                                                                record.id,
                                                                'Rejected'
                                                            )
                                                        }
                                                    >

                                                        Reject

                                                    </button>

                                                </div>

                                            ) : record.status === 'Confirmed' ? (

                                                <div className="cc-record-actions">

                                                    <button
                                                        type="button"
                                                        className="lu-primary-button"
                                                        disabled={loadError}
                                                        onClick={() =>
                                                            handleReview(
                                                                record.id,
                                                                'Confirmed'
                                                            )
                                                        }
                                                    >

                                                        Issue Book

                                                    </button>

                                                </div>

                                            ) : record.status === 'Collected' ? (

                                                <span className="cc-completed">

                                                    Completed

                                                </span>

                                            ) : (

                                                <span>—</span>

                                            )}

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

            </section>

        </div>

    );
}