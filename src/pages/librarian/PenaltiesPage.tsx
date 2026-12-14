
import { useState } from 'react';

import {
    Wallet,
    Clock,
    CheckCircle,
    AlertCircle
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Loan } from '../../types/loan';

import { getBookById } from '../../data/books';

import {
    getLevelOneAccounts
} from '../../services/auth.service';

import {
    getAllLoans,
    getLoanFine,
    getOutstandingFine,
    recordFinePayment
} from '../../services/loan.service';

import '../../styles/books-management.css';
import '../../styles/archiving.css';
import '../../styles/books-circulation.css';

interface PenaltiesPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    onTransactionChange: () => void;
}

const filters = [
    'All',
    'Unpaid',
    'Paid'
] as const;

type FineFilter = (typeof filters)[number];

function formatMoney(amount: number): string {
    return `₱${amount.toFixed(2)}`;
}

export default function PenaltiesPage({
    user,
    searchQuery,
    onSearchChange,
    onTransactionChange
}: PenaltiesPageProps) {

    const [filter, setFilter] =
        useState<FineFilter>('All');

    const [feedback, setFeedback] =
        useState('');

    let loans: Loan[] = [];
    let members: User[] = [];
    let loadError = false;

    try {

        loans = getAllLoans();

        members = getLevelOneAccounts(
            user.userId
        );

    } catch {

        loadError = true;

    }

    const now = new Date();

    const records = loans.map((loan) => {

        const book = getBookById(loan.bookId);

        const member = members.find(
            (item) => item.idNumber === loan.userId
        );

        return {
            loan,

            title: book?.title ??
                'Book not recorded',

            memberName: member?.fullName ??
                'Member not recorded',

            totalFine: getLoanFine(loan, now),

            outstanding: getOutstandingFine(
                loan,
                now
            )
        };

    }).filter(
        (record) =>
            record.totalFine > 0 ||
            record.loan.paidFine > 0
    );

    const totalOutstanding = records.reduce(
        (total, record) =>
            total + record.outstanding,
        0
    );

    const totalPaid = records.reduce(
        (total, record) =>
            total + record.loan.paidFine,
        0
    );

    const unpaidRecords = records.filter(
        (record) => record.outstanding > 0
    ).length;

    const statistics = [
        {
            label: 'Outstanding Fines',
            value: formatMoney(totalOutstanding),
            icon: Wallet
        },
        {
            label: 'Unpaid Records',
            value: unpaidRecords,
            icon: Clock
        },
        {
            label: 'Recorded Payments',
            value: formatMoney(totalPaid),
            icon: CheckCircle
        }
    ];

    const term =
        searchQuery.trim().toLowerCase();

    const filteredRecords = records.filter(
        (record) => {

            const matchesSearch = [
                record.title,
                record.memberName,
                record.loan.userId,
                record.loan.bookId
            ].some(
                (value) =>
                    value.toLowerCase().includes(term)
            );

            const matchesFilter =
                filter === 'All' ||
                (
                    filter === 'Unpaid'
                        ? record.outstanding > 0
                        : record.outstanding === 0
                );

            return matchesSearch && matchesFilter;
        }
    );

    function handlePayment(
        loanId: string,
        amount: number
    ) {

        if (!window.confirm(
            `Confirm that payment of ${formatMoney(amount)} has already been received and verified?`
        )) {
            return;
        }

        setFeedback('');

        const result = recordFinePayment(
            user.userId,
            loanId
        );

        onTransactionChange();

        if (!result.success) {
            window.alert(result.message);
            return;
        }

        setFeedback(result.message);
    }

    return (

        <div className="bm-page cc-page">

            {feedback && (
                <div
                    className="cc-issue-feedback"
                    role="status"
                >
                    {feedback}
                </div>
            )}

            {loadError && (
                <div
                    className="cc-issue-error"
                    role="alert"
                >
                    <AlertCircle size={18} />
                    Unable to load penalty records.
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
                                    {loadError
                                        ? '—'
                                        : stat.value}
                                </strong>

                                <span>
                                    {stat.label}
                                </span>
                            </div>
                        </article>
                    );
                })}

            </section>

            <section className="bm-panel">

                <div className="bm-heading">

                    <h2>Penalty Records</h2>

                    <input
                        type="search"
                        className="bm-search"
                        placeholder="Search by book or member"
                        aria-label="Search penalties"
                        value={searchQuery}
                        onChange={(event) =>
                            onSearchChange(
                                event.target.value
                            )
                        }
                    />

                </div>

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
                            aria-pressed={filter === item}
                            onClick={() => setFilter(item)}
                        >
                            {item}
                        </button>

                    ))}

                </div>

                <div className="bm-sort-note">
                    {filteredRecords.length} records found
                </div>

                {filteredRecords.length === 0 ? (

                    <div className="bm-empty">

                        <Wallet size={38} />

                        <h3>
                            {loadError
                                ? 'Records unavailable'
                                : 'No penalty records'}
                        </h3>

                        <p>
                            Overdue borrowing fines
                            will appear here.
                        </p>

                    </div>

                ) : (

                    <div style={{ overflowX: 'auto' }}>

                        <table className="cc-table br-table">

                            <thead>
                                <tr>
                                    <th>Member</th>
                                    <th>Book</th>
                                    <th>Total Fine</th>
                                    <th>Paid Amount</th>
                                    <th>Balance</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>

                                {filteredRecords.map(
                                    (record) => (

                                        <tr key={record.loan.id}>

                                            <td>
                                                <div className="cc-member">
                                                    {record.memberName}
                                                    <small>
                                                        {record.loan.userId}
                                                    </small>
                                                </div>
                                            </td>

                                            <td>
                                                {record.title}
                                            </td>

                                            <td>
                                                {formatMoney(record.totalFine)}
                                            </td>

                                            <td>
                                                {formatMoney(record.loan.paidFine)}
                                            </td>

                                            <td>
                                                {formatMoney(record.outstanding)}
                                            </td>

                                            <td>
                                                <span
                                                    className={`cc-status ${
                                                        record.outstanding > 0
                                                            ? 'overdue'
                                                            : 'returned'
                                                    }`}
                                                >
                                                    {record.outstanding > 0
                                                        ? 'Unpaid'
                                                        : 'Paid'}
                                                </span>
                                            </td>

                                            <td>

                                                {record.outstanding > 0 ? (

                                                    <div className="cc-record-actions">

                                                        <button
                                                            type="button"
                                                            className="lu-primary-button"
                                                            onClick={() =>
                                                                handlePayment(
                                                                    record.loan.id,
                                                                    record.outstanding
                                                                )
                                                            }
                                                        >
                                                            Record Payment
                                                        </button>

                                                    </div>

                                                ) : (

                                                    <span className="cc-completed">
                                                        Completed
                                                    </span>

                                                )}

                                            </td>

                                        </tr>
                                    )
                                )}

                            </tbody>

                        </table>

                    </div>

                )}

            </section>

        </div>
    );
}
