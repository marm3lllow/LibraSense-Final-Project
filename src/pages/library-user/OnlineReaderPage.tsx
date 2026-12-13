
import { useEffect, useState } from 'react';

import {
    BookOpen,
    ArrowLeft,
    ArrowRight,
    Info,
    Library
} from 'lucide-react';

import type { User } from '../../types/user';
import type { EBook } from '../../types/reading';

import {
    bookCatalog,
    getBookById
} from '../../data/books';

import {
    getEBookById
} from '../../data/ebooks';

import {
    getResumePage,
    saveReadingProgress
} from '../../services/reading.service';

import '../../styles/library-user.css';
import '../../styles/online-reader.css';

/* ========================================
   ONLINE READER PROPERTIES
======================================== */

interface OnlineReaderPageProps {
    user: User;
    initialBookId?: string;
    onNavigate: (page: string) => void;
}

interface ReadingViewProps {
    user: User;
    ebook: EBook;
    onClose: () => void;
}

/* ========================================
   RESUME READING SAFELY
======================================== */

function loadResumePage(
    userId: string,
    bookId: string
): number {

    try {

        return getResumePage(
            userId,
            bookId
        );

    } catch {

        return 1;
    }
}

/* ========================================
   E-BOOK READING INTERFACE
======================================== */

function ReadingView({
    user,
    ebook,
    onClose
}: ReadingViewProps) {

    const bookId = ebook.bookId;

    const book = getBookById(bookId);

    const totalPages = ebook.pages.length;

    const [currentPage, setCurrentPage] =
        useState(() =>
            loadResumePage(
                user.idNumber,
                bookId
            )
        );

    const [saveFailed, setSaveFailed] =
        useState(false);

    /* ========================================
       SAVE READING PROGRESS
    ======================================== */

    useEffect(() => {

        const timer = window.setTimeout(() => {

            const saved = saveReadingProgress(
                user.idNumber,
                bookId,
                currentPage
            );

            setSaveFailed(!saved);

        }, 0);

        return () => window.clearTimeout(timer);

    }, [
        user.idNumber,
        bookId,
        currentPage
    ]);

    /* ========================================
       PAGE INFORMATION
    ======================================== */

    const pageContent =
        ebook.pages[currentPage - 1];

    const percentage = totalPages > 0
        ? Math.round(
            (currentPage / totalPages) * 100
        )
        : 0;

    /* ========================================
       PAGE NAVIGATION
    ======================================== */

    function changePage(page: number) {

        if (
            page < 1 ||
            page > totalPages
        ) {
            return;
        }

        setCurrentPage(page);

        const saved = saveReadingProgress(
            user.idNumber,
            bookId,
            page
        );

        setSaveFailed(!saved);
    }

    /* ========================================
       INVALID E-BOOK
    ======================================== */

    if (!book || !pageContent) {

        return (
            <section className="lu-section">

                <div className="or-empty-state">

                    <BookOpen
                        size={40}
                        aria-hidden="true"
                    />

                    <h3>Resource unavailable</h3>

                    <p>
                        This electronic resource
                        cannot be opened.
                    </p>

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={onClose}
                    >
                        Back to E-Books
                    </button>

                </div>

            </section>
        );
    }

    return (
        <div className="or-reader">

            {/* ========================================
                READER HEADING
            ======================================== */}

            <div className="or-reader-heading">

                <div>

                    <h2>{book.title}</h2>

                    <p>
                        {book.author}
                        {' · '}
                        {book.year ?? 'Not specified'}
                    </p>

                </div>

                <button
                    type="button"
                    className="lu-outline-button"
                    onClick={onClose}
                >
                    <ArrowLeft size={16} />
                    E-Books
                </button>

            </div>

            {/* ========================================
                ONLINE READING NOTICE
            ======================================== */}

            <div className="or-notice">

                <Info
                    size={18}
                    aria-hidden="true"
                />

                <p>
                    This resource is provided for
                    online reading. Please respect
                    the library's intellectual
                    property policies.
                </p>

            </div>

            {/* ========================================
                READING CONTAINER
            ======================================== */}

            <section className="lu-section or-reader-panel">

                <div className="or-page-toolbar">

                    <span>Online E-Book Reader</span>

                    <strong aria-live="polite">

                        Page {currentPage} of {totalPages}

                    </strong>

                </div>

                {/* ========================================
                    E-BOOK CONTENT
                ======================================== */}

                <article className="or-paper">

                    {/* Personalized watermark */}

                    <div
                        className="or-watermark"
                        aria-hidden="true"
                    >
                        <strong className="or-watermark-text">
                            MSUN LIBRASENSE
                        </strong>
                    </div>


                    {/* Reading material */}

                    <div className="or-paper-content">

                        <header className="or-paper-header">

                            <span>
                                LIBRASENSE E-RESOURCE
                            </span>

                            <h2>{pageContent.title}</h2>

                        </header>

                        <div className="or-paper-text">

                            {pageContent.paragraphs.map(
                                (paragraph, index) => (

                                    <p key={index}>
                                        {paragraph}
                                    </p>

                                )
                            )}

                        </div>

                        <footer className="or-paper-footer">

                            <small>
                                Demonstration reading material
                            </small>

                            <span>{currentPage}</span>

                        </footer>

                    </div>

                </article>

                {/* ========================================
                    PAGE CONTROLS
                ======================================== */}

                <div className="or-page-controls">

                    <button
                        type="button"
                        className="lu-outline-button"
                        disabled={currentPage === 1}
                        onClick={() =>
                            changePage(currentPage - 1)
                        }
                    >

                        <ArrowLeft size={17} />

                        Previous

                    </button>

                    <span className="or-page-number">

                        {currentPage} / {totalPages}

                    </span>

                    <button
                        type="button"
                        className="lu-primary-button"
                        disabled={
                            currentPage === totalPages
                        }
                        onClick={() =>
                            changePage(currentPage + 1)
                        }
                    >

                        Next

                        <ArrowRight size={17} />

                    </button>

                </div>

                {/* ========================================
                    READING PROGRESS
                ======================================== */}

                <div className="or-progress">

                    <div className="or-progress-heading">

                        <span>Reading progress</span>

                        <strong>{percentage}%</strong>

                    </div>

                    <progress
                        className="or-progress-track"
                        value={currentPage}
                        max={totalPages}
                        aria-label="Reading progress"
                    />

                    {saveFailed ? (

                        <p
                            className="or-save-error"
                            role="alert"
                        >
                            Unable to save reading progress.
                            You may not be able to resume
                            from this page.
                        </p>

                    ) : (

                        <p>
                            Your reading position is
                            automatically saved.
                        </p>

                    )}

                </div>

                {currentPage === totalPages && (

                    <div className="or-completion">

                        <BookOpen
                            size={18}
                            aria-hidden="true"
                        />

                        <span>
                            You have reached the last page.
                        </span>

                    </div>

                )}

            </section>

        </div>
    );
}

/* ========================================
   ONLINE READER MAIN PAGE
======================================== */

export default function OnlineReaderPage({
    user,
    initialBookId = '',
    onNavigate
}: OnlineReaderPageProps) {

    const [selectedBookId, setSelectedBookId] =
        useState(initialBookId);

    /* Only show accessible electronic resources */

    const onlineBooks = bookCatalog.filter(
        (book) =>
            book.format === 'E-book' &&
            book.status === 'Online' &&
            (getEBookById(book.id)?.pages.length ?? 0) > 0
    );

    const selectedEBook =
        getEBookById(selectedBookId);

    const canRead = onlineBooks.some(
        (book) => book.id === selectedBookId
    );

    /* ========================================
       OPEN SELECTED E-BOOK
    ======================================== */

    if (
        selectedEBook &&
        canRead &&
        selectedEBook.pages.length > 0
    ) {

        return (
            <ReadingView
                key={`${user.idNumber}:${selectedBookId}`}
                user={user}
                ebook={selectedEBook}
                onClose={() =>
                    setSelectedBookId('')
                }
            />
        );
    }

    /* ========================================
       E-BOOK SELECTION PAGE
    ======================================== */

    return (
        <div className="or-page">

            <div className="or-notice">

                <Info
                    size={18}
                    aria-hidden="true"
                />

                <p>
                    Select an electronic resource to
                    start or resume reading online.
                </p>

            </div>

            <section className="lu-section">

                <div className="lu-section-heading">

                    <h2>Available E-Books</h2>

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={() =>
                            onNavigate('Search Books')
                        }
                    >

                        <Library size={16} />

                        Browse Catalog

                    </button>

                </div>

                {onlineBooks.length === 0 ? (

                    <div className="or-empty-state">

                        <BookOpen
                            size={40}
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />

                        <h3>No electronic resources</h3>

                        <p>
                            Available e-books will
                            appear here.
                        </p>

                    </div>

                ) : (

                    <div className="or-book-grid">

                        {onlineBooks.map((book) => (

                            <article
                                className="lu-book-card or-book-card"
                                key={book.id}
                            >

                                <div className="lu-book-info">

                                    <div
                                        className={`lu-book-cover ${book.color}`}
                                    >

                                        <BookOpen
                                            size={30}
                                            strokeWidth={1.5}
                                            aria-hidden="true"
                                        />

                                    </div>

                                    <div className="lu-book-details">

                                        <h3>{book.title}</h3>

                                        <p>{book.author}</p>

                                        <p>{book.category}</p>

                                        <span className="lu-book-status status-online">

                                            Online

                                        </span>

                                    </div>

                                </div>

                                <button
                                    type="button"
                                    className="lu-book-button"
                                    onClick={() =>
                                        setSelectedBookId(book.id)
                                    }
                                >

                                    <BookOpen size={16} />

                                    Read Online

                                </button>

                            </article>

                        ))}

                    </div>

                )}

            </section>

        </div>
    );
}
