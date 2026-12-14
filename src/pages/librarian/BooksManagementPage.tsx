
import { useEffect, useRef, useState } from 'react';

import {
    Pencil,
    Archive,
    Search,
    X
} from 'lucide-react';

import {
    bookCatalog,
    getEffectiveBookStatus,
    archiveBooks
} from '../../data/books';

import type { ArchiveReason } from '../../data/books';

import ArchiveBookDialog from './ArchiveBookDialog';

import EditBookDialog from './EditBookDialog';

import '../../styles/library-user.css';
import '../../styles/books-management.css';

/* ========================================
   BOOK MANAGEMENT PROPERTIES
======================================== */

interface BooksManagementPageProps {
    searchQuery: string;
    onSearchChange: (query: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
    loadError?: boolean;
}

type CatalogBook = (typeof bookCatalog)[number];

/* ========================================
   BOOK TITLE COLORS
======================================== */

const bookColors = [
    '#ad2945',
    '#6943b8',
    '#d36f28',
    '#2866b7',
    '#167262',
    '#6545c3',
    '#bf591c',
    '#288b99'
];

function BookInitial({ book }: { book: CatalogBook }) {

    const index = bookCatalog.findIndex(
        (item) => item.id === book.id
    );

    const color =
        bookColors[
            Math.max(0, index) % bookColors.length
        ];

    return (
        <span
            className="bm-book-initial"
            style={{ backgroundColor: color }}
            aria-hidden="true"
        >
            {book.title.trim().charAt(0).toUpperCase()}
        </span>
    );
}

/* ========================================
   BOOK MANAGEMENT COMPONENT
======================================== */

export default function BooksManagementPage({

    searchQuery,
    onSearchChange,
    reservedBookIds,
    borrowedBookIds,
    loadError = false

}: BooksManagementPageProps) {

    const [selectedIds, setSelectedIds] =
        useState<string[]>([]);

    const [selectedBookId, setSelectedBookId] =
        useState<string | null>(null);

    const [editingBook, setEditingBook] =
    useState<CatalogBook | null>(null);

    const [editFeedback, setEditFeedback] =
        useState('');

    const [archiveTargets, setArchiveTargets] =
        useState<CatalogBook[]>([]);

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    /* ========================================
       SHARED BOOK AVAILABILITY
    ======================================== */

    function getStatus(book: CatalogBook): string {

        if (loadError) return 'Unknown';

        return getEffectiveBookStatus(
            book,
            reservedBookIds,
            borrowedBookIds
        );
    }

    /* ========================================
       LIVE SEARCH AND ALPHABETICAL SORTING
    ======================================== */

    const term =
        searchQuery.trim().toLowerCase();

    const filteredBooks = bookCatalog

        .filter((book) => {

            const fields = [
                book.title,
                book.author,
                book.id,
                book.category,
                book.callNumber,
                book.shelfLocation
            ];

            return (
                !term ||
                fields.some((value) =>
                    String(value ?? '')
                        .toLowerCase()
                        .includes(term)
                )
            );
        })

        .sort((first, second) =>
            first.title.localeCompare(second.title)
        );

    /* ========================================
       ROW SELECTION
    ======================================== */

    const allSelected =
        filteredBooks.length > 0 &&
        filteredBooks.every((book) =>
            selectedIds.includes(book.id)
        );

    function toggleSelection(bookId: string) {

        setSelectedIds((current) =>

            current.includes(bookId)

                ? current.filter(
                    (id) => id !== bookId
                )

                : [...current, bookId]
        );
    }

    function toggleAll() {

        const visibleIds = filteredBooks.map(
            (book) => book.id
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
       BOOK DETAILS MODAL
    ======================================== */

    const selectedBook = bookCatalog.find(
        (book) => book.id === selectedBookId
    );

    useEffect(() => {

        const dialog = dialogRef.current;

        if (selectedBookId && dialog && !dialog.open) {
            dialog.showModal();
        }

    }, [selectedBookId]);

    function closeDetails() {

        dialogRef.current?.close();
    }

    /* ========================================
    OPEN ARCHIVE CONFIRMATION
    ======================================== */

    function openArchiveDialog(
        bookIds: readonly string[]
    ) {

        const targets = bookCatalog.filter(
            (book) => bookIds.includes(book.id)
        );

        if (targets.length === 0) {
            return;
        }

        setEditFeedback('');

        setArchiveTargets(targets);
    }

    
    /* ========================================
    CONFIRM SINGLE OR BULK ARCHIVING
    ======================================== */

    function handleArchiveBooks(
        reason: ArchiveReason
    ) {

        const bookIds = archiveTargets.map(
            (book) => book.id
        );

        const result = archiveBooks(

            bookIds,

            {
                reservedBookIds,
                borrowedBookIds,
                loadError
            },

            reason

        );

        if (result.success) {

            setSelectedIds((current) =>

                current.filter(
                    (id) => !bookIds.includes(id)
                )

            );

            setEditFeedback(result.message);
        }

        return result;
    }


    function renderActions(book: CatalogBook) {

        return (

            <div className="bm-actions">

                <button
                    type="button"
                    className="bm-action bm-edit"
                    aria-label={`Edit ${book.title}`}
                    title="Edit book"
                    onClick={() => {

                        setEditFeedback('');

                        setEditingBook(book);

                    }}
                >
                    <Pencil size={14} />
                </button>

                <button
                    type="button"
                    className="bm-action bm-archive"
                    aria-label={`Archive ${book.title}`}
                    title="Archive book"
                    onClick={() =>
                        openArchiveDialog([book.id])
                    }
                >
                    <Archive size={14} />
                </button>

            </div>
        );
    }

    return (

        <div className="bm-page">

{editFeedback && (

        <div
            className="bm-edit-success"
            role="status"
        >

            <span>{editFeedback}</span>

            <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setEditFeedback('')}
            >

                <X size={17} />

            </button>

        </div>

    )}

            <section className="bm-panel">

                {/* ========================================
                    ALL BOOKS HEADER
                ======================================== */}

                <div className="bm-heading">

                    <h2>All Books</h2>

                    <input
                        type="search"
                        id="bm-search"
                        name="book-inventory-search"
                        className="bm-search"
                        placeholder="Search by name or id"
                        aria-label="Search books by name or ID"
                        value={searchQuery}
                        onChange={(event) =>
                            onSearchChange(event.target.value)
                        }
                    />

                </div>

                {/* ========================================
                    SORTING BUTTONS
                ======================================== */}

                <div className="bm-sort">

                    <span className="bm-sort-label">
                        Sort by:
                    </span>

                    <button
                        type="button"
                        className="bm-sort-button is-active"
                        aria-pressed={true}
                    >
                        Alphabetical (Title A–Z)
                    </button>

                    <button
                        type="button"
                        className="bm-sort-button"
                        title="Book views are not yet recorded"
                        disabled
                    >
                        Most Viewed (High to Low)
                    </button>

                    <button
                        type="button"
                        className="bm-sort-button"
                        title="Upload dates are not yet recorded"
                        disabled
                    >
                        Upload Date (Newest first)
                    </button>

                </div>

                <div className="bm-sort-note">

                    <span>
                        Sorted alphabetically by title
                    </span>

                    {selectedIds.length > 0 && (

                        <div className="bm-selection-actions">

                            <span className="bm-selected-count">

                                {selectedIds.length} selected

                            </span>

                            <button
                                type="button"
                                className="bm-clear-selection"
                                onClick={() => setSelectedIds([])}
                            >

                                Clear

                            </button>

                            <button
                                type="button"
                                className="bm-bulk-archive"
                                onClick={() =>
                                    openArchiveDialog(selectedIds)
                                }
                            >

                                <Archive size={14} />

                                Archive Selected

                            </button>

                        </div>

                    )}

                </div>

                {/* ========================================
                    EMPTY SEARCH RESULTS
                ======================================== */}

                {filteredBooks.length === 0 ? (

                    <div className="bm-empty">

                        <Search
                            size={35}
                            strokeWidth={1.5}
                        />

                        <h3>No matching books</h3>

                        <p>Try another title or book ID.</p>

                        <button
                            type="button"
                            className="lu-outline-button"
                            onClick={() => onSearchChange('')}
                        >
                            Clear Search
                        </button>

                    </div>

                ) : (

                    <>

                        {/* ========================================
                            DESKTOP BOOK TABLE
                        ======================================== */}

                        <div className="bm-table-wrapper">

                            <table className="bm-table">

                                <thead>

                                    <tr>

                                        <th scope="col">

                                            <input
                                                type="checkbox"
                                                checked={allSelected}
                                                onChange={toggleAll}
                                                aria-label="Select all visible books"
                                            />

                                        </th>

                                        <th scope="col">No.</th>
                                        <th scope="col">Title</th>
                                        <th scope="col">Author</th>
                                        <th scope="col">Book ID</th>
                                        <th scope="col">Subject</th>
                                        <th scope="col">Views</th>
                                        <th scope="col">Upload Date</th>
                                        <th scope="col">Action</th>

                                    </tr>

                                </thead>

                                <tbody>

                                    {filteredBooks.map(
                                        (book, index) => (

                                            <tr
                                                key={book.id}
                                                className={
                                                    selectedIds.includes(book.id)
                                                        ? 'is-selected'
                                                        : ''
                                                }
                                            >

                                                <td>

                                                    <input
                                                        type="checkbox"
                                                        checked={
                                                            selectedIds.includes(book.id)
                                                        }
                                                        onChange={() =>
                                                            toggleSelection(book.id)
                                                        }
                                                        aria-label={`Select ${book.title}`}
                                                    />

                                                </td>

                                                <td>{index + 1}</td>

                                                <td>

                                                    <button
                                                        type="button"
                                                        className="bm-title-button"
                                                        onClick={() =>
                                                            setSelectedBookId(book.id)
                                                        }
                                                    >

                                                        <BookInitial book={book} />

                                                        <span>
                                                            {book.title}
                                                        </span>

                                                    </button>

                                                </td>

                                                <td>{book.author}</td>

                                                <td>{book.id}</td>

                                                <td>{book.category}</td>

                                                <td>—</td>

                                                <td>—</td>

                                                <td>

                                                    {renderActions(book)}

                                                </td>

                                            </tr>

                                        )
                                    )}

                                </tbody>

                            </table>

                        </div>

                        {/* ========================================
                            MOBILE BOOK LIST
                        ======================================== */}

                        <div className="bm-mobile-list">

                            {filteredBooks.map((book) => (

                                <article
                                    key={book.id}
                                    className={`bm-mobile-record ${
                                        selectedIds.includes(book.id)
                                            ? 'is-selected'
                                            : ''
                                    }`}
                                >

                                    <input
                                        type="checkbox"
                                        checked={
                                            selectedIds.includes(book.id)
                                        }
                                        onChange={() =>
                                            toggleSelection(book.id)
                                        }
                                        aria-label={`Select ${book.title}`}
                                    />

                                    <BookInitial book={book} />

                                    <div className="bm-mobile-info">

                                        <button
                                            type="button"
                                            className="bm-mobile-title"
                                            onClick={() =>
                                                setSelectedBookId(book.id)
                                            }
                                        >
                                            {book.title}
                                        </button>

                                        <p>{book.author}</p>

                                        <p>{book.id}</p>

                                        <p>{book.category}</p>

                                        <p>{book.format}</p>

                                        <span
                                            className={`lu-book-status status-${
                                                getStatus(book)
                                                    .toLowerCase()
                                                    .replace(/\s+/g, '-')
                                            }`}
                                        >
                                            {getStatus(book)}
                                        </span>

                                        {renderActions(book)}

                                    </div>

                                </article>

                            ))}

                        </div>

                    </>

                )}

            </section>

            {/* ========================================
                BOOK DETAILS MODAL
            ======================================== */}

            <dialog
                ref={dialogRef}
                className="bm-dialog"
                aria-labelledby="bm-dialog-title"
                onClose={() => setSelectedBookId(null)}
            >

                {selectedBook && (

                    <div className="bm-dialog-content">

                        <div className="bm-dialog-heading">

                            <h2 id="bm-dialog-title">
                                Book Details
                            </h2>

                            <button
                                type="button"
                                className="bm-close"
                                aria-label="Close book details"
                                onClick={closeDetails}
                            >
                                <X size={20} />
                            </button>

                        </div>

                        <div className="bm-dialog-book">

                            <BookInitial book={selectedBook} />

                            <div>

                                <h3>{selectedBook.title}</h3>

                                <p>{selectedBook.author}</p>

                                <span
                                    className={`lu-book-status status-${
                                        getStatus(selectedBook)
                                            .toLowerCase()
                                            .replace(/\s+/g, '-')
                                    }`}
                                >
                                    {getStatus(selectedBook)}
                                </span>

                            </div>

                        </div>

                        <dl className="bm-metadata">

                            {[
                                ['Book ID', selectedBook.id],
                                ['Subject', selectedBook.category],
                                ['Format', selectedBook.format],
                                ['Publication Year', selectedBook.year ?? 'Not recorded'],
                                ['Call Number', selectedBook.callNumber],
                                ['Shelf Location', selectedBook.shelfLocation],
                                ['Views', 'Not recorded'],
                                ['Upload Date', 'Not recorded']

                            ].map(([label, value]) => (

                                <div key={label}>

                                    <dt>{label}</dt>

                                    <dd>{value}</dd>

                                </div>

                            ))}

                        </dl>

                        <button
                            type="button"
                            className="lu-outline-button"
                            onClick={closeDetails}
                        >
                            Close
                        </button>

                    </div>

                )}

            </dialog>

            {/* ========================================
                EDIT BOOK MODAL
            ======================================== */}

            {editingBook && (

                <EditBookDialog

                    key={editingBook.id}

                    book={editingBook}

                    onClose={() =>
                        setEditingBook(null)
                    }

                    onSaved={(message) =>
                        setEditFeedback(message)
                    }

                />

            )}

            {/* ========================================
                ARCHIVE CONFIRMATION MODAL
            ======================================== */}

            {archiveTargets.length > 0 && (

                <ArchiveBookDialog

                    books={archiveTargets}

                    onClose={() =>
                        setArchiveTargets([])
                    }

                    onConfirm={handleArchiveBooks}

                />

            )}

        </div>
    );
}
