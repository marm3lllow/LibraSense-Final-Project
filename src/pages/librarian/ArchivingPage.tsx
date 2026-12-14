
import { useEffect, useRef, useState } from 'react';

import {
    Archive,
    BookX,
    Search,
    Clock,
    RotateCcw,
    X,
    AlertCircle
} from 'lucide-react';

import {
    getArchivedBooks,
    restoreBook,
    archiveReasons
} from '../../data/books';

import type { ArchiveReason } from '../../data/books';

import '../../styles/library-user.css';
import '../../styles/books-management.css';
import '../../styles/archiving.css';

/* ========================================
   ARCHIVING PAGE PROPERTIES
======================================== */

interface ArchivingPageProps {
    searchQuery: string;
    onSearchChange: (query: string) => void;
}

type ArchivedRecord =
    ReturnType<typeof getArchivedBooks>[number];

/* ========================================
   ARCHIVING PAGE
======================================== */

export default function ArchivingPage({
    searchQuery,
    onSearchChange
}: ArchivingPageProps) {

    const [selectedBook, setSelectedBook] =
        useState<ArchivedRecord | null>(null);

    const [feedback, setFeedback] =
        useState('');

    const [error, setError] =
        useState('');

    const [reasonFilter, setReasonFilter] =
    useState<ArchiveReason | 'All' | 'Not recorded'>(
        'All'
    );

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const archivedBooks = getArchivedBooks();

    /* ========================================
       STATISTICS
    ======================================== */

    const statistics = [
        {
            label: 'Total Archived',
            value: archivedBooks.length,
            icon: Archive
        },
        {
            label: 'Damaged',
            value: archivedBooks.filter(
                (record) =>
                    record.reason === 'Damaged'
            ).length,
            icon: BookX
        },
        {
            label: 'Lost',
            value: archivedBooks.filter(
                (record) =>
                    record.reason === 'Lost'
            ).length,
            icon: Search
        },
        {
            label: 'Outdated',
            value: archivedBooks.filter(
                (record) =>
                    record.reason === 'Outdated'
            ).length,
            icon: Clock
        }
    ];

    /* ========================================
       SEARCH AND SORTING
    ======================================== */

    const term =
        searchQuery.trim().toLowerCase();
        
    const filteredBooks = archivedBooks

        .filter((record) => {

            const { book } = record;

            const matchesSearch = [
                book.title,
                book.id,
                book.author,
                book.category
            ].some((value) =>
                value.toLowerCase().includes(term)
            );

            const matchesReason =

                reasonFilter === 'All' ||

                (
                    reasonFilter === 'Not recorded'
                        ? !record.reason
                        : record.reason === reasonFilter
                );

            return (
                matchesSearch &&
                matchesReason
            );

        })

        .sort((first, second) =>

            Date.parse(second.archivedAt) -
            Date.parse(first.archivedAt)

        );

    function formatDate(value: string) {

        return new Date(value).toLocaleDateString(
            'en-GB',
            {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                timeZone: 'Asia/Manila'
            }
        );
    }

    /* ========================================
       RESTORE CONFIRMATION
    ======================================== */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (selectedBook && dialog && !dialog.open) {
            dialog.showModal();
        }

    }, [selectedBook]);

    function openRestoreDialog(
        record: ArchivedRecord
    ) {

        setFeedback('');
        setError('');
        setSelectedBook(record);
    }

    function closeDialog() {

        dialogRef.current?.close();
    }

    function handleRestore() {

        if (!selectedBook) return;

        const result = restoreBook(
            selectedBook.bookId
        );

        if (!result.success) {

            setError(result.message);

            return;
        }

        setFeedback(result.message);

        closeDialog();
    }

    function renderRestoreButton(
        record: ArchivedRecord
    ) {

        return (

            <button
                type="button"
                className="ar-restore-button"
                onClick={() =>
                    openRestoreDialog(record)
                }
                aria-label={
                    `Restore ${record.book.title}`
                }
            >

                <RotateCcw size={14} />

                Restore

            </button>

        );
    }

    return (

        <div className="ar-page">

            {/* ========================================
                ARCHIVE STATISTICS
            ======================================== */}

            <section
                className="ar-statistics"
                aria-label="Archive statistics"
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
                                    {stat.value}
                                </strong>

                                <span>
                                    {stat.label}
                                </span>

                            </div>

                        </article>

                    );
                })}

            </section>

            {/* ========================================
                SUCCESS MESSAGE
            ======================================== */}

            {feedback && (

                <div
                    className="bm-edit-success"
                    role="status"
                >

                    <span>{feedback}</span>

                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setFeedback('')}
                    >
                        <X size={17} />
                    </button>

                </div>

            )}

            {/* ========================================
                ARCHIVED BOOK INVENTORY
            ======================================== */}

            <section className="bm-panel">

                <div className="bm-heading">

                    <h2>Archived Books</h2>

                    <input
                        type="search"
                        name="archive-search"
                        className="bm-search"
                        placeholder="Search by title or book ID"
                        aria-label="Search archived books"
                        value={searchQuery}
                        onChange={(event) =>
                            onSearchChange(
                                event.target.value
                            )
                        }
                    />

                </div>

                {/* Archive reason filters */}

                <div className="ar-filters">

                    {([
                        'All',
                        ...archiveReasons,
                        'Not recorded'
                    ] as const).map((reason) => (

                        <button

                            type="button"

                            key={reason}

                            className={`bm-sort-button ${
                                reasonFilter === reason
                                    ? 'is-active'
                                    : ''
                            }`}

                            aria-pressed={
                                reasonFilter === reason
                            }

                            onClick={() =>
                                setReasonFilter(reason)
                            }

                        >

                            {reason}

                        </button>

                    ))}

                </div>

                <p className="ar-result-note">

                    {filteredBooks.length} archived
                    {' '}
                    {filteredBooks.length === 1
                        ? 'book'
                        : 'books'}

                </p>

                {/* ========================================
                    EMPTY STATE
                ======================================== */}

                {filteredBooks.length === 0 ? (

                    <div className="bm-empty">

                        <Archive
                            size={40}
                            strokeWidth={1.5}
                        />

                        <h3>
                            {term || reasonFilter !== 'All'
                                ? 'No matching books'
                                : 'No archived books'}
                        </h3>

                        <p>
                            {term || reasonFilter !== 'All'
                                ? 'Try another search or archive reason.'
                                : 'Archived books will appear here.'}
                        </p>

                    </div>

                ) : (

                    <>

                        {/* Desktop table */}

                        <div className="ar-table-wrapper">

                            <table className="ar-table">

                                <thead>
                                    <tr>
                                        <th>Title</th>
                                        <th>Author</th>
                                        <th>Book ID</th>
                                        <th>Subject</th>
                                        <th>Archived Date</th>
                                        <th>Reason</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {filteredBooks.map(
                                        (record) => {

                                            const { book } = record;

                                            return (

                                                <tr key={book.id}>

                                                    <td>

                                                        <div className="ar-book-title">

                                                            <span className="bm-book-initial ar-initial">

                                                                {book.title
                                                                    .charAt(0)
                                                                    .toUpperCase()}

                                                            </span>

                                                            <span>
                                                                {book.title}
                                                            </span>

                                                        </div>

                                                    </td>

                                                    <td>{book.author}</td>

                                                    <td>{book.id}</td>

                                                    <td>{book.category}</td>

                                                    <td>
                                                        {formatDate(
                                                            record.archivedAt
                                                        )}
                                                    </td>

                                                    <td>

                                                        <span
                                                            className={`ar-reason ${
                                                                record.reason?.toLowerCase() ??
                                                                'unknown'
                                                            }`}
                                                        >

                                                            {record.reason ?? 'Not recorded'}

                                                        </span>

                                                    </td>

                                                    <td>

                                                        {renderRestoreButton(
                                                            record
                                                        )}

                                                    </td>

                                                </tr>

                                            );
                                        }
                                    )}

                                </tbody>

                            </table>

                        </div>

                        {/* Mobile and tablet list */}

                        <div className="ar-mobile-list">

                            {filteredBooks.map((record) => (

                                <article
                                    key={record.bookId}
                                    className="ar-mobile-record"
                                >

                                    <span className="bm-book-initial ar-initial">

                                        {record.book.title
                                            .charAt(0)
                                            .toUpperCase()}

                                    </span>

                                    <div className="ar-mobile-info">

                                        <h3>
                                            {record.book.title}
                                        </h3>

                                        <p>{record.book.author}</p>

                                        <p>{record.book.id}</p>

                                        <p>{record.book.category}</p>

                                        <p>
                                            Archived:
                                            {' '}
                                            {formatDate(
                                                record.archivedAt
                                            )}
                                        </p>

                                        <span
                                            className={`ar-reason ${
                                                record.reason?.toLowerCase() ??
                                                'unknown'
                                            }`}
                                        >

                                            Reason: {record.reason ?? 'Not recorded'}

                                        </span>

                                        {renderRestoreButton(record)}

                                    </div>

                                </article>

                            ))}

                        </div>

                    </>

                )}

            </section>

            {/* ========================================
                RESTORE CONFIRMATION MODAL
            ======================================== */}

            <dialog
                ref={dialogRef}
                className="bm-dialog ar-restore-dialog"
                aria-labelledby="ar-restore-title"
                onClose={() => setSelectedBook(null)}
            >

                {selectedBook && (

                    <div className="bm-dialog-content">

                        <div className="bm-dialog-heading">

                            <div className="ar-stat-icon">

                                <RotateCcw size={23} />

                            </div>

                            <button
                                type="button"
                                className="bm-close"
                                aria-label="Close confirmation"
                                onClick={closeDialog}
                            >
                                <X size={20} />
                            </button>

                        </div>

                        <div className="ar-restore-description">

                            <h2 id="ar-restore-title">

                                Restore this book?

                            </h2>

                            <p>

                                Are you sure you want to
                                restore
                                {' '}
                                <strong>
                                    {selectedBook.book.title}
                                </strong>
                                ?

                            </p>

                            <p>

                                This book will return to the
                                active library catalog.

                            </p>

                        </div>

                        {error && (

                            <div
                                className="bm-edit-error"
                                role="alert"
                            >

                                <AlertCircle size={17} />

                                <span>{error}</span>

                            </div>

                        )}

                        <div className="bm-edit-actions">

                            <button
                                type="button"
                                className="lu-outline-button"
                                onClick={closeDialog}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="lu-primary-button"
                                onClick={handleRestore}
                            >

                                <RotateCcw size={16} />

                                Restore Book

                            </button>

                        </div>

                    </div>

                )}

            </dialog>

        </div>

    );
}
