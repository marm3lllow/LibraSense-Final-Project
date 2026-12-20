import { useEffect, useState } from 'react';
import {
    CheckCircle,
    BookOpen,
    CalendarCheck,
    Heart
} from 'lucide-react';

import {
    getBookById,
    getEffectiveBookStatus,
    isBookArchived, getBookSubjects, getUsableCopyCount
} from '../../data/books';

import { getEBookById } from '../../data/ebooks';

import type { User } from '../../types/user';
import {
    getManualReadingRecord, markBookAsRead, removeManualReadingMark, subscribeReadingHistory
} from '../../services/reading.service';

import '../../styles/library-user.css';
import '../../styles/book-details.css';

/* ========================================
   BOOK DETAILS PROPERTIES
======================================== */

interface BookDetailsPageProps {
    bookId: string;
    user: User;
    isFavorite: boolean;
    onToggleFavorite: (bookId: string) => void;
    isReserved: boolean;
    borrowedBookIds: string[];
    onReserveBook: (bookId: string) => void;
    onReadOnline: (bookId: string) => void;
}


export default function BookDetailsPage({
    bookId,
    user,
    isFavorite,
    onToggleFavorite,
    isReserved,
    borrowedBookIds,
    onReserveBook,
    onReadOnline
}: BookDetailsPageProps) {

    const book = getBookById(bookId);
    const [, refreshReading] = useState(0);
    const [readingError, setReadingError] = useState('');

    useEffect(() => subscribeReadingHistory(user.idNumber,
        () => refreshReading(revision => revision + 1)), [user.idNumber]);

    let markedReading: ReturnType<typeof getManualReadingRecord>;
    let readingUnavailable = false;
    try {
        markedReading = getManualReadingRecord(user.idNumber, bookId);
    } catch {
        readingUnavailable = true;
    }

    function handleMarkAsRead() {
        if (user.accessLevel !== 1) return;
        setReadingError(markBookAsRead(user.idNumber, bookId) ? '' : 'Unable to save your reading mark. Please try again.');
    }

    function handleUndoReadMark() {
        setReadingError(removeManualReadingMark(user.idNumber, bookId) ? '' : 'Unable to remove your reading mark. Please try again.');
    }

    /* ========================================
       BOOK NOT FOUND
    ======================================== */

    if (!book || isBookArchived(bookId)) {
        return (
            <section className="lu-section">

                <div className="lu-empty-state">

                    <BookOpen
                        size={40}
                        aria-hidden="true"
                    />
                    
                    <h3>Book unavailable</h3>

                    <p>
                        This book may have been archived or is
                        no longer available in the active catalog.
                        Use the Back button to return.
                    </p>

                </div>

            </section>
        );
    }

    /* ========================================
       DYNAMIC BOOK AVAILABILITY
    ======================================== */

    const isPhysical =
        book.format === 'Physical Book';

    const effectiveStatus =
        getEffectiveBookStatus(
            book,
            isReserved ? [book.id] : [],
            borrowedBookIds
        );

    const usableCopies = isPhysical ? getUsableCopyCount(book) : 0;

    const canReserve =
        isPhysical && usableCopies > 0 &&
        effectiveStatus === 'Available';

    const canReadOnline =
    book.format === 'E-book' &&
    effectiveStatus === 'Online' &&
    (getEBookById(book.id)?.pages.length ?? 0) > 0;

    const statusClass = effectiveStatus
        .toLowerCase()
        .replace(/\s+/g, '-');

    /* ========================================
       BOOK METADATA
    ======================================== */

    const information = [
        ['Call Number', book.callNumber],
        ['Shelf Location', book.shelfLocation],
        ['Publisher', 'Not recorded'],
        [
            'Copies',
            isPhysical
                ? 'Not recorded'
                : 'Not applicable'
        ]
    ];

    return (
        <div className="lu-details-page">

            {/* ========================================
                BOOK INFORMATION
            ======================================== */}

            <section className="lu-section">

                <div className="lu-details-intro">

                    <div
                        className={`lu-book-cover lu-details-cover ${book.color}`}
                    >

                        <BookOpen
                            size={42}
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />

                    </div>

                    <div className="lu-details-description">

                        <h2>{book.title}</h2>

                        <p>Author: {book.author}</p>

                        <p>Category: {getBookSubjects(book).join(', ')}</p>
                        {isPhysical && <p>Usable physical copies: {usableCopies} (excluding verified unavailable copies)</p>}

                        <p>
                            Publication year: {
                                book.year ?? 'Not specified'
                            }
                        </p>

                        <div className="lu-details-badges">

                            {/* Dynamic availability */}

                            <span
                                className={`lu-book-status status-${statusClass}`}
                            >
                                {isPhysical && usableCopies === 0 ? 'Unavailable (Lost/Damaged)' : effectiveStatus}
                            </span>

                            <span className="lu-details-format">
                                {book.format}
                            </span>

                        </div>

                    </div>

                </div>

                {/* Book metadata */}

                <dl className="lu-details-metadata">

                    {information.map(([label, value]) => (

                        <div key={label}>

                            <dt>{label}</dt>

                            <dd>{value}</dd>

                        </div>

                    ))}

                </dl>

            </section>

            {/* ========================================
                BORROWING AND READING INFORMATION
            ======================================== */}

            <section className="lu-section lu-details-borrowing">

                <h2>
                    {isPhysical
                        ? 'Borrowing Information'
                        : 'Online Reading Information'}
                </h2>

                {isPhysical ? (

                    <>

                        {/* Student-specific borrowing limit */}

                        {user.role === 'student' && (

                            <p>
                                Student borrowing limit:
                                {' '}

                                <strong>
                                    1 physical book at a time.
                                </strong>

                            </p>

                        )}

                        <p>
                            Reservations are subject to
                            availability and applicable
                            borrowing policies.
                        </p>

                        {/* Dynamic availability notice */}

                        {effectiveStatus !== 'Available' && (

                            <p className="lu-details-notice">

                                This book is currently
                                {' '}
                                {effectiveStatus.toLowerCase()}.

                            </p>

                        )}

                    </>

                ) : (

                    <p>
                        {canReadOnline
                            ? 'This electronic resource is available for online reading. Your reading position will be saved automatically.'
                            : 'Reading content is currently unavailable for this electronic resource.'}
                    </p>

                )}

                {/* ========================================
                    BOOK ACTIONS
                ======================================== */}


                <div className="lu-details-actions">

                    {isPhysical ? (

                        /* Physical book reservation */

                        <button
                            type="button"
                            className="lu-primary-button"
                            disabled={!canReserve}
                            onClick={() =>
                                onReserveBook(book.id)
                            }
                        >

                            <CalendarCheck
                                size={18}
                                aria-hidden="true"
                            />

                            {canReserve
                                ? 'Reserve Physical Book'
                                : 'Reservation Unavailable'}

                        </button>

                    ) : (

                        /* Electronic resource */

                        <button
                            type="button"
                            className="lu-primary-button"
                            disabled={!canReadOnline}
                            title={
                                canReadOnline
                                    ? 'Open electronic resource'
                                    : 'Reading content unavailable'
                            }
                            onClick={() =>
                                onReadOnline(book.id)
                            }
                        >

                            <BookOpen
                                size={18}
                                aria-hidden="true"
                            />

                            {canReadOnline
                                ? 'Read Online'
                                : 'Reading Unavailable'}

                        </button>

                    )}

                    {isPhysical && user.accessLevel === 1 && (
                        <button
                            type="button"
                            className="lu-outline-button"
                            disabled={readingUnavailable || Boolean(markedReading)}
                            onClick={handleMarkAsRead}
                        >
                            <CheckCircle size={18} aria-hidden="true" />
                            {markedReading ? 'Marked as Read' : 'Mark as Read'}
                        </button>
                    )}

                    {/* ========================================
                        FAVORITES ACTION
                    ======================================== */}

                    <button
                        type="button"
                        className={`lu-outline-button lu-favorite-toggle ${
                            isFavorite ? 'is-saved' : ''
                        }`}
                        aria-pressed={isFavorite}
                        onClick={() =>
                            onToggleFavorite(book.id)
                        }
                    >

                        <Heart
                            size={18}
                            fill={
                                isFavorite
                                    ? 'currentColor'
                                    : 'none'
                            }
                            aria-hidden="true"
                        />

                        {isFavorite
                            ? 'Remove from Favorites'
                            : 'Add to Favorites'}

                    </button>

                </div>

                {isPhysical && user.accessLevel === 1 && (
                    <div className="lu-details-note" style={{ marginTop: '0.8rem' }}>
                        {readingUnavailable ? (
                            <p role="alert">Reading history could not be loaded.</p>
                        ) : markedReading ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                                <span role="status">Marked as read on {new Intl.DateTimeFormat('en-US', {
                                    timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric'
                                }).format(new Date(markedReading.lastReadAt))}.</span>
                                <button type="button" className="lu-outline-button" onClick={handleUndoReadMark}>Undo</button>
                            </div>
                        ) : (
                            <p>Mark this book as read after you have finished reading it. This is your personal reading record.</p>
                        )}
                        {readingError && <p role="alert">{readingError}</p>}
                    </div>
                )}

                <p className="lu-details-note">
                    Catalog information is demonstration data.
                </p>

            </section>

        </div>
    );
}
