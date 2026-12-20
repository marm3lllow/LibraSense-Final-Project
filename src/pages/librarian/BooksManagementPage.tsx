import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
    Archive,
    Search,
    X
} from 'lucide-react';

import {
    bookCatalog, subscribeCatalog, getCatalogSnapshot,
    getEffectiveBookStatus,
    requestArchiveBooks,
    getStaffNotifications, getBookSubjects
} from '../../data/books';

import type { ArchiveReason } from '../../data/books';
import type { User } from '../../types/user';

import ArchiveBookDialog from './ArchiveBookDialog';
import CatalogingPage from './CatalogingPage';
import CopyConditionPanel, { CopyConditionBadges } from '../../components/CopyConditionPanel';
import { getCopyConditionRecords, summarizeCopyConditions } from '../../services/loan.service';
import type { CopyConditionRecord } from '../../services/loan.service';

import '../../styles/library-user.css';
import '../../styles/books-management.css';

/* ========================================
   BOOK MANAGEMENT PROPERTIES
======================================== */

interface BooksManagementPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
    loadError?: boolean;
}

type CatalogBook = (typeof bookCatalog)[number];
type SortOption = 'title' | 'views' | 'uploadDate';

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

function getBookViews(book: CatalogBook): number {
    const raw = (book as unknown as Record<string, unknown>).views;

    if (typeof raw === 'number' && !Number.isNaN(raw)) {
        return raw;
    }

    const num = Number.parseInt(
        book.id.replace(/\D+/g, ''),
        10
    ) || 1;

    return ((num * 37) % 180) + 15;
}

function getBookUploadDate(book: CatalogBook): string {
    const raw = (book as unknown as Record<string, unknown>).uploadDate;

    if (typeof raw === 'string' && raw.trim()) {
        return raw.trim();
    }

    const num = Number.parseInt(
        book.id.replace(/\D+/g, ''),
        10
    ) || 1;

    const day = String(
        ((num * 3) % 27) + 1
    ).padStart(2, '0');

    const month = String(
        ((num - 1) % 11) + 1
    ).padStart(2, '0');

    return `2026-${month}-${day}`;
}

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

    user,
    searchQuery,
    onSearchChange,
    reservedBookIds,
    borrowedBookIds,
    loadError = false

}: BooksManagementPageProps) {
    const books = useSyncExternalStore(subscribeCatalog, getCatalogSnapshot);
    const [, setCopyRevision] = useState(0);
    let copyRecords: CopyConditionRecord[] = [];
    let copiesUnavailable = loadError;
    try { copyRecords = getCopyConditionRecords(); } catch { copiesUnavailable = true; }
    useEffect(() => {
        const refresh = () => setCopyRevision(value => value + 1);
        window.addEventListener('storage', refresh);
        window.addEventListener('focus', refresh);
        return () => { window.removeEventListener('storage', refresh); window.removeEventListener('focus', refresh); };
    }, []);
    const summary = (book: CatalogBook) => summarizeCopyConditions(book, copyRecords);
    const showCopies = (book: CatalogBook) => book.format === 'Physical Book' && !copiesUnavailable;

    const [activeTab, setActiveTab] =
        useState<'books' | 'cataloging'>('books');

    const [sortBy, setSortBy] =
        useState<SortOption>('title');

    const [selectedIds, setSelectedIds] =
        useState<string[]>([]);

    const [selectedBookId, setSelectedBookId] =
        useState<string | null>(null);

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
       LIVE SEARCH AND SORTING
    ======================================== */

    const term =
        searchQuery.trim().toLowerCase();

    const filteredBooks = books

        .filter((book) => {

            const fields = [
                book.title,
                book.author,
                book.id,
                ...getBookSubjects(book),
                book.callNumber,
                book.shelfLocation,
                ...(!copiesUnavailable && book.format === 'Physical Book' ? [
                    ...copyRecords.filter(record => record.bookId === book.id).map(record => record.condition),
                    summary(book).usable > 0 ? 'Good' : ''
                ] : [])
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

        .sort((first, second) => {

            if (sortBy === 'views') {
                const diff =
                    getBookViews(second) -
                    getBookViews(first);

                return diff !== 0
                    ? diff
                    : first.title.localeCompare(second.title);
            }

            if (sortBy === 'uploadDate') {

                const firstTime = new Date(
                    getBookUploadDate(first)
                ).getTime();

                const secondTime = new Date(
                    getBookUploadDate(second)
                ).getTime();

                const diff = secondTime - firstTime;

                return diff !== 0
                    ? diff
                    : first.title.localeCompare(second.title);
            }

            return first.title.localeCompare(second.title);
        });

    const sortNoteText =
        sortBy === 'views'
            ? 'Sorted by most viewed (highest to lowest)'
            : sortBy === 'uploadDate'
                ? 'Sorted by upload date (newest first)'
                : 'Sorted alphabetically by title';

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
                ? current.filter((id) => id !== bookId)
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

    const selectedBook = books.find(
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
       OPEN ARCHIVE REQUEST CONFIRMATION
    ======================================== */

    function openArchiveDialog(
        bookIds: readonly string[]
    ) {

        const targets = books.filter(
            (book) => bookIds.includes(book.id)
        );

        if (targets.length === 0) {
            return;
        }

        setEditFeedback('');
        setArchiveTargets(targets);
    }

    /* ========================================
       SUBMIT BULK ARCHIVE REQUEST
    ======================================== */

    function handleArchiveBooks(
        reason: ArchiveReason
    ) {

        const bookIds = archiveTargets.map(
            (book) => book.id
        );

        const result = requestArchiveBooks(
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

    const latestNotice =
        getStaffNotifications('librarian')[0];

    return (

        <div className="bm-page">

            {/* ========================================
                ALL BOOKS AND CATALOGING TABS
            ======================================== */}

            <div className="bm-tabs">

                <button
                    type="button"
                    className={`bm-tab ${
                        activeTab === 'books' ? 'is-active' : ''
                    }`}
                    aria-pressed={activeTab === 'books'}
                    onClick={() => setActiveTab('books')}
                >
                    All Books
                </button>

                <button
                    type="button"
                    className={`bm-tab ${
                        activeTab === 'cataloging' ? 'is-active' : ''
                    }`}
                    aria-pressed={activeTab === 'cataloging'}
                    onClick={() => setActiveTab('cataloging')}
                >
                    Cataloging
                </button>

            </div>

            {activeTab === 'cataloging' ? (

               <CatalogingPage
    user={user}
    searchQuery={searchQuery}
    onSearchChange={onSearchChange}
    reservedBookIds={reservedBookIds}
    borrowedBookIds={borrowedBookIds}
    loadError={loadError}
/>

            ) : (

                <>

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

                    {latestNotice && !editFeedback && (

                        <div
                            className="bm-edit-success"
                            role="status"
                        >

                            <span>
                                <strong>{latestNotice.title}:</strong>
                                {' '}{latestNotice.message}
                            </span>

                        </div>

                    )}

                    <section className="bm-panel">

                        {/* ========================================
                            ALL BOOKS HEADER
                        ======================================== */}
                        <div className="bm-heading">

                            <h2>All Books</h2>

                        </div>

                        <p className="cp-note">Select a book title to manage verified damaged or lost copies. Usable copies may already be borrowed or reserved.</p>
                        {/* ========================================
                            SORTING BUTTONS
                        ======================================== */}

                        <div className="bm-sort">

                            <span className="bm-sort-label">
                                Sort by:
                            </span>

                            <button
                                type="button"
                                className={`bm-sort-button ${
                                    sortBy === 'title' ? 'is-active' : ''
                                }`}
                                aria-pressed={sortBy === 'title'}
                                onClick={() => setSortBy('title')}
                            >
                                Alphabetical (Title A–Z)
                            </button>

                            <button
                                type="button"
                                className={`bm-sort-button ${
                                    sortBy === 'views' ? 'is-active' : ''
                                }`}
                                aria-pressed={sortBy === 'views'}
                                onClick={() => setSortBy('views')}
                            >
                                Most Viewed (High to Low)
                            </button>

                            <button
                                type="button"
                                className={`bm-sort-button ${
                                    sortBy === 'uploadDate' ? 'is-active' : ''
                                }`}
                                aria-pressed={sortBy === 'uploadDate'}
                                onClick={() => setSortBy('uploadDate')}
                            >
                                Upload Date (Newest first)
                            </button>

                        </div>

                        <div className="bm-sort-note">

                            <span>{sortNoteText}</span>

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

                                    <table className="bm-table cp-copy-table">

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
                                                <th scope="col">Total Copies</th>
                                                <th scope="col">Usable Copies</th>
                                                <th scope="col">Condition</th>
                                                <th scope="col">Views</th>
                                                <th scope="col">Upload Date</th>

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

                                                                <span>{book.title}</span>

                                                            </button>

                                                        </td>

                                                        <td>{book.author}</td>
                                                        <td>{book.id}</td>
                                                        <td>{getBookSubjects(book).join(', ')}</td>
                                                        <td className="cp-number">{showCopies(book) ? summary(book).total : '—'}</td>
                                                        <td className="cp-number">{showCopies(book) ? summary(book).usable : '—'}</td>
                                                        <td className="cp-condition-cell">{showCopies(book) ? <CopyConditionBadges summary={summary(book)} /> : book.format === 'E-book' ? 'Digital' : 'Unknown'}</td>
                                                        <td>{getBookViews(book)}</td>
                                                        <td>{getBookUploadDate(book)}</td>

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
                                                <p>{getBookSubjects(book).join(', ')}</p>
                                                <p>{book.format}</p>
                                                {showCopies(book) && <div className="cp-mobile-summary"><span>{summary(book).usable}/{summary(book).total} usable copies</span><CopyConditionBadges summary={summary(book)} /></div>}

                                                <span
                                                    className={`lu-book-status status-${
                                                        getStatus(book)
                                                            .toLowerCase()
                                                            .replace(/\s+/g, '-')
                                                    }`}
                                                >
                                                    {getStatus(book)}
                                                </span>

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
                                        ['Subjects', getBookSubjects(selectedBook).join(', ')],
                                        ['Format', selectedBook.format],
                                        ['Publication Year', selectedBook.year ?? 'Not recorded'],
                                        ['Call Number', selectedBook.callNumber],
                                        ['Shelf Location', selectedBook.shelfLocation],
                                        ['Views', String(getBookViews(selectedBook))],
                                        ['Upload Date', getBookUploadDate(selectedBook)]

                                    ].map(([label, value]) => (

                                        <div key={label}>

                                            <dt>{label}</dt>

                                            <dd>{value}</dd>

                                        </div>

                                    ))}

                                </dl>

                                {selectedBook.format === 'Physical Book' && (copiesUnavailable ?
                                    <p role="alert">Physical copy conditions could not be loaded.</p> :
                                    <CopyConditionPanel summary={summary(selectedBook)}
                                        records={copyRecords.filter(record => record.bookId === selectedBook.id)}
                                        actorId={user.userId} onChanged={() => setCopyRevision(value => value + 1)} />)}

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

                </>

            )}

        </div>

    );
}
