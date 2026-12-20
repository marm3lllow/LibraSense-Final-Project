import { useEffect, useState } from 'react';

import {
    CalendarCheck,
    Clock,
    CheckCircle,
    XCircle
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Reservation } from '../../types/reservation';
import type { Loan } from '../../types/loan';
import { getAllLoans, getLoanStatus, getOverdueDays, getOutstandingFine, hasOpenBookIssue, isCirculatingLoan } from '../../services/loan.service';
import {
    canUseDemoRecords, addReservationDemoRecords, removeReservationDemoRecords
} from '../../services/demo-reservations.service';

import { getBookById } from '../../data/books';

import {
    issueBook, returnBook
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
import '../../styles/librarian-card-actions.css';

/* ========================================
   RESERVATION PAGE TYPES
======================================== */

interface BooksReservationPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    onTransactionChange: () => void;
    initialFilter?: 'All' | 'Active';
}

const filters = [
    'All',
    'Active',
    'Pending',
    'Confirmed',
    'Issued',
    'Returned',
    'Overdue',
    'Declined',
    'Cancelled',
    'Expired',
    'Lost',
    'Damaged',
    'Resolved'
] as const;

type ReservationFilter = (typeof filters)[number];

function findLinkedLoan(reservation: Reservation, loans: Loan[]): Loan | undefined {
    if (reservation.status !== 'Collected') return undefined;
    const matching = loans.filter(loan =>
        loan.userId === reservation.userId && loan.bookId === reservation.bookId
    );
    if (reservation.loanId) return matching.find(loan => loan.id === reservation.loanId);

    // Older records did not save a loan ID. Match only a unique loan issued
    // at the same time as collection; never guess based only on book/member.
    const collectedAt = Date.parse(reservation.updatedAt);
    const candidates = matching.filter(loan => {
        const borrowedAt = Date.parse(loan.borrowedAt);
        return borrowedAt >= Date.parse(reservation.createdAt) &&
            borrowedAt <= collectedAt && collectedAt - borrowedAt <= 60000;
    });
    return candidates.length === 1 ? candidates[0] : undefined;
}

function getDisplayStatus(reservation: Reservation, loan: Loan | undefined, now: Date) {
    if (reservation.status === 'Collected') {
        if (!loan) return 'Issued';
        const loanStatus = getLoanStatus(loan, now);
        return loanStatus === 'Borrowed' ? 'Issued' : loanStatus;
    }
    if (reservation.status === 'Rejected') return 'Declined';
    return reservation.status;
}

interface ReviewTarget {
    id: string;
    decision: 'Confirmed' | 'Rejected' | 'Issued' | 'Returned';
}

/* ========================================
   BOOKS RESERVATION PAGE
======================================== */

export default function BooksReservationPage({
    user,
    searchQuery,
    onSearchChange,
    initialFilter = 'All',
    onTransactionChange
}: BooksReservationPageProps) {

    const [filter, setFilter] =
        useState<ReservationFilter>(initialFilter);

    const [feedback, setFeedback] =
        useState('');
    const [demoError, setDemoError] = useState('');
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 15000);
        return () => window.clearInterval(timer);
    }, []);

    const [reviewTarget, setReviewTarget] =
        useState<ReviewTarget | null>(null);

    /* ========================================
       LOAD RESERVATION RECORDS
    ======================================== */

    let reservations: Reservation[] = [];
    let members: User[] = [];
    let loans: Loan[] = [];
    let loadError = false;

    try {

        reservations = getAllReservations(
            user.userId
        );

        members = getLevelOneAccounts(
            user.userId
        );
        loans = getAllLoans();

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
            icon: Clock,
            filter: 'Pending' as const
        },
        {
            label: 'Confirmed',
            value: reservations.filter(
                (item) => item.status === 'Confirmed'
            ).length,
            icon: CalendarCheck,
            filter: 'Confirmed' as const
        },
        {
            label: 'Issued',
            value: reservations.filter(
                (item) => getDisplayStatus(item, findLinkedLoan(item, loans), now) === 'Issued'
            ).length,
            icon: CheckCircle,
            filter: 'Issued' as const
        },
        {
            label: 'Declined',
            value: reservations.filter(
                (item) => item.status === 'Rejected'
            ).length,
            icon: XCircle,
            filter: 'Declined' as const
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

        const loan = findLinkedLoan(reservation, loans);

        return {
            ...reservation,
            loan,
            displayStatus: getDisplayStatus(reservation, loan, now),
            overdueDays: loan ? getOverdueDays(loan, now) : null,
            fine: loan ? getOutstandingFine(loan, now) : null,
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
                (filter === 'Active' && (record.status === 'Pending' || record.status === 'Confirmed')) ||
                record.displayStatus === filter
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
        decision: 'Confirmed' | 'Rejected' | 'Issued' | 'Returned'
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
       ISSUE A CONFIRMED RESERVED BOOK
    ======================================== */

    function handleIssue(
        reservationId: string
    ): {
        success: boolean;
        message: string;
    } {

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

            if (reservation.status !== 'Confirmed') {

                return {
                    success: false,
                    message:
                        'Only confirmed reservations may be issued.'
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

            /* Issue only when the borrower physically picks up the book. */

            const result = issueBook(
                user.userId,
                {
                    borrowerId: reservation.userId,
                    bookId: reservation.bookId,
                    reservationId: reservation.id
                }
            );

            if (!result.success) {

                return {
                    success: false,
                    message: result.message ??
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
                message: 'Unable to complete the reservation issuance. Please check the current records.'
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

        /* Issuance is a separate action from confirming a reservation. */

        if (reviewTarget.decision === 'Issued') {
            return handleIssue(reviewTarget.id);
        }

        if (reviewTarget.decision === 'Returned') {
            try {
                const reservation = getAllReservations(user.userId).find(item => item.id === reviewTarget.id);
                const loan = reservation && findLinkedLoan(reservation, getAllLoans());
                if (!loan || !isCirculatingLoan(loan) || hasOpenBookIssue(loan)) {
                    return { success: false, message: 'An active linked loan could not be found.' };
                }
                const result = returnBook(user.userId, loan.id);
                if (result.success) {
                    setFeedback(result.message);
                    setReviewTarget(null);
                }
                return result;
            } catch {
                return { success: false, message: 'Unable to return the book.' };
            } finally {
                onTransactionChange();
            }
        }

        /* Confirm or decline the pending reservation. */

        try {

            const result = reviewReservation(
                user.userId,
                reviewTarget.id,
                reviewTarget.decision
            );

            if (result.success) {

                setFeedback(
                    reviewTarget.decision === 'Confirmed'
                        ? 'Reservation confirmed. Awaiting book pickup.'
                        : 'Reservation declined successfully.'
                );

                setReviewTarget(null);

            }

            return result;

        } catch {

            return {
                success: false,
                message: 'Unable to review the reservation.'
            };

        } finally {

            onTransactionChange();

        }

    }

    function handleDemoRecords(remove: boolean) {
        if (remove && !window.confirm('Remove only the fictional demo accounts, reservations and loans from this browser?')) return;
        const result = remove
            ? removeReservationDemoRecords(user.userId)
            : addReservationDemoRecords(user.userId);
        setDemoError(result.success ? '' : result.message);
        if (result.success) {
            setFilter('All');
            setNow(new Date());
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
                        reviewTarget.decision === 'Rejected'
                            ? 'reject'
                            : 'confirm'
                    }

                    title={
                        reviewTarget.decision === 'Returned'
                            ? 'Confirm Book Return'
                            : reviewTarget.decision === 'Issued'
                            ? 'Confirm Book Issuance'
                            : reviewTarget.decision === 'Confirmed'
                                ? 'Confirm this reservation?'
                                : 'Decline this reservation?'
                    }

                    description={
                        reviewTarget.decision === 'Returned'
                            ? 'Confirm that the borrower has physically returned the book.'
                            : reviewTarget.decision === 'Issued'
                            ? 'Review the reservation information before issuing the book.'
                            : reviewTarget.decision === 'Confirmed'
                                ? 'Review the request before confirming the reservation.'
                                : 'Review the request before declining the reservation.'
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
                        reviewTarget.decision === 'Returned'
                            ? 'Record the book return. Any outstanding overdue fee remains in Penalties.'
                            : reviewTarget.decision === 'Issued'
                            ? 'Confirm that the borrower has physically received the book. The circulation record and due date will be generated automatically.'
                            : reviewTarget.decision === 'Confirmed'
                                ? 'The student will see a confirmation notification. Issue the book only when the student collects it.'
                                : 'The reservation will be declined and the reserved book will be released.'
                    }

                    confirmLabel={
                        reviewTarget.decision === 'Returned'
                            ? 'Return Book'
                            : reviewTarget.decision === 'Issued'
                            ? 'Issue Book'
                            : reviewTarget.decision === 'Confirmed'
                                ? 'Confirm Reservation'
                                : 'Decline Reservation'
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

            {demoError && <div className="cc-issue-error" role="alert">{demoError}</div>}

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

                        <button type="button"
                            className="ar-stat-card staff-stat-action"
                            key={stat.label} aria-pressed={filter === stat.filter} onClick={() => { onSearchChange(''); setFilter(stat.filter); }}
                        >

                            <span className="ar-stat-icon">

                                <Icon
                                    size={22}
                                    aria-hidden="true"
                                />

                            </span>

                            <span className="ar-stat-info">

                                <strong>

                                    {loadError
                                        ? '—'
                                        : stat.value}

                                </strong>

                                <span>{stat.label}</span>

                            </span>

                        </button>

                    );

                })}

            </section>

            {/* ========================================
                RESERVATION RECORDS
            ======================================== */}

            <section className="bm-panel">

                <div className="bm-heading">

                    <h2>Reservation Records</h2>
                    {canUseDemoRecords() && (
                        <div className="cc-record-actions" style={{ flexWrap: 'wrap' }}>
                            <button type="button" className="lu-outline-button" disabled={loadError}
                                onClick={() => handleDemoRecords(false)}>Add demo records</button>
                            <button type="button" className="lu-outline-button" disabled={loadError}
                                onClick={() => handleDemoRecords(true)}>Remove demo records</button>
                        </div>
                    )}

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
                            style={{ minWidth: '1000px' }}
                        >

                            <thead>

                                <tr>

                                    <th scope="col">Book</th>

                                    <th scope="col">Member</th>

                                    <th scope="col">
                                        Pickup Date
                                    </th>

                                    <th scope="col">Status</th>
                                    <th scope="col">Days Overdue</th>
                                    <th scope="col">Outstanding Fee</th>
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
                                                style={record.displayStatus === 'Overdue'
                                                    ? { background: '#fee2e2', color: '#b91c1c' }
                                                    : undefined}
                                            >

                                                {record.displayStatus}

                                            </span>

                                        </td>

                                        <td>{record.overdueDays ?? '—'}</td>
                                        <td>{record.fine === null ? '—' : `₱${record.fine.toFixed(2)}`}</td>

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

                                                        Decline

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
                                                                'Issued'
                                                            )
                                                        }
                                                    >

                                                        Issue Book

                                                    </button>

                                                </div>

                                            ) : record.loan && isCirculatingLoan(record.loan) && !hasOpenBookIssue(record.loan) ? (

                                                <button type="button" className="lu-outline-button"
                                                    disabled={loadError}
                                                    onClick={() => handleReview(record.id, 'Returned')}>
                                                    Return Book
                                                </button>

                                            ) : record.displayStatus === 'Returned' ? (

                                                <span className="cc-completed">Completed</span>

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
