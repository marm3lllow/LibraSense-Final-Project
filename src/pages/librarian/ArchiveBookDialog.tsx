
import {
    useEffect,
    useRef,
    useState
} from 'react';

import {
    Archive,
    AlertCircle,
    X
} from 'lucide-react';

import { archiveReasons } from '../../data/books';

import type {
    Book,
    CatalogResult,
    ArchiveReason
} from '../../data/books';

/* ========================================
   ARCHIVE DIALOG PROPERTIES
======================================== */

interface ArchiveBookDialogProps {

    books: readonly Book[];

    onClose: () => void;

    onConfirm: (
        reason: ArchiveReason
    ) => CatalogResult;
}

/* ========================================
   ARCHIVE BOOK CONFIRMATION
======================================== */

export default function ArchiveBookDialog({

    books,
    onClose,
    onConfirm

}: ArchiveBookDialogProps) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const [error, setError] =
        useState('');

    const [reason, setReason] =
        useState<ArchiveReason | ''>('');

    const isMultiple =
        books.length > 1;

    /* ========================================
       OPEN MODAL
    ======================================== */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

    }, []);

    function closeDialog() {

        dialogRef.current?.close();
    }

    /* ========================================
       CONFIRM ARCHIVING
    ======================================== */
    
    function handleConfirm() {

        setError('');

        if (!reason) {

            setError(
                'Please select a reason for archiving.'
            );

            return;
        }

        const result = onConfirm(reason);

        if (!result.success) {

            setError(result.message);

            return;
        }

        closeDialog();
    }

    return (

        <dialog
            ref={dialogRef}
            className="bm-dialog bm-archive-dialog"
            aria-labelledby="bm-archive-title"
            onClose={onClose}
        >

            <div className="bm-dialog-content">

                {/* ========================================
                    MODAL HEADER
                ======================================== */}

                <div className="bm-dialog-heading">

                    <div className="bm-archive-icon">

                        <Archive
                            size={24}
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />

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

                {/* ========================================
                    CONFIRMATION MESSAGE
                ======================================== */}

                <div className="bm-archive-description">

                    <h2 id="bm-archive-title">

                        {isMultiple
                            ? 'Archive selected books?'
                            : 'Archive this book?'}

                    </h2>

                    <p>

                        {isMultiple

                            ? `Are you sure you want to archive these ${books.length} book records?`

                            : `Are you sure you want to archive "${books[0]?.title ?? 'this book'}"?`}

                    </p>

                </div>

                {/* ========================================
                    SELECTED BOOKS
                ======================================== */}

                {isMultiple && (

                    <ul className="bm-archive-list">

                        {books.map((book) => (

                            <li key={book.id}>

                                <span>
                                    {book.title}
                                </span>

                                <small>
                                    {book.id}
                                </small>

                            </li>

                        ))}

                    </ul>

                )}


                {/* ========================================
                    ARCHIVE REASON
                ======================================== */}

                <div className="bm-archive-reason">

                    <label htmlFor="bm-archive-reason">

                        Reason for archiving *

                    </label>

                    <select
                        id="bm-archive-reason"
                        name="archive-reason"
                        value={reason}
                        required
                        onChange={(event) => {

                            setReason(
                                event.target.value as ArchiveReason | ''
                            );

                            setError('');
                        }}
                    >

                        <option value="" disabled>
                            Select a reason
                        </option>

                        {archiveReasons.map((item) => (

                            <option
                                key={item}
                                value={item}
                            >

                                {item}

                            </option>

                        ))}

                    </select>

                    {isMultiple && (

                        <small>

                            This reason will apply to all
                            selected books.

                        </small>

                    )}

                </div>


                {/* ========================================
                    ARCHIVE INFORMATION
                ======================================== */}

                <div className="bm-archive-notice">

                    <AlertCircle
                        size={18}
                        aria-hidden="true"
                    />

                    <p>
                        Archived books will no longer
                        appear in the active catalog.
                        Existing transaction records
                        will not be deleted.
                    </p>

                </div>

                {/* ========================================
                    VALIDATION ERROR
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
                    CONFIRMATION ACTIONS
                ======================================== */}

                <div className="bm-archive-actions">

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={closeDialog}
                    >

                        Cancel

                    </button>

                    <button
                        type="button"
                        className="bm-confirm-archive"
                        disabled={
                            books.length === 0 ||
                            !reason
                        }
                        onClick={handleConfirm}
                    >

                        <Archive
                            size={16}
                            aria-hidden="true"
                        />

                        {isMultiple
                            ? 'Archive Selected'
                            : 'Archive Book'}

                    </button>

                </div>

            </div>

        </dialog>

    );
}
