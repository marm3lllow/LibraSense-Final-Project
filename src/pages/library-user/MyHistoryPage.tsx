import { useEffect, useRef, useState } from 'react';

import {
    Search,
    BookOpen,
    History,
    Trash2,
    ArrowRight,
    Info
} from 'lucide-react';

import type { User } from '../../types/user';
import type { ReadingProgress } from '../../types/reading';

import { getBookById } from '../../data/books';
import { getEBookById } from '../../data/ebooks';

import {
    getSearchHistory,
    clearSearchHistory
} from '../../services/search-history.service';

import type {
    SearchHistoryRecord
} from '../../services/search-history.service';

import {
    getReadingHistory,
    getReadingPercentage,
    clearReadingHistory
} from '../../services/reading.service';

import '../../styles/library-user.css';
import '../../styles/my-history.css';

/* ========================================
   MY HISTORY PROPERTIES
======================================== */

interface MyHistoryPageProps {
    user: User;
    onNavigate: (page: string) => void;
    onReadOnline: (bookId: string) => void;
}

interface HistoryData {
    searches: SearchHistoryRecord[];
    readings: ReadingProgress[];
    loadError: boolean;
}

/* ========================================
   LOAD USER HISTORY
======================================== */

function loadHistory(userId: string): HistoryData {

    let searches: SearchHistoryRecord[] = [];
    let readings: ReadingProgress[] = [];
    let loadError = false;

    try {

        searches = getSearchHistory(userId);

    } catch {

        loadError = true;
    }

    try {

        readings = getReadingHistory(userId);

    } catch {

        loadError = true;
    }

    return {
        searches,
        readings,
        loadError
    };
}

/* ========================================
   DATE FORMATTING
======================================== */

function formatDate(value: string): string {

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

/* ========================================
   MY HISTORY COMPONENT
======================================== */

export default function MyHistoryPage({
    user,
    onNavigate,
    onReadOnline
}: MyHistoryPageProps) {

    const [historyData, setHistoryData] =
        useState(() =>
            loadHistory(user.idNumber)
        );

    const [confirmOpen, setConfirmOpen] =
        useState(false);

    const confirmDialogRef =
    useRef<HTMLDialogElement>(null);

    /* ========================================
    CONFIRMATION MODAL
    ======================================== */

    useEffect(() => {

        const dialog = confirmDialogRef.current;

        if (!dialog) return;

        if (confirmOpen && !dialog.open) {

            dialog.showModal();

        } else if (!confirmOpen && dialog.open) {

            dialog.close();

        }

    }, [confirmOpen]);

    const [feedback, setFeedback] =
        useState<{
            type: 'success' | 'error';
            message: string;
        } | null>(null);

    const hasHistory =
        historyData.searches.length > 0 ||
        historyData.readings.length > 0;

    /* ========================================
       CLEAR PERSONAL HISTORY
    ======================================== */

    function handleClearHistory() {

        const searchesCleared =
            clearSearchHistory(user.idNumber);

        const readingsCleared =
            clearReadingHistory(user.idNumber);

        setHistoryData(
            loadHistory(user.idNumber)
        );

        setConfirmOpen(false);

        if (searchesCleared && readingsCleared) {

            setFeedback({
                type: 'success',
                message:
                    'Your search and reading history has been cleared.'
            });

        } else {

            setFeedback({
                type: 'error',
                message:
                    'Some history records could not be cleared. Please try again.'
            });
        }
    }

    return (
        <div className="mh-page">

            {/* ========================================
                PAGE ACTION
            ======================================== */}

            <div className="mh-page-actions">

                <button
                    type="button"
                    className="mh-clear-button"
                    disabled={
                        !hasHistory &&
                        !historyData.loadError
                    }
                    onClick={() => {
                        setFeedback(null);
                        setConfirmOpen(true);
                    }}
                >

                    <Trash2
                        size={17}
                        aria-hidden="true"
                    />

                    Clear My History

                </button>

            </div>

            
            {/* ========================================
                CLEAR HISTORY CONFIRMATION MODAL
            ======================================== */}

            <dialog
                ref={confirmDialogRef}
                className="mh-confirm-modal"
                aria-labelledby="mh-confirm-title"
                aria-describedby="mh-confirm-description"
                onCancel={(event) => {

                    event.preventDefault();
                    setConfirmOpen(false);

                }}
            >

                <div className="mh-modal-container">

                    <div className="mh-modal-icon">

                        <Trash2
                            size={28}
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />

                    </div>

                    <h2 id="mh-confirm-title">

                        Clear your history?

                    </h2>

                    <p id="mh-confirm-description">

                        This will permanently remove your
                        search history and saved reading
                        progress.

                    </p>

                    <p className="mh-modal-note">

                        Your Favorites, reservations,
                        and borrowing records will
                        not be affected.

                    </p>

                    <div className="mh-modal-actions">

                        <button
                            type="button"
                            className="lu-outline-button mh-modal-cancel"
                            onClick={() =>
                                setConfirmOpen(false)
                            }
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="mh-modal-delete"
                            onClick={handleClearHistory}
                        >
                            Clear History
                        </button>

                    </div>

                </div>

            </dialog>

            {/* ========================================
                FEEDBACK
            ======================================== */}

            {feedback && (

                <div
                    className={`mh-feedback ${feedback.type}`}
                    role={
                        feedback.type === 'error'
                            ? 'alert'
                            : 'status'
                    }
                >
                    {feedback.message}
                </div>

            )}

            {historyData.loadError && (

                <div
                    className="mh-notice"
                    role="alert"
                >

                    <Info size={18} aria-hidden="true" />

                    <p>
                        Some history records could not
                        be loaded. You may clear your
                        history and start again.
                    </p>

                </div>

            )}

            {/* ========================================
                HISTORY SECTIONS
            ======================================== */}

            <div className="mh-grid">

                {/* Recent Search History */}

                <section className="lu-section mh-section">

                    <div className="mh-section-heading">

                        <Search
                            size={20}
                            aria-hidden="true"
                        />

                        <h2>Recent Search History</h2>

                        <span className="mh-count">
                            {historyData.searches.length}
                        </span>

                    </div>

                    {historyData.searches.length === 0 ? (

                        <div className="mh-empty-state">

                            <Search
                                size={38}
                                strokeWidth={1.5}
                                aria-hidden="true"
                            />

                            <h3>No search history</h3>

                            <p>
                                Your catalog searches
                                will appear here.
                            </p>

                            <button
                                type="button"
                                className="lu-outline-button"
                                onClick={() =>
                                    onNavigate('Search Books')
                                }
                            >
                                Browse Books
                                <ArrowRight size={15} />
                            </button>

                        </div>

                    ) : (

                        <div className="mh-search-list">

                            {historyData.searches.map(
                                (record) => (

                                    <article
                                        className="mh-search-record"
                                        key={record.query}
                                    >

                                        <div className="mh-record-icon">

                                            <Search
                                                size={19}
                                                aria-hidden="true"
                                            />

                                        </div>

                                        <div className="mh-search-info">

                                            <h3>
                                                {record.query}
                                            </h3>

                                            <p>Catalog search</p>

                                            <time
                                                dateTime={
                                                    record.searchedAt
                                                }
                                            >
                                                {formatDate(
                                                    record.searchedAt
                                                )}
                                            </time>

                                        </div>

                                    </article>

                                )
                            )}

                        </div>

                    )}

                </section>

                {/* Reading History */}

                <section className="lu-section mh-section">

                    <div className="mh-section-heading">

                        <History
                            size={20}
                            aria-hidden="true"
                        />

                        <h2>Reading History</h2>

                        <span className="mh-count">
                            {historyData.readings.length}
                        </span>

                    </div>

                    {historyData.readings.length === 0 ? (

                        <div className="mh-empty-state">

                            <BookOpen
                                size={38}
                                strokeWidth={1.5}
                                aria-hidden="true"
                            />

                            <h3>No reading history</h3>

                            <p>
                                Electronic resources you
                                open will appear here.
                            </p>

                            <button
                                type="button"
                                className="lu-outline-button"
                                onClick={() =>
                                    onNavigate('Online Reader')
                                }
                            >
                                Browse E-Books
                                <ArrowRight size={15} />
                            </button>

                        </div>

                    ) : (

                        <div className="mh-reading-list">

                            {historyData.readings.map(
                                (record) => {

                                    const book = getBookById(
                                        record.bookId
                                    );

                                    const ebook = getEBookById(
                                        record.bookId
                                    );

                                    const percentage =
                                        getReadingPercentage(
                                            record
                                        );

                                    const canRead =
                                        book?.format === 'E-book' &&
                                        book.status === 'Online' &&
                                        (ebook?.pages.length ?? 0) > 0;

                                    return (

                                        <article
                                            className="mh-reading-record"
                                            key={record.bookId}
                                        >

                                            <div className="mh-reading-main">

                                                <div
                                                    className={`lu-book-cover mh-book-cover ${
                                                        book?.color ?? 'blue'
                                                    }`}
                                                >

                                                    <BookOpen
                                                        size={28}
                                                        strokeWidth={1.5}
                                                        aria-hidden="true"
                                                    />

                                                </div>

                                                <div className="mh-reading-info">

                                                    <h3>
                                                        {book?.title ??
                                                            'Unavailable resource'}
                                                    </h3>

                                                    <p>
                                                        {book?.author ??
                                                            'Author not recorded'}
                                                    </p>

                                                    <p>
                                                        Last page:
                                                        {' '}
                                                        {record.lastPage}
                                                        {' of '}
                                                        {record.totalPages}
                                                    </p>

                                                    <span
                                                        className={`mh-reading-status ${
                                                            record.completed
                                                                ? 'is-completed'
                                                                : 'is-progress'
                                                        }`}
                                                    >
                                                        {record.completed
                                                            ? 'Completed'
                                                            : 'In progress'}
                                                    </span>

                                                    <time
                                                        dateTime={
                                                            record.lastReadAt
                                                        }
                                                    >
                                                        Last read:
                                                        {' '}
                                                        {formatDate(
                                                            record.lastReadAt
                                                        )}
                                                    </time>

                                                </div>

                                            </div>

                                            <div className="mh-progress">

                                                <div className="mh-progress-label">

                                                    <span>
                                                        Reading progress
                                                    </span>

                                                    <strong>
                                                        {percentage}%
                                                    </strong>

                                                </div>

                                                <progress
                                                    className="mh-progress-track"
                                                    value={percentage}
                                                    max={100}
                                                    aria-label="Reading progress"
                                                />

                                            </div>

                                            <button
                                                type="button"
                                                className="lu-book-button mh-read-button"
                                                disabled={!canRead}
                                                onClick={() =>
                                                    onReadOnline(
                                                        record.bookId
                                                    )
                                                }
                                            >

                                                <BookOpen size={16} />

                                                {!canRead
                                                    ? 'Resource Unavailable'
                                                    : record.completed
                                                        ? 'Open Again'
                                                        : 'Continue Reading'}

                                            </button>

                                        </article>

                                    );
                                }
                            )}

                        </div>

                    )}

                </section>

            </div>

            {/* ========================================
                PRIVACY INFORMATION
            ======================================== */}

            <div className="mh-notice">

                <Info size={18} aria-hidden="true" />

                <p>
                    Your search and reading history is
                    associated with your account and
                    stored in this browser. You may clear
                    it at any time.
                </p>

            </div>

        </div>
    );
}
