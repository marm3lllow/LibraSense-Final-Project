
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

export default function BooksReservationPage({
    user,
    searchQuery,
    onSearchChange,
    onTransactionChange
}: BooksReservationPageProps) {

    const [filter, setFilter] =
        useState<ReservationFilter>('All');

    const [feedback, setFeedback] = useState('');

    const [reviewTarget, setReviewTarget] = useState<{
        id: string;
        decision: 'Confirmed' | 'Rejected';
    } | null>(null);

    let reservations: Reservation[] = [];
    let members: User[] = [];
    let loadError = false;

    try {

        reservations = getAllReservations(user.userId);

        members = getLevelOneAccounts(user.userId);

    } catch {

        loadError = true;

    }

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

    const records = reservations.map((reservation) => {

        const book = getBookById(reservation.bookId);

        const member = members.find(
            (item) => item.idNumber === reservation.userId
        );

        return {
            ...reservation,
            title: book?.title ?? 'Book not recorded',
            memberName: member?.fullName ?? 'Member not recorded'
        };

    }).filter((record) => {

        const term = searchQuery.trim().toLowerCase();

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
                (value) => value.toLowerCase().includes(term)
            )
        );

    }).sort(
        (first, second) =>
            Date.parse(second.createdAt) -
            Date.parse(first.createdAt)
    );

    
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

    return (

        <div className="bm-page cc-page">

            {reviewTarget && (

                <ConfirmActionDialog

                    variant={
                        reviewTarget.decision === 'Confirmed'
                            ? 'confirm'
                            : 'reject'
                    }

                    title={
                        reviewTarget.decision === 'Confirmed'
                            ? 'Confirm this reservation?'
                            : 'Reject this reservation?'
                    }

                    description={
                        reviewTarget.decision === 'Confirmed'
                            ? 'Are you sure you want to confirm this book reservation?'
                            : 'Are you sure you want to reject this book reservation?'
                    }

                    notice={
                        reviewTarget.decision === 'Confirmed'
                            ? 'The borrower can collect the book on the scheduled pickup date.'
                            : 'The reservation will be rejected and the reserved book will be released.'
                    }

                    confirmLabel={
                        reviewTarget.decision === 'Confirmed'
                            ? 'Confirm Reservation'
                            : 'Reject Reservation'
                    }

                    onClose={() =>
                        setReviewTarget(null)
                    }

                    onConfirm={() => {

                        const result = reviewReservation(
                            user.userId,
                            reviewTarget.id,
                            reviewTarget.decision
                        );

                        onTransactionChange();

                        if (result.success) {

                            setFeedback(
                                `Reservation ${reviewTarget.decision.toLowerCase()} successfully.`
                            );

                        }

                        return result;

                    }}

                />

            )}

            {feedback && (
                <div
                    className="cc-issue-feedback"
                    role="status"
                >
                    {feedback}
                </div>
            )}

            {loadError && (
                <div className="cc-issue-error" role="alert">
                    Unable to load reservation records.
                </div>
            )}

            <section className="ar-statistics">

                {statistics.map((stat) => {

                    const Icon = stat.icon;

                    return (
                        <article
                            className="ar-stat-card"
                            key={stat.label}
                        >
                            <div className="ar-stat-icon">
                                <Icon size={22} />
                            </div>

                            <div className="ar-stat-info">
                                <strong>
                                    {loadError ? '—' : stat.value}
                                </strong>
                                <span>{stat.label}</span>
                            </div>
                        </article>
                    );
                })}

            </section>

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
                            onSearchChange(event.target.value)
                        }
                    />

                </div>

                <div className="ar-filters">

                    {filters.map((item) => (

                        <button
                            type="button"
                            key={item}
                            className={`bm-sort-button ${
                                filter === item ? 'is-active' : ''
                            }`}
                            onClick={() => setFilter(item)}
                            aria-pressed={filter === item}
                        >
                            {item}
                        </button>

                    ))}

                </div>

                <div className="bm-sort-note">
                    {records.length} records found
                </div>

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
                                    <th scope="col">Pickup Date</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Action</th>
                                </tr>
                            </thead>

                            <tbody>

                                {records.map((record) => (

                                    <tr key={record.id}>

                                        <td>

                                            <div className="cc-title">

                                                <span className="bm-book-initial cc-initial">
                                                    {record.title.charAt(0)}
                                                </span>

                                                <div>
                                                    {record.title}
                                                    <small>{record.bookId}</small>
                                                </div>

                                            </div>

                                        </td>

                                        <td>
                                            <div className="cc-member">
                                                {record.memberName}
                                                <small>{record.userId}</small>
                                            </div>
                                        </td>

                                        <td>{record.pickupDate}</td>

                                        <td>
                                            <span className={`cc-status br-${record.status.toLowerCase()}`}>
                                                {record.status}
                                            </span>
                                        </td>

                                        <td>

                                            {record.status === 'Pending' ? (

                                                <div className="cc-record-actions">

                                                    <button
                                                        type="button"
                                                        className="lu-primary-button"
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

                                                <small>
                                                    Issue via Books Circulation
                                                </small>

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
