import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
    LibraryBig, CheckCircle, ClipboardCheck, BookOpen,
    Pencil, Search, X, Save, Sparkles, AlertCircle
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Book } from '../../data/books';

import {
    bookCategories, subscribeCatalog, getCatalogSnapshot
} from '../../data/books';

import { isAuthorizedLibrarian } from '../../services/auth.service';

import {
    getCatalogDraft, getCatalogStatus,
    suggestCatalogMetadata, saveCatalogMetadata
} from '../../services/cataloging.service';

import type {
    CatalogDraft, CatalogStatus
} from '../../services/cataloging.service';

import '../../styles/cataloging.css';

interface CatalogingPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
}

const filters = [
    'All', 'Cataloged', 'Needs Review', 'Uncataloged'
] as const;

type CatalogFilter = (typeof filters)[number];

const metadataFields: {
    key: keyof CatalogDraft;
    label: string;
    placeholder: string;
}[] = [
    { key: 'title', label: 'Book Title *', placeholder: 'Enter book title' },
    { key: 'author', label: 'Author', placeholder: 'Enter author name' },
    { key: 'publisher', label: 'Publisher', placeholder: 'Enter publisher' },
    { key: 'edition', label: 'Edition', placeholder: 'e.g. 2nd Edition' },
    { key: 'isbn', label: 'ISBN', placeholder: 'ISBN-10 or ISBN-13' },
    { key: 'year', label: 'Publication Year', placeholder: 'e.g. 2024' },
    { key: 'callNumber', label: 'Call Number', placeholder: 'e.g. QA76.5' },
    { key: 'shelfLocation', label: 'Shelf Location', placeholder: 'Enter shelf location' }
];

function displayValue(value?: string): string {
    return value?.trim() || '—';
}

function statusClass(status: CatalogStatus): string {
    return status.toLowerCase().replace(/\s+/g, '-');
}

export default function CatalogingPage({
    user, searchQuery, onSearchChange
}: CatalogingPageProps) {

    const books = useSyncExternalStore(subscribeCatalog, getCatalogSnapshot);

    const canVerify = isAuthorizedLibrarian(user.userId);

    const [filter, setFilter] = useState<CatalogFilter>('All');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draft, setDraft] = useState<CatalogDraft | null>(null);

    const [feedback, setFeedback] = useState('');
    const [error, setError] = useState('');
    const [suggestion, setSuggestion] = useState('');

    const editorRef = useRef<HTMLDialogElement>(null);

    // Open catalog metadata modal
    useEffect(() => {
        const dialog = editorRef.current;

        if (editingId && dialog && !dialog.open) {
            dialog.showModal();
        }
    }, [editingId]);

    // Dynamic catalog records
    const records = books.map((book) => ({
        book,
        status: getCatalogStatus(book)
    }));

    // Dynamic statistics
    const statistics = [
        {
            label: 'Total Records',
            value: records.length,
            icon: LibraryBig
        },
        {
            label: 'Cataloged',
            value: records.filter((record) =>
                record.status === 'Cataloged').length,
            icon: CheckCircle
        },
        {
            label: 'Needs Review',
            value: records.filter((record) =>
                record.status === 'Needs Review').length,
            icon: ClipboardCheck
        },
        {
            label: 'Uncataloged',
            value: records.filter((record) =>
                record.status === 'Uncataloged').length,
            icon: BookOpen
        }
    ];

    // Search and filtering
    const query = searchQuery.trim().toLowerCase();

    const filteredRecords = records.filter(({ book, status }) => {
        const matchesSearch = [
            book.title, book.author, book.publisher ?? '',
            book.isbn ?? '', book.callNumber, book.category, book.id
        ].some((value) => value.toLowerCase().includes(query));

        return matchesSearch && (filter === 'All' || status === filter);
    });

    const editingBook = books.find((book) => book.id === editingId);

    // Open metadata editor
    function openEditor(book: Book) {
        setEditingId(book.id);
        setDraft(getCatalogDraft(book));
        setError('');
        setFeedback('');
        setSuggestion('');
    }

    function closeEditor() {
        setEditingId(null);
        setDraft(null);
        setError('');
        setSuggestion('');
    }

    function updateDraft(key: keyof CatalogDraft, value: string) {
        setDraft((current) => current
            ? { ...current, [key]: value }
            : null
        );

        setError('');
        setSuggestion('');
    }

    // Smart metadata assistance
    function handleSuggestion() {
        if (!editingId || !draft) return;

        const result = suggestCatalogMetadata(editingId, draft);

        setDraft(result.draft);
        setSuggestion(result.message);
        setError('');
    }

    // Save draft or verify metadata
    function handleSave(verify = false) {
        if (!editingId || !draft) return;

        if (verify && !window.confirm(
            'Confirm that you have reviewed and verified this book metadata?'
        )) return;

        const result = saveCatalogMetadata(
            user.userId, editingId, draft, verify
        );

        if (!result.success) {
            setError(result.message);
            return;
        }

        closeEditor();
        setFeedback(result.message);
    }

    return (
        <div className="cat-page">

            {/* Success message */}
            {feedback && (
                <div className="cat-feedback" role="status">
                    <CheckCircle size={18} />
                    {feedback}
                </div>
            )}

            {/* Statistics */}
            <section className="cat-statistics" aria-label="Catalog statistics">
                {statistics.map((stat) => {
                    const Icon = stat.icon;

                    return (
                        <article className="cat-stat-card" key={stat.label}>
                            <div className="cat-stat-icon">
                                <Icon size={22} strokeWidth={1.8} />
                            </div>

                            <div className="cat-stat-info">
                                <strong>{stat.value}</strong>
                                <span>{stat.label}</span>
                            </div>
                        </article>
                    );
                })}
            </section>

            {/* Catalog metadata modal */}
            {editingBook && draft && (
                <dialog
                    ref={editorRef}
                    className="cat-panel cat-editor cat-modal"
                    aria-labelledby="cat-editor-title"
                    onCancel={(event) => {
                        event.preventDefault();
                        closeEditor();
                    }}
                >

                    <div className="cat-heading">
                        <div>
                            <h2 id="cat-editor-title">Edit Catalog Record</h2>
                            <p>{editingBook.id} — {editingBook.title}</p>
                        </div>

                        <button type="button" className="cat-icon-button"
                            aria-label="Close catalog editor"
                            onClick={closeEditor}>
                            <X size={20} />
                        </button>
                    </div>

                    <div className="cat-assistance">
                        <Sparkles size={21} />

                        <div>
                            <strong>Smart Cataloging Assistance</strong>
                            <p>Check ISBN, normalize metadata and identify missing information.</p>
                        </div>

                        <button type="button" className="cat-outline-button"
                            onClick={handleSuggestion}>
                            <Sparkles size={15} />
                            Suggest Metadata
                        </button>
                    </div>

                    {suggestion && (
                        <div className="cat-suggestion" role="status">
                            {suggestion}
                        </div>
                    )}

                    <form onSubmit={(event) => {
                        event.preventDefault();
                        handleSave(false);
                    }}>

                        <div className="cat-form-grid">

                            <label>
                                Book ID
                                <input value={editingBook.id} readOnly />
                            </label>

                            <label>
                                Resource Type
                                <input value={editingBook.format} readOnly />
                            </label>

                            {metadataFields.map((field) => (
                                <label key={field.key}
                                    className={field.key === 'title' ? 'cat-full-field' : ''}>

                                    {field.label}

                                    <input
                                        type={field.key === 'year' ? 'number' : 'text'}
                                        value={draft[field.key]}
                                        placeholder={field.placeholder}
                                        required={field.key === 'title'}
                                        min={field.key === 'year' ? 1 : undefined}
                                        max={field.key === 'year' ? 9999 : undefined}
                                        step={field.key === 'year' ? 1 : undefined}
                                        maxLength={field.key === 'year' ? undefined : 250}
                                        onChange={(event) =>
                                            updateDraft(field.key, event.target.value)
                                        }
                                    />
                                </label>
                            ))}

                            <label className="cat-full-field">
                                Subject *

                                <select value={draft.category} required
                                    onChange={(event) =>
                                        updateDraft('category', event.target.value)
                                    }>
                                    {bookCategories.map((category) => (
                                        <option key={category} value={category}>
                                            {category}
                                        </option>
                                    ))}
                                </select>
                            </label>

                        </div>

                        {error && (
                            <div className="cat-error" role="alert">
                                <AlertCircle size={18} />
                                {error}
                            </div>
                        )}

                        {!canVerify && (
                            <p className="cat-permission-note">
                                Library Staff may prepare catalog metadata.
                                Final verification is performed by the Librarian.
                            </p>
                        )}

                        <div className="cat-editor-actions">

                            <button type="button" className="cat-outline-button"
                                onClick={closeEditor}>
                                Cancel
                            </button>

                            <button type="submit" className="cat-outline-button">
                                <Save size={16} />
                                Save Draft
                            </button>

                            {canVerify && (
                                <button type="button" className="cat-primary-button"
                                    onClick={() => handleSave(true)}>
                                    <CheckCircle size={16} />
                                    Verify &amp; Save
                                </button>
                            )}

                        </div>
                    </form>
                </dialog>
            )}

            {/* Catalog records */}
            <section className="cat-panel">

                <div className="cat-heading">
                    <h2>Catalog Records</h2>

                    <div className="cat-search">
                        <Search size={17} />

                        <input type="search"
                            placeholder="Search by title, ISBN or call number"
                            aria-label="Search catalog records"
                            value={searchQuery}
                            onChange={(event) =>
                                onSearchChange(event.target.value)
                            }
                        />
                    </div>
                </div>

                {/* Status filters */}
                <div className="cat-filters">
                    {filters.map((item) => (
                        <button type="button" key={item}
                            className={`cat-filter ${filter === item ? 'is-active' : ''}`}
                            aria-pressed={filter === item}
                            onClick={() => setFilter(item)}>
                            {item}
                        </button>
                    ))}
                </div>

                <p className="cat-record-count">
                    {filteredRecords.length} of {records.length} records found
                </p>

                {/* Records table */}
                <div className="cat-table-wrapper">
                    <table className="cat-table">
                        <thead>
                            <tr>
                                <th>Title</th>
                                <th>Author</th>
                                <th>Publisher</th>
                                <th>Edition</th>
                                <th>Call Number</th>
                                <th>ISBN</th>
                                <th>Subject</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredRecords.map(({ book, status }) => (
                                <tr key={book.id}>

                                    <td>
                                        <div className="cat-book">
                                            <div className="cat-book-avatar">
                                                {book.title.charAt(0).toUpperCase()}
                                            </div>

                                            <div>
                                                <strong>{book.title}</strong>
                                                <small>{book.id}</small>
                                            </div>
                                        </div>
                                    </td>

                                    <td>{displayValue(book.author)}</td>
                                    <td>{displayValue(book.publisher)}</td>
                                    <td>{displayValue(book.edition)}</td>
                                    <td>{displayValue(book.callNumber)}</td>
                                    <td>{displayValue(book.isbn)}</td>
                                    <td>{book.category}</td>

                                    <td>
                                        <span className={`cat-status ${statusClass(status)}`}>
                                            {status}
                                        </span>
                                    </td>

                                    <td>
                                        <button type="button" className="cat-icon-button"
                                            title="Edit catalog record"
                                            aria-label={`Edit ${book.title}`}
                                            onClick={() => openEditor(book)}>
                                            <Pencil size={16} />
                                        </button>
                                    </td>

                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {filteredRecords.length === 0 && (
                        <div className="cat-empty">
                            <LibraryBig size={38} strokeWidth={1.5} />
                            <h3>No catalog records found</h3>
                            <p>Try another search or catalog status.</p>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}