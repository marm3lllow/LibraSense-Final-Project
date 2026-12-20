
import { useEffect, useState } from 'react';

import {
    BookOpen,
    Clock,
    CalendarCheck,
    CheckCircle,
    Plus,
    Search,
    AlertCircle
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Loan } from '../../types/loan';
import BookIssueDialog from '../../components/BookIssueDialog';

import { getBookById } from '../../data/books';
import { returnBook } from '../../services/circulation.service';

import {
    getAllLoans, getBookIssue, getIssueLabel, isCirculatingLoan, hasOpenBookIssue
} from '../../services/loan.service';

import {
    getLevelOneAccounts
} from '../../services/auth.service';

import IssueBookDialog from './IssueBookDialog';
import ConfirmActionDialog from './ConfirmActionDialog';

import '../../styles/library-user.css';
import '../../styles/books-management.css';
import '../../styles/archiving.css';
import '../../styles/books-circulation.css';
import '../../styles/librarian-card-actions.css';

/* ========================================
   CIRCULATION TYPES
======================================== */

type CirculationStatus =
    | 'Issued'
    | 'Due'
    | 'Overdue'
    | 'Returned'
    | 'Lost'
    | 'Damaged'
    | 'Resolved'
    | 'Pending Verification';

const circulationFilters = [
    'All',
    'Issued',
    'Returned',
    'Returned Today',
    'Due and Overdue',
    'Book Issues'
] as const;

type CirculationFilter =
    (typeof circulationFilters)[number];


interface BooksCirculationPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    reservedBookIds: string[];
    reservationLoadError?: boolean;
    onTransactionChange: () => void;
    onOpenReservations: () => void;
}

/* ========================================
   DATE AND STATUS HELPERS
======================================== */

const FIVE_HOURS = 5 * 60 * 60 * 1000;

function getCirculationStatus(
    loan: Loan,
    now: number
): CirculationStatus {

    const issue = getBookIssue(loan);
    if (issue?.status === 'Resolved') return 'Resolved';
    if (issue?.status === 'Confirmed') return issue.kind;
    if (issue?.status === 'Pending') return 'Pending Verification';
    if (loan.returnedAt) {
        return 'Returned';
    }

    const dueTime = Date.parse(loan.dueAt);

    if (now > dueTime) {
        return 'Overdue';
    }

    if (dueTime - now <= FIVE_HOURS) {
        return 'Due';
    }

    return 'Issued';
}

function formatDate(
    value: string | null
): string {

    if (!value) return '—';

    return new Date(value).toLocaleString(
        'en-GB',
        {
            day: '2-digit',
            month: 'short',
            year: 'numeric',

            hour: 'numeric',
            minute: '2-digit',
            hour12: true,

            timeZone: 'Asia/Manila'
        }
    );
}

function getDateKey(value: string | number) {

    return new Date(value).toLocaleDateString(
        'en-CA',
        {
            timeZone: 'Asia/Manila'
        }
    );
}

/* ========================================
   BOOKS CIRCULATION PAGE
======================================== */

export default function BooksCirculationPage({

    user,
    searchQuery,
    onSearchChange,
    reservedBookIds,
    reservationLoadError = false,
    onTransactionChange,
    onOpenReservations

}: BooksCirculationPageProps) {

    const [filter, setFilter] =
        useState<CirculationFilter>('All');

    const [now, setNow] =
        useState(() => Date.now());

    const [selectedIds, setSelectedIds] =
        useState<string[]>([]);

    const [issueOpen, setIssueOpen] =
        useState(false);

    const [issueFeedback, setIssueFeedback] =
        useState('');

    const [issueTarget, setIssueTarget] = useState<Loan | null>(null);
    const [returnTarget, setReturnTarget] =
        useState<Loan | null>(null);

    /* ========================================
       AUTOMATIC STATUS REFRESH
    ======================================== */

    useEffect(() => {

        function refreshClock() {
            setNow(Date.now());
        }

        const timer = window.setInterval(
            refreshClock,
            60000
        );

        window.addEventListener(
            'storage',
            refreshClock
        );

        return () => {

            window.clearInterval(timer);

            window.removeEventListener(
                'storage',
                refreshClock
            );
        };

    }, []);

    /* ========================================
       LOAD EXISTING RECORDS
    ======================================== */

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

    /* ========================================
       CIRCULATION STATISTICS
    ======================================== */

    const today = getDateKey(now);

    const activeLoans = loans.filter(
        isCirculatingLoan
    );

    const dueLoans = activeLoans.filter(
        (loan) => {

            const status =
                getCirculationStatus(loan, now);

            return (
                status === 'Due' ||
                status === 'Overdue'
            );
        }
    );

    const returnedToday = loans.filter(
        (loan) =>
            loan.returnedAt !== null &&
            getDateKey(loan.returnedAt) === today
    );

    function applyCardFilter(next: CirculationFilter) {
        onSearchChange('');
        setSelectedIds([]);
        setFilter(next);
    }

    const statistics = [
        {
            label: 'Issued Books',
            value: loadError
                ? '—'
                : activeLoans.length,
            icon: BookOpen,
            action: () => applyCardFilter('Issued'),
            selected: filter === 'Issued'
        },
        {
            label: 'Due and Overdue Books',
            value: loadError
                ? '—'
                : dueLoans.length,
            icon: Clock,
            action: () => applyCardFilter('Due and Overdue'),
            selected: filter === 'Due and Overdue'
        },
        {
            label: 'Reserved Books',
            value: reservationLoadError
                ? '—'
                : new Set(reservedBookIds).size,
            icon: CalendarCheck,
            action: onOpenReservations,
            selected: undefined
        },
        {
            label: 'Returned Today',
            value: loadError
                ? '—'
                : returnedToday.length,
            icon: CheckCircle,
            action: () => applyCardFilter('Returned Today'),
            selected: filter === 'Returned Today'
        }
    ];

    /* ========================================
       PREPARE CIRCULATION RECORDS
    ======================================== */

    const records = loans.map((loan) => {

        const book = getBookById(
            loan.bookId
        );

        const member = members.find(
            (item) =>
                item.idNumber === loan.userId
        );

        return {
            loan,
            title: book?.title ??
                'Book not recorded',
            memberName: member?.fullName ??
                'Member not recorded',
            status: getCirculationStatus(
                loan,
                now
            )
        };
    });

    /* ========================================
       SEARCH AND FILTERING
    ======================================== */

    const term =
        searchQuery.trim().toLowerCase();

    const filteredRecords = records

        .filter((record) => {

            const matchesSearch = [

                record.title,
                record.memberName,
                record.loan.bookId,
                record.loan.userId,
                record.loan.id

            ].some((value) =>

                value.toLowerCase()
                    .includes(term)

            );

            const matchesFilter =

                filter === 'All' ||

                (filter === 'Issued' && isCirculatingLoan(record.loan)) ||
                (filter === 'Returned Today' && record.loan.returnedAt !== null &&
                    getDateKey(record.loan.returnedAt) === today) ||
                (filter === 'Book Issues' && Boolean(getBookIssue(record.loan))) ||
                (filter === 'Due and Overdue' &&
                    (record.status === 'Due' || record.status === 'Overdue')) ||
                record.status === filter;

            return (
                matchesSearch &&
                matchesFilter
            );
        })

        .sort((first, second) =>

            Date.parse(second.loan.borrowedAt) -
            Date.parse(first.loan.borrowedAt)

        );

    /* ========================================
       ROW SELECTION
    ======================================== */

    const allSelected =
        filteredRecords.length > 0 &&
        filteredRecords.every(
            (record) =>
                selectedIds.includes(record.loan.id)
        );

    function toggleSelection(loanId: string) {

        setSelectedIds((current) =>

            current.includes(loanId)

                ? current.filter(
                    (id) => id !== loanId
                )

                : [...current, loanId]

        );
    }

    function toggleAll() {

        const visibleIds =
            filteredRecords.map(
                (record) => record.loan.id
            );

        setSelectedIds((current) =>

            allSelected

                ? current.filter(
                    (id) => !visibleIds.includes(id)
                )

                : [...new Set([
                    ...current,
                    ...visibleIds
                ])]

        );
    }

    /* ========================================
       CIRCULATION ACTIONS
    ======================================== */ 
    
    function renderActions(
        loan: Loan,
        status: CirculationStatus
    ) {

        if (getBookIssue(loan) && (hasOpenBookIssue(loan) || status === 'Resolved')) {
            return <button type="button" className="bi-secondary" disabled={loadError} onClick={() => setIssueTarget(loan)}>
                {status === 'Resolved' ? 'View Issue' : 'Review Issue'}
            </button>;
        }
        if (status === 'Returned') {

            return (
                <span className="cc-completed">
                    Completed
                </span>
            );
        }

        return (

            <div className="cc-record-actions">

                <button
                    type="button"
                    className="lu-primary-button"
                    disabled={loadError}
                    onClick={() => {

                        setIssueFeedback('');

                        setReturnTarget(loan);

                    }}
                >
                    Mark Returned
                </button>
                <button type="button" className="bi-secondary" disabled={loadError} onClick={() => setIssueTarget(loan)}>Report Issue</button>

            </div>
        );
    }

    return (

        <div className="bm-page cc-page">

            {issueTarget && <BookIssueDialog user={user} loan={issueTarget} onClose={() => setIssueTarget(null)}
                onChanged={() => { setNow(Date.now()); onTransactionChange(); }} />}
            {returnTarget && (

                <ConfirmActionDialog

                    variant="return"

                    title="Mark book as returned?"

                    description={`Are you sure that "${getBookById(returnTarget.bookId)?.title ?? 'this book'}" has been returned to the library?`}

                    notice="The return date will be recorded and book availability will be updated. Any outstanding fine will remain payable."

                    confirmLabel="Mark Returned"

                    onClose={() =>
                        setReturnTarget(null)
                    }

                    onConfirm={() => {

                        const result = returnBook(
                            user.userId,
                            returnTarget.id
                        );

                        onTransactionChange();

                        if (result.success) {

                            setIssueFeedback(result.message);

                        }

                        return result;

                    }}

                />

            )}
            
            {/* ========================================
                ISSUE BOOK DIALOG
            ======================================== */}

            {issueOpen && (

                <IssueBookDialog

                    actorId={user.userId}

                    onClose={() =>
                        setIssueOpen(false)
                    }

                    onRefresh={onTransactionChange}

                    onIssued={(message) => {

                        setIssueFeedback(message);

                        setIssueOpen(false);

                    }}

                />

            )}

            {issueFeedback && (

                <div

                    className="cc-issue-feedback"

                    role="status"

                >

                    {issueFeedback}

                </div>

            )}

            {/* ========================================
                STATISTICS
            ======================================== */}

            <section
                className="ar-statistics cc-statistics"
                aria-label="Circulation statistics"
            >

                {statistics.map((stat) => {

                    const Icon = stat.icon;

                    return (

                        <button type="button"
                            className="ar-stat-card staff-stat-action"
                            key={stat.label} onClick={stat.action} aria-pressed={stat.selected}
                        >

                            <span className="ar-stat-icon">

                                <Icon
                                    size={22}
                                    aria-hidden="true"
                                />

                            </span>

                            <span className="ar-stat-info">

                                <strong>
                                    {stat.value}
                                </strong>

                                <span>
                                    {stat.label}
                                </span>

                            </span>

                        </button>

                    );
                })}

            </section>

            {loadError && (

                <div
                    className="bm-edit-error"
                    role="alert"
                >

                    <AlertCircle size={18} />

                    <span>
                        Unable to load circulation
                        records.
                    </span>

                </div>

            )}

            {/* ========================================
                CIRCULATION RECORDS
            ======================================== */}

            <section className="bm-panel">

            <div className="bm-heading">

                <h2>Circulation Records</h2>

                <input
                    type="search"
                    className="bm-search"
                    placeholder="Search by title or member"
                    aria-label="Search circulation records"
                    value={searchQuery}
                    onChange={(event) =>
                        onSearchChange(event.target.value)
                    }
                />

            </div>

            {/* Status filters and walk-in issuance */}

            <div className="cc-filter-toolbar">

                <div className="ar-filters">

                    {circulationFilters.map((item) => (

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

                <button
                    type="button"
                    className="lu-primary-button cc-issue-button"
                    disabled={loadError || reservationLoadError}
                    onClick={() => {
                        setIssueFeedback('');
                        setIssueOpen(true);
                    }}
                >
                    <Plus size={17} />

                    Issue Book

                </button>

            </div>

                <div className="bm-sort-note">

                    <span>
                        {filteredRecords.length}
                        {' '}
                        records found
                    </span>

                    {selectedIds.length > 0 && (

                        <button
                            type="button"
                            className="bm-clear-selection"
                            onClick={() =>
                                setSelectedIds([])
                            }
                        >

                            {selectedIds.length}
                            {' '}
                            selected · Clear

                        </button>

                    )}

                </div>

                {/* ========================================
                    EMPTY STATE
                ======================================== */}

                {filteredRecords.length === 0 ? (

                    <div className="bm-empty">

                        {term
                            ? <Search size={38} />
                            : <BookOpen size={38} />}

                        <h3>
                            {loadError

                                ? 'Records unavailable'

                                : term || filter !== 'All'

                                    ? 'No matching records'

                                    : 'No circulation records'}
                        </h3>

                        <p>
                            {loadError

                                ? 'Refresh the page and try again.'

                                : term || filter !== 'All'

                                    ? 'Try another search or filter.'

                                    : 'Issued and returned books will appear here.'}
                        </p>

                    </div>

                ) : (

                    <>

                        {/* ========================================
                            DESKTOP TABLE
                        ======================================== */}

                        <div className="cc-table-wrapper">

                            <table className="cc-table">

                                <thead>

                                    <tr>

                                        <th scope="col">

                                            <input
                                                type="checkbox"
                                                checked={allSelected}
                                                onChange={toggleAll}
                                                aria-label="Select all visible records"
                                            />

                                        </th>

                                        <th scope="col">Title</th>
                                        <th scope="col">Member</th>
                                        <th scope="col">Issue Date</th>
                                        <th scope="col">Due Date</th>
                                        <th scope="col">Return Date</th>
                                        <th scope="col">Status</th>
                                        <th scope="col">Action</th>

                                    </tr>

                                </thead>

                                <tbody>

                                    {filteredRecords.map(
                                        (record) => (

                                            <tr
                                                key={record.loan.id}
                                                className={
                                                    selectedIds.includes(record.loan.id)
                                                        ? 'is-selected'
                                                        : ''
                                                }
                                            >

                                                <td>

                                                    <input
                                                        type="checkbox"
                                                        checked={
                                                            selectedIds.includes(record.loan.id)
                                                        }
                                                        onChange={() =>
                                                            toggleSelection(record.loan.id)
                                                        }
                                                        aria-label={`Select ${record.title}`}
                                                    />

                                                </td>

                                                <td>

                                                    <div className="cc-title">

                                                        <span className="bm-book-initial cc-initial">

                                                            {record.title.charAt(0).toUpperCase()}

                                                        </span>

                                                        <div>

                                                            {record.title}

                                                            <small>
                                                                {record.loan.bookId}
                                                            </small>

                                                        </div>

                                                    </div>

                                                </td>

                                                <td>

                                                    <div className="cc-member">

                                                        {record.memberName}

                                                        <small>
                                                            {record.loan.userId}
                                                        </small>

                                                    </div>

                                                </td>

                                                <td>
                                                    {formatDate(record.loan.borrowedAt)}
                                                </td>

                                                <td>
                                                    {formatDate(record.loan.dueAt)}
                                                </td>

                                                <td>
                                                    {formatDate(record.loan.returnedAt)}
                                                </td>

                                                <td>

                                                    <span
                                                        className={`cc-status ${record.status.toLowerCase()}`}
                                                    >
                                                        {getIssueLabel(record.loan) ?? record.status}
                                                    </span>

                                                </td>

                                                <td>

                                                    {renderActions(record.loan, record.status)}

                                                </td>

                                            </tr>

                                        )
                                    )}

                                </tbody>

                            </table>

                        </div>

                        {/* ========================================
                            MOBILE LIST
                        ======================================== */}

                        <div className="cc-mobile-list">

                            {filteredRecords.map(
                                (record) => (

                                    <article
                                        key={record.loan.id}
                                        className="cc-mobile-record"
                                    >

                                        <input
                                            type="checkbox"
                                            checked={
                                                selectedIds.includes(record.loan.id)
                                            }
                                            onChange={() =>
                                                toggleSelection(record.loan.id)
                                            }
                                            aria-label={`Select ${record.title}`}
                                        />

                                        <span className="bm-book-initial cc-initial">

                                            {record.title.charAt(0).toUpperCase()}

                                        </span>

                                        <div className="cc-mobile-info">

                                            <h3>
                                                {record.title}
                                            </h3>

                                            <p>
                                                {record.loan.bookId}
                                            </p>

                                            <p>
                                                {record.memberName}
                                                {' · '}
                                                {record.loan.userId}
                                            </p>

                                            <span
                                                className={`cc-status ${record.status.toLowerCase()}`}
                                            >
                                                {getIssueLabel(record.loan) ?? record.status}
                                            </span>

                                            <dl className="cc-dates">

                                                <div>
                                                    <dt>Issued</dt>
                                                    <dd>
                                                        {formatDate(record.loan.borrowedAt)}
                                                    </dd>
                                                </div>

                                                <div>
                                                    <dt>Due</dt>
                                                    <dd>
                                                        {formatDate(record.loan.dueAt)}
                                                    </dd>
                                                </div>

                                                <div>
                                                    <dt>Returned</dt>
                                                    <dd>
                                                        {formatDate(record.loan.returnedAt)}
                                                    </dd>
                                                </div>

                                            </dl>

                                            {renderActions(record.loan, record.status)}

                                        </div>

                                    </article>

                                )
                            )}

                        </div>

                    </>

                )}

            </section>

        </div>

    );
}
