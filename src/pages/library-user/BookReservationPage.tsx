import { useEffect, useRef, useState } from 'react';

import {
    CalendarCheck,
    Search,
    CheckCircle2,
    BookOpen,
    Layers,
    MessageSquare,
    Info
} from 'lucide-react';

import type { User } from '../../types/user';

import type {
    Reservation,
    CreateReservationInput,
    ReservationResult
} from '../../types/reservation';

import {
    bookCatalog,
    getBookById,
    getEffectiveBookStatus
} from '../../data/books';

import {
    getTodayDate,
    isActiveReservation
} from '../../services/reservation.service';

import '../../styles/library-user.css';
import '../../styles/reservation.css';

interface BookReservationPageProps {
    user: User;
    reservations: Reservation[];
    reservedBookIds: string[];
    borrowedBookIds: string[];
    initialBookId?: string;
    onCreateReservation: (
        input: CreateReservationInput
    ) => ReservationResult;
    onCancelReservation: (
        reservationId: string
    ) => ReservationResult;
}

export default function BookReservationPage({
    user,
    reservations,
    reservedBookIds,
    borrowedBookIds,
    initialBookId = '',
    onCreateReservation,
    onCancelReservation
}: BookReservationPageProps) {

    const [query, setQuery] = useState(
        getBookById(initialBookId)?.title ?? ''
    );

    const [selectedBookId, setSelectedBookId] =
        useState(initialBookId);

    const [isDropdownOpen, setIsDropdownOpen] =
        useState(false);

    const searchFieldRef = useRef<HTMLDivElement>(null);

    /* ========================================
       CLOSE BOOK DROPDOWN ON OUTSIDE TAP
    ======================================== */

    useEffect(() => {
        function handleOutsidePointer(event: PointerEvent) {
            if (
                event.target instanceof Node &&
                searchFieldRef.current &&
                !searchFieldRef.current.contains(event.target)
            ) {
                setIsDropdownOpen(false);
            }
        }

        document.addEventListener('pointerdown', handleOutsidePointer);

        return () => {
            document.removeEventListener('pointerdown', handleOutsidePointer);
        };
    }, []);

    const [pickupDate, setPickupDate] =
        useState('');

    const [remarks, setRemarks] =
        useState('');

    const [feedback, setFeedback] = useState<{
        type: 'success' | 'error';
        message: string;
    } | null>(null);

    const isStudent = user.role === 'student';

    const isFacultyOrStaff =
    user.role === 'faculty' || user.role === 'staff';

    const selectedBook =
        getBookById(selectedBookId);

     const totalCopies = selectedBook?.totalCopies;

        const borrowingPeriod = !selectedBook
            ? 'Select a book first'
            : selectedBook.format !== 'Physical Book'
                ? 'Not applicable'
                : isStudent
                    ? 'Overnight'
                    : isFacultyOrStaff
                        ? totalCopies == null || totalCopies < 1
                            ? 'Copy count not recorded'
                            : totalCopies >= 2
                                ? '1 Semester'
                                : '1 Week'
                        : 'Not applicable';

    const activeReservations =
        reservations.filter(isActiveReservation);

    function getEffectiveStatus(bookId: string) {

        const book = getBookById(bookId);

        if (!book) {
            return 'Unavailable';
        }

        return getEffectiveBookStatus(
            book,
            reservedBookIds,
            borrowedBookIds
        );
    }

    const term = query.trim().toLowerCase();

   const restrictedCategories = [
    'Filipiniana',
    'Fiction and Novels',
    'E-Book',
    'Reference Materials'
];

        const matchingBooks = bookCatalog.filter(
            (book) =>
                book.format === 'Physical Book' &&
                !restrictedCategories.includes(book.category) &&
                (
                    book.title.toLowerCase().includes(term) ||
                    book.category.toLowerCase().includes(term) ||
                    book.callNumber.toLowerCase().includes(term)
                )
        );

   const canReserve =
    selectedBook?.format === 'Physical Book' &&
    !restrictedCategories.includes(selectedBook.category) &&
    getEffectiveStatus(selectedBookId) === 'Available';

    function selectBook(bookId: string) {

        const book = getBookById(bookId);

        if (
            !book ||
            book.format !== 'Physical Book' ||
            getEffectiveStatus(bookId) !== 'Available'
        ) {
            return;
        }

        setSelectedBookId(book.id);
        setQuery(book.title);
        setIsDropdownOpen(false);
        setFeedback(null);
    }

    function submitReservation() {

        setFeedback(null);

        if (!canReserve) {
            setFeedback({
                type: 'error',
                message:
                    'Please select an available physical book.'
            });

            return;
        }

        if (!pickupDate || pickupDate < getTodayDate()) {
            setFeedback({
                type: 'error',
                message:
                    'Please select a valid pickup date.'
            });

            return;
        }

        const result = onCreateReservation({
            bookId: selectedBookId,
            pickupDate,
            remarks
        });

        if (!result.success) {
            setFeedback({
                type: 'error',
                message: result.message
            });

            return;
        }

        setFeedback({
            type: 'success',
            message:
                'Reservation submitted successfully. Please wait for librarian confirmation.'
        });

        setQuery('');
        setIsDropdownOpen(false);
        setSelectedBookId('');
        setPickupDate('');
        setRemarks('');
    }

    function handleCancel(reservationId: string) {

        const confirmed = window.confirm(
            'Are you sure you want to cancel this reservation?'
        );

        if (!confirmed) return;

        const result =
            onCancelReservation(reservationId);

        setFeedback(
            result.success
                ? {
                    type: 'success',
                    message:
                        'Your reservation has been cancelled.'
                }
                : {
                    type: 'error',
                    message: result.message
                }
        );
    }

    return (
        <div className="lu-reservation-page">

            {/* RESERVATION DETAILS */}

            <form
                className="lu-section lu-reservation-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    submitReservation();
                }}
            >

                <h2 className="lu-reservation-heading">
                    <BookOpen size={24} aria-hidden="true" />
                    Reservation Details
                </h2>

                <div className="lu-reservation-grid">

                    {/* LEFT SIDE - BOOK SEARCH */}

                    <div
                        className="lu-reservation-field"
                        ref={searchFieldRef}
                        onBlur={(event) => {
                            if (
                                event.relatedTarget &&
                                !event.currentTarget.contains(event.relatedTarget)
                            ) {
                                setIsDropdownOpen(false);
                            }
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape' && isDropdownOpen) {
                                event.preventDefault();
                                event.stopPropagation();
                                searchFieldRef.current
                                    ?.querySelector('input')?.focus();
                                setIsDropdownOpen(false);
                            }
                        }}
                    >

                        <label htmlFor="reservation-book">
                            <BookOpen size={18} aria-hidden="true" />
                            Search Book Title / Availability
                        </label>

                        <div className="lu-reservation-search">

                            <Search
                                size={17}
                                aria-hidden="true"
                            />

                            <input
                                id="reservation-book"
                                name="reservation-book"
                                type="search"
                                autoComplete="off"
                                placeholder="Type a book title..."
                                value={query}
                                aria-controls={
                                    isDropdownOpen
                                        ? 'reservation-book-options'
                                        : undefined
                                }
                                onFocus={() => setIsDropdownOpen(true)}
                                onClick={() => setIsDropdownOpen(true)}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setSelectedBookId('');
                                    setIsDropdownOpen(true);
                                    setFeedback(null);
                                }}
                            />

                        </div>

                        {isDropdownOpen && (

                            <div
                                id="reservation-book-options"
                                className="lu-reservation-options"
                                role="group"
                                aria-label="Physical books"
                            >

                                {matchingBooks.length === 0 ? (

                                    <p className="lu-reservation-no-match">
                                        No matching physical books.
                                    </p>

                                ) : (

                                    matchingBooks.map((book) => {

                                        const status =
                                            getEffectiveStatus(book.id);

                                        return (

                                            <button
                                                key={book.id}
                                                type="button"
                                                className="lu-reservation-option"
                                                disabled={status !== 'Available'}
                                                onClick={() =>
                                                    selectBook(book.id)
                                                }
                                            >

                                                <span className="lu-reservation-option-icon">
                                                    <BookOpen
                                                        size={21}
                                                        aria-hidden="true"
                                                    />
                                                </span>

                                                <span className="lu-reservation-option-info">

                                                    <strong>
                                                        {book.title}
                                                    </strong>

                                                    <small>
                                                        {book.category}
                                                    </small>

                                                </span>

                                                <span
                                                    className={`lu-book-status status-${
                                                        status
                                                            .toLowerCase()
                                                            .replace(/\s+/g, '-')
                                                    }`}
                                                >
                                                    {status}
                                                </span>

                                            </button>
                                        );
                                    })
                                )}

                            </div>
                        )}

                        {selectedBook && canReserve && (
                            <p className="lu-reservation-selected">
                                <CheckCircle2 size={15} />
                                Available — book selected
                            </p>
                        )}

                        {selectedBookId && !canReserve && (
                            <p className="lu-reservation-unavailable">
                                This book is unavailable.
                                Please select another book.
                            </p>
                        )}

                    </div>

                    {/* RIGHT SIDE - RESERVATION POLICIES */}

                    <div className="lu-reservation-policy-column">

                        {/* PICKUP DATE */}

                        <div className="lu-reservation-field">

                            <label htmlFor="reservation-pickup">
                                <CalendarCheck
                                    size={18}
                                    aria-hidden="true"
                                />
                                Pickup Date
                            </label>

                            <input
                                id="reservation-pickup"
                                name="reservation-pickup"
                                type="date"
                                min={getTodayDate()}
                                value={pickupDate}
                                required
                                onChange={(event) =>
                                    setPickupDate(event.target.value)
                                }
                            />

                        </div>

                        {/* BORROWING PERIOD */}

{(isStudent || isFacultyOrStaff) && (
    <div className="lu-reservation-field">
        <label htmlFor="reservation-period">
            <Layers
                size={18}
                aria-hidden="true"
            />
            Borrowing Period
        </label>

        <input
            id="reservation-period"
            type="text"
            value={borrowingPeriod}
            readOnly
        />
    </div>
)}

{/* STUDENT BORROWING POLICIES */}

{isStudent && (
    <>

                                <div className="lu-reservation-field">

                                    <label htmlFor="reservation-limit">
                                        <Layers
                                            size={18}
                                            aria-hidden="true"
                                        />
                                        Active Loan + Reservation Limit
                                    </label>

                                    <input
                                        id="reservation-limit"
                                        type="text"
                                        value="Maximum of 1 book"
                                        readOnly
                                    />

                                </div>
                            </>
                        )}

                    </div>

                </div>

                {/* OPTIONAL REMARKS */}

                <div className="lu-reservation-field">

                    <label htmlFor="reservation-remarks">
                        <MessageSquare
                            size={18}
                            aria-hidden="true"
                        />
                        Optional Remarks
                    </label>

                    <textarea
                        id="reservation-remarks"
                        name="reservation-remarks"
                        rows={3}
                        maxLength={500}
                        placeholder="Optional message to librarian..."
                        value={remarks}
                        onChange={(event) =>
                            setRemarks(event.target.value)
                        }
                    />

                </div>

                {/* RESERVATION FEEDBACK */}

                {feedback && (
                    <div
                        className={`lu-reservation-feedback ${feedback.type}`}
                        role={
                            feedback.type === 'error'
                                ? 'alert'
                                : 'status'
                        }
                    >
                        {feedback.message}
                    </div>
                )}

                {/* SUBMIT RESERVATION */}

                <div className="lu-reservation-footer">

                    <p>
                        <Info
                            size={17}
                            aria-hidden="true"
                        />
                        Due time is calculated when
                        the actual loan is issued.
                    </p>

                    <button
                        type="submit"
                        className="lu-primary-button"
                        disabled={!canReserve || !pickupDate}
                    >
                        <CalendarCheck size={17} />
                        Submit Reservation
                    </button>

                </div>

            </form>

            {/* MY RESERVATIONS */}

            <section className="lu-section lu-reservation-records">

                <div className="lu-section-heading">

                    <h2>My Reservations</h2>

                    <span
                        className="lu-result-count"
                        aria-live="polite"
                    >
                        {activeReservations.length} active
                    </span>

                </div>

                {activeReservations.length === 0 ? (

                    <div className="lu-reservation-empty">

                        <CalendarCheck
                            size={36}
                            strokeWidth={1.5}
                        />

                        <h3>No active reservations</h3>

                        <p>
                            Your reservation requests
                            will appear here.
                        </p>

                    </div>

                ) : (

                    <div className="lu-reservation-list">

                        {activeReservations.map((reservation) => {

                            const book =
                                getBookById(reservation.bookId);

                            return (

                                <article
                                    key={reservation.id}
                                    className="lu-reservation-record"
                                >

                                    <div className="lu-reservation-record-info">

                                        <div
                                            className={`lu-book-cover ${book?.color ?? 'blue'}`}
                                        >
                                            <BookOpen size={25} />
                                        </div>

                                        <div className="lu-reservation-record-text">

                                            <h3>
                                                {book?.title ?? 'Unknown book'}
                                            </h3>

                                            <p>
                                                Pickup: {reservation.pickupDate}
                                            </p>

                                            <span
                                                className={`lu-reservation-status ${reservation.status.toLowerCase()}`}
                                            >
                                                {reservation.status}
                                            </span>

                                            {reservation.status === 'Pending' && (
                                                <p>
                                                    Awaiting librarian confirmation
                                                </p>
                                            )}

                                            {reservation.remarks && (
                                                <p>
                                                    Remarks: {reservation.remarks}
                                                </p>
                                            )}

                                        </div>

                                    </div>

                                    {reservation.status === 'Pending' && (
                                        <button
                                            type="button"
                                            className="lu-cancel-reservation"
                                            onClick={() =>
                                                handleCancel(reservation.id)
                                            }
                                        >
                                            Cancel Reservation
                                        </button>
                                    )}

                                </article>
                            );
                        })}

                    </div>

                )}

            </section>

        </div>
    );
}