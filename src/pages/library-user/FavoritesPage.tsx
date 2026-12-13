
import {
    BookOpen,
    Heart,
    Search
} from 'lucide-react';

import {
    bookCatalog,
    applyReservationAvailability
} from '../../data/books';

import '../../styles/library-user.css';

/* ========================================
   FAVORITES PROPERTIES
======================================== */

interface FavoritesPageProps {
    favoriteBookIds: string[];
    onToggleFavorite: (bookId: string) => void;
    onViewBook: (bookId: string) => void;
    onNavigate: (page: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
}

export default function FavoritesPage({
    favoriteBookIds,
    onToggleFavorite,
    onViewBook,
    onNavigate,
    reservedBookIds,
    borrowedBookIds
}: FavoritesPageProps) {

    /* ========================================
       DYNAMIC BOOK AVAILABILITY
    ======================================== */

    const updatedCatalog =
        applyReservationAvailability(
            bookCatalog,
            reservedBookIds,
            borrowedBookIds
        );

    const favoriteBooks = updatedCatalog.filter(
        (book) => favoriteBookIds.includes(book.id)
    );

    return (
        <div className="lu-favorites-page">

            {/* ========================================
                FAVORITES SUMMARY
            ======================================== */}

            <section className="lu-section lu-favorites-summary">

                <div className="lu-favorites-summary-info">

                    <div className="lu-favorites-summary-icon">

                        <Heart
                            size={24}
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />

                    </div>

                    <div>

                        <h2>My Saved Books</h2>

                        <p>
                            Access your favorite books
                            in one place.
                        </p>

                    </div>

                </div>

                <span
                    className="lu-result-count"
                    aria-live="polite"
                >
                    {favoriteBooks.length}{' '}

                    {favoriteBooks.length === 1
                        ? 'saved book'
                        : 'saved books'}
                </span>

            </section>

            {/* ========================================
                EMPTY FAVORITES STATE
            ======================================== */}

            {favoriteBooks.length === 0 ? (

                <section className="lu-section lu-favorites-empty">

                    <div className="lu-favorites-empty-icon">

                        <Heart
                            size={40}
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />

                    </div>

                    <h2>No saved books yet</h2>

                    <p>
                        Add books to your Favorites
                        so you can easily find them again.
                    </p>

                    <button
                        type="button"
                        className="lu-primary-button"
                        onClick={() =>
                            onNavigate('Search Books')
                        }
                    >

                        <Search
                            size={18}
                            aria-hidden="true"
                        />

                        Browse Books

                    </button>

                </section>

            ) : (

                /* ========================================
                   SAVED BOOKS
                ======================================== */

                <div className="lu-book-grid">

                    {favoriteBooks.map((book) => (

                        <article
                            key={book.id}
                            className="lu-book-card lu-favorite-card"
                        >

                            <div className="lu-favorite-card-top">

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

                                        <p>{book.author}</p>

                                        <p>{book.category}</p>

                                        {/* Dynamic availability */}

                                        <span
                                            className={`lu-book-status status-${
                                                book.status
                                                    .toLowerCase()
                                                    .replace(/\s+/g, '-')
                                            }`}
                                        >
                                            {book.status}
                                        </span>

                                    </div>

                                </div>

                                {/* Remove from Favorites */}

                                <button
                                    type="button"
                                    className="lu-favorite-heart is-saved"
                                    aria-label={
                                        `Remove ${book.title} from Favorites`
                                    }
                                    aria-pressed={true}
                                    title="Remove from Favorites"
                                    onClick={() =>
                                        onToggleFavorite(book.id)
                                    }
                                >

                                    <Heart
                                        size={20}
                                        fill="currentColor"
                                        aria-hidden="true"
                                    />

                                </button>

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
