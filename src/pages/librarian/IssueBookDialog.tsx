
import {
    useEffect,
    useRef,
    useState
} from 'react';

import type { FormEvent } from 'react';

import {
    BookOpen,
    X,
    Info,
    AlertCircle
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Loan } from '../../types/loan';
import type { Reservation } from '../../types/reservation';

import {
    bookCatalog,
    isBookArchived, getUsableCopyCount
} from '../../data/books';

import {
    getLevelOneAccounts
} from '../../services/auth.service';

import {
    getAllLoans,
    isActiveLoan, isCirculatingLoan
} from '../../services/loan.service';

import {
    getAllReservations,
    isActiveReservation,
    getTodayDate
} from '../../services/reservation.service';

import {
    calculateDueDate,
    issueBook
} from '../../services/circulation.service';

import '../../styles/books-circulation.css';

/* ========================================
   ISSUE BOOK DIALOG PROPS
======================================== */

interface IssueBookDialogProps {

    actorId: number;

    onClose: () => void;

    onIssued: (message: string) => void;

    onRefresh: () => void;
}

/* ========================================
   ISSUE BOOK DATA
======================================== */

interface IssueData {

    members: User[];

    loans: Loan[];

    reservations: Reservation[];

    error: string;
}

function loadIssueData(
    actorId: number
): IssueData {

    try {

        return {

            members: getLevelOneAccounts(actorId)
                .filter(
                    (member) =>
                        member.status === 'active'
                )
                .sort(
                    (first, second) =>
                        first.fullName.localeCompare(
                            second.fullName
                        )
                ),

            loans: getAllLoans()
                .filter(isActiveLoan),

            reservations: getAllReservations(actorId)
                .filter(isActiveReservation),

            error: ''

        };

    } catch {

        return {

            members: [],
            loans: [],
            reservations: [],

            error:
                'Unable to load borrowing records. Please reopen the dialog.'

        };
    }
}

/* ========================================
   DATE AND TIME FORMAT
======================================== */

function formatDateTime(
    value: string | Date
): string {

    return new Date(
        value instanceof Date
            ? value.getTime()
            : value
    ).toLocaleString('en-GB', {

        day: '2-digit',
        month: 'short',
        year: 'numeric',

        hour: 'numeric',
        minute: '2-digit',
        hour12: true,

        timeZone: 'Asia/Manila'

    });
}

/* ========================================
   ISSUE BOOK DIALOG
======================================== */

export default function IssueBookDialog({

    actorId,
    onClose,
    onIssued,
    onRefresh

}: IssueBookDialogProps) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const [borrowerId, setBorrowerId] =
        useState('');

    const [bookId, setBookId] =
        useState('');

    const [error, setError] =
        useState('');

    const [data] = useState(
        () => loadIssueData(actorId)
    );

    /* ========================================
       OPEN DIALOG
    ======================================== */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {

            dialog.showModal();

        }

    }, []);

    /* ========================================
       BORROWER INFORMATION
    ======================================== */

    const borrower = data.members.find(
        (member) =>
            member.idNumber === borrowerId
    );

    const today = getTodayDate();

    const now = new Date();

    const dueDate = calculateDueDate(now);

    /* ========================================
       ELIGIBLE PHYSICAL BOOKS
    ======================================== */

    const availableBooks = bookCatalog

        .filter((book) => {

            if (!borrower) {
                return false;
            }

            if (
                book.format !== 'Physical Book' ||
                book.status !== 'Available' ||
                getUsableCopyCount(book) === 0 ||
                isBookArchived(book.id)
            ) {
                return false;
            }

            /* Exclude borrowed books */

            if (
                data.loans.some(
                    (loan) =>
                        loan.bookId === book.id && isCirculatingLoan(loan)
                )
            ) {
                return false;
            }

            /* Find active reservations */

            const reservations =
                data.reservations.filter(
                    (reservation) =>
                        reservation.bookId === book.id
                );

            if (reservations.length > 1) {
                return false;
            }

            const reservation =
                reservations[0];

            /* Only allow the rightful borrower
               to collect a confirmed reservation. */

            if (
                reservation &&
                (
                    reservation.userId !== borrowerId ||
                    reservation.status !== 'Confirmed' ||
                    reservation.pickupDate > today
                )
            ) {
                return false;
            }

            /* Student borrowing limit */

            if (borrower.role === 'student') {

                const activeLoanCount =
                    data.loans.filter(
                        (loan) =>
                            loan.userId === borrowerId
                    ).length;

                const otherReservations =
                    data.reservations.filter(
                        (item) =>
                            item.userId === borrowerId &&
                            item.id !== reservation?.id
                    ).length;

                if (
                    activeLoanCount +
                    otherReservations >= 1
                ) {
                    return false;
                }
            }

            return true;

        })

        .sort(
            (first, second) =>
                first.title.localeCompare(
                    second.title
                )
        );

    const selectedReservation =
        data.reservations.find(
            (reservation) =>
                reservation.bookId === bookId &&
                reservation.userId === borrowerId &&
                reservation.status === 'Confirmed'
        );

    /* ========================================
       CLOSE DIALOG
    ======================================== */

    function closeDialog() {

        dialogRef.current?.close();

    }

    /* ========================================
       SUBMIT BORROWING TRANSACTION
    ======================================== */

    function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {

        event.preventDefault();

        setError('');

        if (data.error) {

            setError(data.error);

            return;
        }

        if (!borrowerId || !bookId) {

            setError(
                'Please select a borrower and a book.'
            );

            return;
        }

        const result = issueBook(

            actorId,

            {
                borrowerId,
                bookId
            }

        );

        /* Refresh shared transaction states */

        onRefresh();

        if (!result.success) {

            setError(result.message);

            return;
        }

        onIssued(result.message);

    }

    return (

        <dialog

            ref={dialogRef}

            className="cc-issue-dialog"

            aria-labelledby="cc-issue-title"

            onClose={onClose}

        >

            <form
                className="cc-issue-form"
                onSubmit={handleSubmit}
            >

                {/* ========================================
                    DIALOG HEADER
                ======================================== */}

                <div className="cc-issue-header">

                    <div className="cc-issue-icon">

                        <BookOpen size={23} />

                    </div>

                    <button

                        type="button"

                        className="cc-issue-close"

                        onClick={closeDialog}

                        aria-label="Close issue book dialog"

                    >

                        <X size={19} />

                    </button>

                </div>

                <div className="cc-issue-intro">

                    <h2 id="cc-issue-title">
                        Issue Book
                    </h2>

                    <p>
                        Record a new physical book
                        borrowing transaction.
                    </p>

                </div>

                {/* ========================================
                    BORROWER SELECTION
                ======================================== */}

                <label className="cc-issue-field">

                    <span>Borrower *</span>

                    <select

                        value={borrowerId}

                        required

                        disabled={Boolean(data.error)}

                        onChange={(event) => {

                            setBorrowerId(
                                event.target.value
                            );

                            setBookId('');

                            setError('');

                        }}

                    >

                        <option value="">
                            Select borrower
                        </option>

                        {data.members.map(
                            (member) => (

                                <option

                                    key={member.userId}

                                    value={member.idNumber}

                                >

                                    {member.fullName}
                                    {' — '}
                                    {member.idNumber}
                                    {' ('}
                                    {member.role}
                                    {')'}

                                </option>

                            )
                        )}

                    </select>

                </label>

                {/* ========================================
                    BOOK SELECTION
                ======================================== */}

                <label className="cc-issue-field">

                    <span>Book *</span>

                    <select

                        value={bookId}

                        required

                        disabled={
                            !borrower ||
                            Boolean(data.error)
                        }

                        onChange={(event) => {

                            setBookId(
                                event.target.value
                            );

                            setError('');

                        }}

                    >

                        <option value="">
                            Select available book
                        </option>

                        {availableBooks.map(
                            (book) => (

                                <option
                                    key={book.id}
                                    value={book.id}
                                >

                                    {book.title}
                                    {' — '}
                                    {book.id}

                                </option>

                            )
                        )}

                    </select>

                    {borrower &&
                        availableBooks.length === 0 && (

                        <small className="cc-issue-warning">

                            No eligible books available.
                            Check active loans,
                            reservations and borrowing limits.

                        </small>

                    )}

                </label>

                {/* ========================================
                    BORROWING TYPE
                ======================================== */}

                <label className="cc-issue-field">

                    <span>Borrowing Type</span>

                    <input

                        type="text"

                        value="Overnight Borrowing"

                        readOnly

                    />

                </label>

                {/* ========================================
                    AUTOMATIC TRANSACTION DATES
                ======================================== */}

                <div className="cc-issue-dates">

                    <label className="cc-issue-field">

                        <span>Issue Date</span>

                        <input

                            type="text"

                            value={formatDateTime(now)}

                            readOnly

                        />

                    </label>

                    <label className="cc-issue-field">

                        <span>Due Date</span>

                        <input

                            type="text"

                            value={formatDateTime(dueDate)}

                            readOnly

                        />

                    </label>

                </div>

                {/* ========================================
                    TRANSACTION INFORMATION
                ======================================== */}

                <div className="cc-issue-notice">

                    <Info size={17} />

                    <span>

                        {selectedReservation

                            ? 'This confirmed reservation will be marked as Collected when the book is issued.'

                            : 'The borrowing deadline is calculated automatically. Borrower eligibility and book availability will be verified before issuance.'}

                    </span>

                </div>

                {(error || data.error) && (

                    <div

                        className="cc-issue-error"

                        role="alert"

                    >

                        <AlertCircle size={17} />

                        <span>
                            {error || data.error}
                        </span>

                    </div>

                )}

                {/* ========================================
                    DIALOG ACTIONS
                ======================================== */}

                <div className="cc-issue-actions">

                    <button

                        type="button"

                        className="lu-outline-button"

                        onClick={closeDialog}

                    >

                        Cancel

                    </button>

                    <button

                        type="submit"

                        className="lu-primary-button"

                        disabled={
                            !borrowerId ||
                            !bookId ||
                            Boolean(data.error)
                        }

                    >

                        <BookOpen size={16} />

                        Issue Book

                    </button>

                </div>

            </form>

        </dialog>

    );
}
