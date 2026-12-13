
import {
    BookOpen,
    CalendarCheck,
    Receipt,
    Library,
    ArrowRight
} from 'lucide-react';

import type { User } from '../../types/user';

import {
    recommendedBooks,
    applyReservationAvailability
} from '../../data/books';

import '../../styles/library-user.css';

/* ========================================
   DASHBOARD PROPERTIES
======================================== */

interface LibraryUserDashboardProps {
    user: User;
    onNavigate: (page: string) => void;
    onViewBook: (bookId: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
    reservationCount: number;
    unpaidFines: number | null;
}

export default function LibraryUserDashboard({
    user,
    onNavigate,
    onViewBook,
    reservedBookIds,
    borrowedBookIds,
    reservationCount,
    unpaidFines
}: LibraryUserDashboardProps) {

    /* ========================================
       DYNAMIC BOOK AVAILABILITY
    ======================================== */

    const updatedRecommendedBooks =
        applyReservationAvailability(
            recommendedBooks,
            reservedBookIds,
            borrowedBookIds
        );

    /* ========================================
       USER INFORMATION
    ======================================== */

    const firstName = user.fullName
        .trim()
        .split(/\s+/)[0];

    /* ========================================
       DASHBOARD STATISTICS
    ======================================== */

    const statistics = [
        {
            label: 'Active Book Limit',
            value: user.role === 'student'
                ? '1'
                : '—',
            icon: BookOpen
        },
        {
            label: 'Reservations',
            value: reservationCount,
            icon: CalendarCheck
        },
        {
            label: 'Unpaid Fines',
            value: unpaidFines === null
                ? '—'
                : new Intl.NumberFormat('en-PH', {
                    style: 'currency',
                    currency: 'PHP'
                }).format(unpaidFines),
            icon: Receipt
        }
    ];

    return (
        <div className="lu-dashboard">

            {/* ========================================
                QUICK ACTION
            ======================================== */}

            <div className="lu-dashboard-actions">

                <button
                    type="button"
                    className="lu-primary-button"
                    onClick={() =>
                        onNavigate('Search Books')
                    }
                >
                    <Library size={18} />
                    Browse Books
                </button>

            </div>

            {/* ========================================
                WELCOME BANNER
            ======================================== */}

            <section className="lu-welcome">

                <div>

                    <h2>
                        Welcome back, {firstName}!
                    </h2>

                    <p>
                        Find library resources, read e-books,
                        and track your borrowing.
                    </p>

                </div>

                <BookOpen
                    className="lu-welcome-icon"
                    size={100}
                    strokeWidth={1}
                    aria-hidden="true"
                />

            </section>

            {/* ========================================
                DASHBOARD STATISTICS
            ======================================== */}

            <section
                className="lu-statistics"
                aria-label="Library statistics"
            >

                {statistics.map((stat) => {

                    const Icon = stat.icon;

                    return (
                        <article
                            className="lu-stat-card"
                            key={stat.label}
                        >

                            <div className="lu-stat-icon">

                                <Icon
                                    size={22}
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />

                            </div>

                            <div className="lu-stat-info">

                                <strong>
                                    {stat.value}
                                </strong>

                                <span>
                                    {stat.label}
                                </span>

                            </div>

                        </article>
                    );
                })}

            </section>

            {/* ========================================
                RECOMMENDED BOOKS
            ======================================== */}

            <section className="lu-section">

                <div className="lu-section-heading">

                    <h2>Recommended for You</h2>

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={() =>
                            onNavigate('Book Categories')
                        }
                    >
                        View Categories
                        <ArrowRight size={15} />
                    </button>

                </div>

                <div className="lu-book-grid">

                    {updatedRecommendedBooks.map((book) => (

                        <article
                            className="lu-book-card"
                            key={book.id}
                        >

                            <div className="lu-book-info">

                                {/* Book cover */}

                                <div
                                    className={
                                        `lu-book-cover ${book.color}`
                                    }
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

                                    <p>{book.category}</p>

                                    {/* Dynamic availability */}

                                    <span
                                        className={`lu-book-status status-${
                                            book.status
                                                .toLowerCase()
                                                .replace(/\s+/g, '-')
                                        } ${
                                            book.status === 'Reserved'
                                                ? 'is-reserved'
                                                : ''
                                        }`}
                                    >
                                        {book.status}
                                    </span>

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

            </section>

        </div>
    );
}
