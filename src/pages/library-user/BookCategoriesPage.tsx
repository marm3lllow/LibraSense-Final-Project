import {
    BookOpen,
    LibraryBig
} from 'lucide-react';

import {
    bookCatalog,
    applyReservationAvailability, getBookSubjects, bookMatchesCategory
} from '../../data/books';

import '../../styles/library-user.css';

/* ========================================
   BOOK CATEGORY PROPERTIES
======================================== */

interface BookCategoriesPageProps {
    category: string;
    onViewBook: (bookId: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
}

export default function BookCategoriesPage({
    category,
    onViewBook,
    reservedBookIds,
    borrowedBookIds
}: BookCategoriesPageProps) {

    /* ========================================
       DYNAMIC CATALOG AVAILABILITY
    ======================================== */

    const updatedCatalog =
        applyReservationAvailability(
            bookCatalog,
            reservedBookIds,
            borrowedBookIds
        );

    const displayedBooks = category
        ? updatedCatalog.filter(
            (book) => bookMatchesCategory(book, category)
        )
        : updatedCatalog;

    return (
        <div className="lu-category-page">

            {/* ========================================
                CATEGORY SUMMARY
            ======================================== */}

            <div className="lu-category-summary">

                <p>
                    {category
                        ? `Books under ${category}.`
                        : 'Showing all available categories.'}
                </p>

                <span
                    className="lu-result-count"
                    aria-live="polite"
                >
                    {displayedBooks.length}{' '}
                    {displayedBooks.length === 1
                        ? 'book found'
                        : 'books found'}
                </span>

            </div>

            {/* ========================================
                CATEGORY BOOK RESULTS
            ======================================== */}

            {displayedBooks.length === 0 ? (

                <section className="lu-section">

                    <div className="lu-empty-state">

                        <LibraryBig
                            size={42}
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />

                        <h3>No books available</h3>

                        <p>
                            There are no books listed
                            under this category.
                        </p>

                    </div>

                </section>

            ) : (

                <div className="lu-book-grid">

                    {displayedBooks.map((book) => (

                        <article
                            key={book.id}
                            className="lu-book-card lu-category-book"
                        >

                            <div className="lu-book-info">

                                {/* Book cover */}

                                <div
                                    className={`lu-book-cover ${book.color}`}
                                >

                                    <BookOpen
                                        size={30}
                                        strokeWidth={1.5}
                                        aria-hidden="true"
                                    />

                                </div>

                                {/* Book information */}

                                <div className="lu-book-details">

                                    <h3>{book.title}</h3>

                                    <p>{getBookSubjects(book).join(', ')}</p>

                                   {/* Dynamic availability and access type */}

<div
    style={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '6px'
    }}
>
    <span
        className={`lu-book-status status-${
            book.status
                .toLowerCase()
                .replace(/\s+/g, '-')
        }`}
    >
        {book.status}
    </span>

    {book.format === 'E-book' ? (
        <span
            style={{
                backgroundColor: '#e0e7ff',
                color: '#3730a3',
                padding: '5px 8px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600
            }}
        >
            Read Online Only
        </span>
    ) : (
        [
            'Filipiniana',
            'Fiction and Novels',
            'Reference Materials'
        ].includes(book.category) && (
            <span
                style={{
                    backgroundColor: '#fef3c7',
                    color: '#92400e',
                    padding: '5px 8px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600
                }}
            >
                Room Use Only
            </span>
        )
    )}
</div>

                                </div>

                            </div>

                            {/* View Book button */}

                            <button
                                type="button"
                                className="lu-book-button"
                                onClick={() =>
                                    onViewBook(book.id)
                                }
                            >
                                View Book
                            </button>

                        </article>

                    ))}

                </div>

            )}

        </div>
    );
}