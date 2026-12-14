
import {
    useEffect,
    useRef,
    useState
} from 'react';

import type { FormEvent } from 'react';

import {
    Pencil,
    X,
    Save,
    AlertCircle
} from 'lucide-react';

import {
    bookCategories,
    updateBookMetadata
} from '../../data/books';

import type { Book } from '../../data/books';

/* ========================================
   EDIT BOOK DIALOG PROPERTIES
======================================== */

interface EditBookDialogProps {
    book: Book;
    onClose: () => void;
    onSaved: (message: string) => void;
}

/* ========================================
   EDIT BOOK DIALOG
======================================== */

export default function EditBookDialog({
    book,
    onClose,
    onSaved
}: EditBookDialogProps) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const [error, setError] =
        useState('');

    /* ========================================
       OPEN MODAL
    ======================================== */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

    }, []);

    /* ========================================
       CLOSE MODAL
    ======================================== */

    function closeDialog() {

        dialogRef.current?.close();
    }

    /* ========================================
       SAVE BOOK INFORMATION
    ======================================== */

    function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ) {

        event.preventDefault();

        setError('');

        const formData =
            new FormData(event.currentTarget);

        const title =
            String(formData.get('title') ?? '')
                .trim();

        const author =
            String(formData.get('author') ?? '')
                .trim();

        const category =
            String(formData.get('category') ?? '');

        const yearValue =
            String(formData.get('year') ?? '')
                .trim();

        const year =
            yearValue === ''
                ? null
                : Number(yearValue);

        const callNumber =
            String(formData.get('callNumber') ?? '')
                .trim();

        const shelfLocation =
            String(formData.get('shelfLocation') ?? '')
                .trim();

        /* Validate book title */

        if (!title) {

            setError('Please enter a book title.');

            return;
        }

        /* Validate subject */

        if (!bookCategories.includes(category)) {

            setError('Please select a valid subject.');

            return;
        }

        /* Validate publication year */

        if (
            year !== null &&
            (
                !Number.isInteger(year) ||
                year < 1 ||
                year > 9999
            )
        ) {

            setError(
                'Please enter a valid publication year.'
            );

            return;
        }

        /* Save to the shared catalog */

        const result = updateBookMetadata(
            book.id,
            {
                title,
                author,
                category,
                year,
                callNumber,
                shelfLocation
            }
        );

        if (!result.success) {

            setError(result.message);

            return;
        }

        onSaved(result.message);

        closeDialog();
    }

    return (

        <dialog
            ref={dialogRef}
            className="bm-dialog bm-edit-dialog"
            aria-labelledby="bm-edit-title"
            onClose={onClose}
        >

            <div className="bm-dialog-content">

                {/* ========================================
                    MODAL HEADER
                ======================================== */}

                <div className="bm-dialog-heading">

                    <div className="bm-edit-heading">

                        <div className="bm-edit-icon">

                            <Pencil
                                size={20}
                                aria-hidden="true"
                            />

                        </div>

                        <div>

                            <h2 id="bm-edit-title">
                                Edit Book
                            </h2>

                            <p>
                                Update book information.
                            </p>

                        </div>

                    </div>

                    <button
                        type="button"
                        className="bm-close"
                        aria-label="Close edit book"
                        onClick={closeDialog}
                    >

                        <X size={20} />

                    </button>

                </div>

                {/* ========================================
                    EDIT BOOK FORM
                ======================================== */}

                <form
                    className="bm-edit-form"
                    onSubmit={handleSubmit}
                >

                    {/* Read-only information */}

                    <div className="bm-edit-grid">

                        <label>

                            Book ID

                            <input
                                type="text"
                                value={book.id}
                                readOnly
                            />

                        </label>

                        <label>

                            Resource Type

                            <input
                                type="text"
                                value={book.format}
                                readOnly
                            />

                        </label>

                    </div>

                    {/* Book title */}

                    <label>

                        Book Title *

                        <input
                            type="text"
                            name="title"
                            defaultValue={book.title}
                            placeholder="Enter book title"
                            required
                            maxLength={250}
                        />

                    </label>

                    {/* Author */}

                    <label>

                        Author

                        <input
                            type="text"
                            name="author"
                            defaultValue={book.author}
                            placeholder="Enter author name"
                            maxLength={200}
                        />

                    </label>

                    {/* Subject and publication year */}

                    <div className="bm-edit-grid">

                        <label>

                            Subject *

                            <select
                                name="category"
                                defaultValue={book.category}
                                required
                            >

                                {bookCategories.map(
                                    (category) => (

                                        <option
                                            key={category}
                                            value={category}
                                        >

                                            {category}

                                        </option>

                                    )
                                )}

                            </select>

                        </label>

                        <label>

                            Publication Year

                            <input
                                type="number"
                                name="year"
                                defaultValue={book.year ?? ''}
                                placeholder="e.g. 2024"
                                min={1}
                                max={9999}
                                step={1}
                            />

                        </label>

                    </div>

                    {/* Call number */}

                    <label>

                        Call Number

                        <input
                            type="text"
                            name="callNumber"
                            defaultValue={book.callNumber}
                            placeholder="Enter call number"
                            maxLength={100}
                        />

                    </label>

                    {/* Shelf location */}

                    <label>

                        Shelf Location

                        <input
                            type="text"
                            name="shelfLocation"
                            defaultValue={book.shelfLocation}
                            placeholder="Enter shelf location"
                            maxLength={200}
                        />

                    </label>

                    {/* ========================================
                        VALIDATION MESSAGE
                    ======================================== */}

                    {error && (

                        <div
                            className="bm-edit-error"
                            role="alert"
                        >

                            <AlertCircle
                                size={17}
                                aria-hidden="true"
                            />

                            <span>{error}</span>

                        </div>

                    )}

                    {/* ========================================
                        FORM ACTIONS
                    ======================================== */}

                    <div className="bm-edit-actions">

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
                        >

                            <Save
                                size={16}
                                aria-hidden="true"
                            />

                            Save Changes

                        </button>

                    </div>

                </form>

            </div>

        </dialog>

    );
}
