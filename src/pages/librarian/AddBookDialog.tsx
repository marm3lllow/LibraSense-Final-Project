import { useEffect, useRef, useState } from 'react';
import { BookPlus, X, CheckCircle, AlertCircle, Save } from 'lucide-react';
import type { User } from '../../types/user';
import type { Book, BookFormat } from '../../data/books';
import { addCatalogBook, bookCategories, additionalSubjectCategories
} from '../../data/books';
import { isAuthorizedLibrarian } from '../../services/auth.service';
import { saveBookAttachments, deleteBookAttachments } from '../../services/book-attachments';

interface AddBookDialogProps {
    user: User;
    onClose: () => void;
    onSaved: (message: string) => void;
}

const roomUseCategories = ['Filipiniana', 'Fiction and Novels', 'Reference Materials'];

const initialFields = {
    title: '', author: '', category: '', year: '', publisher: '',
    edition: '', isbn: '', callNumber: '', shelfLocation: '', description: '',
    totalCopies: '1'
};

function validISBN(value: string): boolean {
    if (!value) return true;
    if (/^\d{9}[\dX]$/.test(value)) {
        return [...value].reduce((sum, char, i) =>
            sum + (char === 'X' ? 10 : Number(char)) * (10 - i), 0) % 11 === 0;
    }
    if (/^\d{13}$/.test(value)) {
        return [...value].reduce((sum, char, i) =>
            sum + Number(char) * (i % 2 === 0 ? 1 : 3), 0) % 10 === 0;
    }
    return false;
}

export default function AddBookDialog({ user, onClose, onSaved }: AddBookDialogProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [id] = useState(() => 'BOOK-NEW-' + crypto.randomUUID().toUpperCase());
    const [fields, setFields] = useState(initialFields);
    const [additionalSubjects, setAdditionalSubjects] = useState<string[]>([]);

    function toggleSubject(subject: string) {
        setAdditionalSubjects((current) => current.includes(subject)
            ? current.filter((item) => item !== subject)
            : [...current, subject]
        );
        setError('');
    }
    const [format, setFormat] = useState<BookFormat>('Physical Book');
    const [document, setDocument] = useState<File>();
    const [cover, setCover] = useState<File>();
    const [error, setError] = useState('');
    const [confirming, setConfirming] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (dialog.current && !dialog.current.open) dialog.current.showModal();
    }, []);

    function update(key: keyof typeof fields, value: string) {
        setFields((previous) => ({ ...previous, [key]: value }));
        if (key === 'category') {
            setAdditionalSubjects((current) => current.filter((subject) => subject !== value));
        }
        setError('');
    }

    const online = format === 'E-book';
    const roomUse = roomUseCategories.includes(fields.category);

    function validate(): string {
        if (!isAuthorizedLibrarian(user.userId)) return 'Only authorized librarians may add books.';
        if (!fields.title.trim() || !fields.author.trim()) return 'Enter the title and author.';
        if (!bookCategories.includes(fields.category)) return 'Select a category.';
        if (fields.category === 'E-Book' && !online) return 'Select E-book as the resource type.';
        if (fields.year && (!Number.isInteger(Number(fields.year)) ||
            Number(fields.year) < 1 || Number(fields.year) > new Date().getFullYear())) {
            return 'Enter a valid publication year.';
        }
        if (!validISBN(fields.isbn.replace(/[\s-]/g, '').toUpperCase())) {
            return 'Enter a valid ISBN-10 or ISBN-13, or leave it blank if not available.';
        }
        if (!online && (!fields.callNumber.trim() || !fields.shelfLocation.trim())) {
            return 'Enter a call number and shelf location for the physical book.';
        }
                if (!online && (
            !Number.isSafeInteger(Number(fields.totalCopies)) ||
            Number(fields.totalCopies) < 1
        )) {
            return 'Enter a valid number of physical copies (at least 1).';
        }
        if (online && !document) return 'Choose a PDF or EPUB file for the E-book.';
        if (document && (!/\.(pdf|epub)$/i.test(document.name) ||
            document.size > 25 * 1024 * 1024 || document.size === 0)) {
            return 'Choose a non-empty PDF or EPUB file up to 25 MB.';
        }
        if (cover && (!/\.(png|jpe?g|webp)$/i.test(cover.name) ||
            cover.size > 5 * 1024 * 1024 || cover.size === 0)) {
            return 'Choose a PNG, JPG or WEBP cover image up to 5 MB.';
        }
        return '';
    }

    function review() {
        const issue = validate();
        setError(issue);
        if (!issue) setConfirming(true);
    }

    async function save() {
        if (saving) return;
        const issue = validate();
        if (issue) { setError(issue); setConfirming(false); return; }

        const book: Book = {
            id,
            title: fields.title.trim(),
            author: fields.author.trim(),
            category: fields.category,
            additionalSubjects: additionalSubjects.filter((subject) => subject !== fields.category),
            year: fields.year ? Number(fields.year) : null,
            format,
            totalCopies: online ? undefined : Number(fields.totalCopies),
            status: online ? 'Online' : 'Available',
            callNumber: fields.callNumber.trim() || 'Not assigned',
            shelfLocation: online ? 'E-resource' : fields.shelfLocation.trim(),
            color: 'blue',
            publisher: fields.publisher.trim(),
            edition: fields.edition.trim(),
            isbn: fields.isbn.trim(),
            description: fields.description.trim(),
            fileName: online ? document?.name : undefined,
            coverFileName: cover?.name,
            uploadDate: new Date().toISOString().slice(0, 10),
            views: 0,
            catalogVerification: null
        };

        setSaving(true);
        setError('');
        let filesSaved = false;
        try {
            if (book.fileName || cover) {
                await saveBookAttachments({ bookId: id, document: online ? document : undefined, cover });
                filesSaved = true;
            }
            const result = addCatalogBook(book);
            if (!result.success) {
                if (filesSaved) await deleteBookAttachments(id);
                filesSaved = false;
                throw new Error(result.message);
            }
            filesSaved = false;
            onSaved(result.message);
        } catch (problem) {
            if (filesSaved) {
                try { await deleteBookAttachments(id); } catch { /* best effort cleanup */ }
            }
            setError(problem instanceof Error ? problem.message : 'Could not save the book. Try again.');
            setConfirming(false);
        } finally {
            setSaving(false);
        }
    }

    return (
        <dialog ref={dialog} className="cat-panel cat-editor cat-modal cat-add-dialog"
            aria-labelledby="cat-add-title"
            onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
            <div className="cat-heading">
                <div>
                    <h2 id="cat-add-title">{confirming ? 'Confirm New Book' : 'Add New Book'}</h2>
                    <p>{confirming ? 'Review the details before saving.' : 'Enter the catalog information for one book.'}</p>
                </div>
                <button type="button" className="cat-icon-button" aria-label="Close"
                    disabled={saving} onClick={onClose}><X size={20} /></button>
            </div>

            {error && <div className="cat-error" role="alert"><AlertCircle size={18} />{error}</div>}

            {confirming ? (
                <div className="cat-add-review">
                    <div className="cat-add-confirm-title"><CheckCircle size={24} />
                        <strong>Are you sure you want to save this book?</strong>
                    </div>
                    <dl>
                        {[
                            ['Book ID', id], ['Title', fields.title], ['Author', fields.author],
                            ['Primary category', fields.category], ['Additional subjects', additionalSubjects.join(', ') || 'None'], ['Resource type', format],
                            ['ISBN', fields.isbn || 'Not provided'], ['Year', fields.year || 'Not provided'],
                            ['Publisher', fields.publisher || 'Not provided'], ['Edition', fields.edition || 'Not provided'],
                            ['Call number', fields.callNumber || 'Not assigned'],
                            ['Shelf location', online ? 'E-resource' : fields.shelfLocation],
                            ['Total physical copies', online ? 'Not applicable' : fields.totalCopies],
                            ['Book file', online ? document?.name : 'Not required'],
                            ['Cover', cover?.name || 'Not provided'],
                            ['Description', fields.description || 'Not provided']
                        ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                    </dl>
                    <p>It will be added to the catalog as a record awaiting metadata verification.</p>
                    <div className="cat-editor-actions">
                        <button type="button" className="cat-outline-button" disabled={saving}
                            onClick={() => setConfirming(false)}>Back to editing</button>
                        <button type="button" className="cat-primary-button" disabled={saving}
                            onClick={() => void save()}><Save size={16} />{saving ? 'Saving...' : 'Confirm & Save'}</button>
                    </div>
                </div>
            ) : (
                <form onSubmit={(event) => { event.preventDefault(); review(); }}>
                    <div className="cat-form-grid">
                        <label>Book ID<input value={id} readOnly /></label>
                        <label>Resource Type *
                            <select value={format} onChange={(event) => {
                                setFormat(event.target.value as BookFormat);
                                if (event.target.value === 'Physical Book') {
                                    setDocument(undefined);
                                    if (fields.category === 'E-Book') update('category', '');
                                }
                            }}>
                                <option>Physical Book</option><option>E-book</option>
                            </select>
                        </label>
                        <label className="cat-full-field">Book Title *
                            <input value={fields.title} required maxLength={250}
                                onChange={(event) => update('title', event.target.value)} placeholder="Enter book title" />
                        </label>
                        <label>Author *
                            <input value={fields.author} required maxLength={250}
                                onChange={(event) => update('author', event.target.value)} placeholder="Enter author name" />
                        </label>
                        <label>ISBN
                            <input value={fields.isbn} maxLength={30}
                                onChange={(event) => update('isbn', event.target.value)} placeholder="ISBN-10 or ISBN-13" />
                        </label>
                        <label>Publisher
                            <input value={fields.publisher} maxLength={250}
                                onChange={(event) => update('publisher', event.target.value)} placeholder="Enter publisher" />
                        </label>
                        <label>Edition
                            <input value={fields.edition} maxLength={100}
                                onChange={(event) => update('edition', event.target.value)} placeholder="e.g. 2nd Edition" />
                        </label>
                        <label>Publication Year
                            <input type="number" min={1} max={new Date().getFullYear()} value={fields.year}
                                onChange={(event) => update('year', event.target.value)} placeholder="e.g. 2024" />
                        </label>
                        <label>Primary Category *
                            <select value={fields.category} required onChange={(event) => {
                                update('category', event.target.value);
                                if (event.target.value === 'E-Book') setFormat('E-book');
                            }}>
                                <option value="">Select category</option>
                                {bookCategories.map((category) => <option key={category}>{category}</option>)}
                            </select>
                        </label>
                        <fieldset className="cat-full-field cat-subjects-fieldset">
                            <legend>Additional Subjects (optional)</legend>
                            <details className="cat-subjects-picker">
                                <summary>
                                    {additionalSubjects.length
                                        ? `${additionalSubjects.length} additional subject${additionalSubjects.length === 1 ? '' : 's'} selected`
                                        : 'Choose additional subjects'}
                                </summary>
                                <div className="cat-subjects-checklist">
                                    {additionalSubjectCategories.filter(
                                        (subject) => subject !== fields.category
                                    ).map((subject) => (
                                        <label key={subject} className="cat-subject-option">
                                            <input type="checkbox"
                                                checked={additionalSubjects.includes(subject)}
                                                onChange={() => toggleSubject(subject)} />
                                            <span>{subject}</span>
                                        </label>
                                    ))}
                                </div>
                            </details>
                            {additionalSubjects.length > 0 && (
                                <div className="cat-subject-chips">
                                    {additionalSubjects.map((subject) => (
                                        <button key={subject} type="button"
                                            aria-label={`Remove ${subject}`}
                                            onClick={() => toggleSubject(subject)}>
                                            {subject} <X size={12} />
                                        </button>
                                    ))}
                                </div>
                            )}
                            <small>One book can be listed under several academic subjects.</small>
                        </fieldset>
                        <label>Call Number {!online && '*'}
                            <input required={!online} value={fields.callNumber} maxLength={100}
                                onChange={(event) => update('callNumber', event.target.value)} placeholder="e.g. QA76.5" />
                        </label>
                        <label>Shelf Location {!online && '*'}
                            <input required={!online} readOnly={online}
                                value={online ? 'E-resource' : fields.shelfLocation} maxLength={150}
                                onChange={(event) => update('shelfLocation', event.target.value)} placeholder="Enter shelf location" />
                        </label>
                                                {!online && (
                            <label>Total Physical Copies *
                                <input
                                    type="number"
                                    min={1}
                                    step={1}
                                    required
                                    value={fields.totalCopies}
                                    onChange={(event) =>
                                        update('totalCopies', event.target.value)
                                    }
                                    placeholder="Enter number of copies"
                                />
                            </label>
                        )}
                            {online && <label className="cat-full-field">Book File (PDF or EPUB) *
                            <input type="file" accept=".pdf,.epub" required={!document}
                                onChange={(event) => setDocument(event.target.files?.[0])} />
                            <small>{document?.name || 'Maximum 25 MB'}</small>
                        </label>}
                        <label className="cat-full-field">Cover Image (optional)
                            <input type="file" accept=".png,.jpg,.jpeg,.webp"
                                onChange={(event) => setCover(event.target.files?.[0])} />
                            <small>{cover?.name || 'Maximum 5 MB'}</small>
                        </label>
                        <label className="cat-full-field">Description
                            <textarea rows={3} maxLength={2000} value={fields.description}
                                onChange={(event) => update('description', event.target.value)} placeholder="Brief description of the book" />
                        </label>
                    </div>
                    <p className="cat-permission-note">{online ? 'Online reading only.' :
                        roomUse ? 'Room use only — not for borrowing or reservation.' :
                        'Physical book for library circulation.'}</p>
                    <p className="cat-add-local-note">Prototype: records and files are saved in this browser only. Upload only files the library has permission to share.</p>
                    <div className="cat-editor-actions">
                        <button type="button" className="cat-outline-button" onClick={onClose}>Cancel</button>
                        <button type="submit" className="cat-primary-button"><BookPlus size={17} />Review & Save</button>
                    </div>
                </form>
            )}
        </dialog>
    );
}
