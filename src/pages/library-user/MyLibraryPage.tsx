import { BookOpen, History, Heart } from 'lucide-react';

import type { Loan } from '../../types/loan';
import type { Reservation } from '../../types/reservation';

import { getBookById } from '../../data/books';

import '../../styles/library-user.css';
import '../../styles/my-library.css';

interface MyLibraryPageProps {
    loans: Loan[];
    reservations: Reservation[];
    onNavigate: (page: string) => void;
    onViewBook: (bookId: string) => void;
    favoriteBookIds?: string[];
    readingBookIds?: string[];
}

export default function MyLibraryPage({
    onViewBook,
    favoriteBookIds = [],
    readingBookIds
}: MyLibraryPageProps) {

    const favoriteBooks = favoriteBookIds
        .map((id) => getBookById(id))
        .filter((book) => book !== undefined);

    const readingBooks = (readingBookIds ?? [])
        .map((id) => getBookById(id))
        .filter((book) => book !== undefined);

    return (
        <div className="ml-new-grid">

            {/* Reading History */}

            <section className="ml-new-card">

                <div className="ml-new-header">

                    <h2>
                        <History size={21} />
                        Reading History
                    </h2>

                    <span className="ml-new-count">
                        {readingBookIds ? readingBooks.length : '—'}
                    </span>

                </div>

                {!readingBookIds ? (
                    <div className="ml-new-empty">
                        <BookOpen size={42} strokeWidth={1.5} />
                        <h3>Reading History</h3>
                        <p>Reading history is not connected yet.</p>
                    </div>
                ) : readingBooks.length === 0 ? (
                    <div className="ml-new-empty">

                        <BookOpen
                            size={42}
                            strokeWidth={1.5}
                        />

                        <h3>No reading history</h3>

                        <p>
                            Books you have read will appear here.
                        </p>

                    </div>
                ) : (
                    <div className="ml-new-list">

                        {readingBooks.map((book) => (
                            <button
                                key={book.id}
                                type="button"
                                className="ml-new-book"
                                onClick={() => onViewBook(book.id)}
                            >
                                <BookOpen size={24} />

                                <div>
                                    <strong>{book.title}</strong>
                                    <p>{book.author}</p>
                                </div>

                            </button>
                        ))}

                    </div>
                )}

            </section>

            {/* My Favorites */}

            <section className="ml-new-card">

                <div className="ml-new-header">

                    <h2>
                        <Heart size={21} />
                        My Favorites
                    </h2>

                    <span className="ml-new-count">
                        {favoriteBooks.length}
                    </span>

                </div>

                {favoriteBooks.length === 0 ? (
                    <div className="ml-new-empty">

                        <Heart
                            size={42}
                            strokeWidth={1.5}
                        />

                        <h3>No favorite books</h3>

                        <p>
                            Books you mark as favorite will appear here.
                        </p>

                    </div>
                ) : (
                    <div className="ml-new-list">

                        {favoriteBooks.map((book) => (
                            <button
                                key={book.id}
                                type="button"
                                className="ml-new-book"
                                onClick={() => onViewBook(book.id)}
                            >
                                <BookOpen size={24} />

                                <div>
                                    <strong>{book.title}</strong>
                                    <p>{book.author}</p>
                                </div>

                            </button>
                        ))}

                    </div>
                )}

            </section>

        </div>
    );
}