
import { useState } from 'react';

import {
    Search,
    RotateCcw,
    SlidersHorizontal,
    BookOpen,
    ChevronRight
} from 'lucide-react';

import {
    bookCatalog,
    bookCategories,
    applyReservationAvailability, getBookSubjects, bookMatchesCategory
} from '../../data/books';

import '../../styles/library-user.css';


interface SearchBooksPageProps {
    searchQuery: string;
    onSearchChange: (query: string) => void;
    initialCategory: string;
    onCategoryChange: (category: string) => void;
    onViewBook: (bookId: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
}


export default function SearchBooksPage({
    searchQuery,
    onSearchChange,
    initialCategory,
    onCategoryChange,
    onViewBook,
    reservedBookIds,
    borrowedBookIds
}: SearchBooksPageProps) {

    /* ========================================
       SEARCH STATES
    ======================================== */

    const query = searchQuery;
    const [category, setCategory] = useState(initialCategory);
    const [year, setYear] = useState('');
    const [availability, setAvailability] = useState('');
    const [filtersOpen, setFiltersOpen] = useState(false);

    const activeFilterCount = [
        category,
        year,
        availability
    ].filter(Boolean).length;

    /* ========================================
       REAL-TIME FILTERING
    ======================================== */

    const term = query.trim().toLowerCase();

    
    const updatedCatalog = applyReservationAvailability(
        bookCatalog,
        reservedBookIds,
        borrowedBookIds
    );


    const filteredBooks = updatedCatalog.filter((book) => {

        const matchesQuery =
            book.title.toLowerCase().includes(term) ||
            book.author.toLowerCase().includes(term) ||
            book.callNumber.toLowerCase().includes(term) ||
            book.shelfLocation.toLowerCase().includes(term);

        const matchesCategory =
            !category ||
            bookMatchesCategory(book, category);

        const matchesYear =
            !year ||
            String(book.year) === year;

        const matchesAvailability =
            !availability ||
            book.status === availability ||
            `format:${book.format}` === availability;

        return (
            matchesQuery &&
            matchesCategory &&
            matchesYear &&
            matchesAvailability
        );
    });

    const resultText =
        `${filteredBooks.length} ${
            filteredBooks.length === 1
                ? 'book found'
                : 'books found'
        }`;

    function getStatusClass(status: string) {
        return `lu-book-status status-${
            status.toLowerCase().replace(/\s+/g, '-')
        }`;
    }

    /* ========================================
       RESET FILTERS
    ======================================== */

    function resetFilters() {
        setCategory('');
        setYear('');
        setAvailability('');

        onSearchChange('');
        onCategoryChange('');
    }

    return (
        <div className="lu-search-page">

            {/* ========================================
                SEARCH AND FILTER PANEL
            ======================================== */}

            <form
                className={`lu-section lu-search-panel ${
                    filtersOpen ? 'filters-open' : ''
                }`}
                onSubmit={(event) => event.preventDefault()}
            >

                <div className="lu-search-fields">

                    {/* Desktop search input */}

                    <div className="lu-search-field lu-desktop-search-field">

                        <label htmlFor="book-search">
                            Search by title, author,
                            call number or shelf location
                        </label>

                        <div className="lu-catalog-search-input">

                            <Search
                                size={17}
                                aria-hidden="true"
                            />

                            <input
                                id="book-search"
                                name="book-search"
                                type="search"
                                placeholder="Search books..."
                                value={query}
                                onChange={(event) =>
                                    onSearchChange(event.target.value)
                                }
                            />

                        </div>
                    </div>

                    {/* Mobile filter toolbar */}

                    <div className="lu-mobile-search-toolbar">

                        <strong aria-live="polite">
                            {resultText}
                        </strong>

                        <button
                            type="button"
                            className={`lu-mobile-filter-button ${
                                filtersOpen ? 'is-open' : ''
                            }`}
                            aria-expanded={filtersOpen}
                            onClick={() =>
                                setFiltersOpen(
                                    (current) => !current
                                )
                            }
                        >
                            <SlidersHorizontal size={17} />

                            Filter

                            {activeFilterCount > 0 && (
                                <span className="lu-filter-count">
                                    {activeFilterCount}
                                </span>
                            )}
                        </button>

                    </div>

                    {/* Category / Subject */}

                    <div className="lu-search-field lu-mobile-filter-field">

                        <label htmlFor="book-category">
                            Category / Subject
                        </label>

                        <select
                            id="book-category"
                            name="book-category"
                            value={category}
                            onChange={(event) => {
                                const value = event.target.value;

                                setCategory(value);
                                onCategoryChange(value);
                            }}
                        >

                            <option value="">
                                All Categories
                            </option>

                            {bookCategories.map((item) => (
                                <option
                                    key={item}
                                    value={item}
                                >
                                    {item}
                                </option>
                            ))}

                        </select>

                    </div>

                    {/* Year of Publication */}

                    <div className="lu-search-field lu-mobile-filter-field">

                        <label htmlFor="book-year">
                            Year of Publication
                        </label>

                        <input
                            id="book-year"
                            name="book-year"
                            type="number"
                            placeholder="e.g. 2024"
                            min="1800"
                            max={new Date().getFullYear()}
                            value={year}
                            onChange={(event) =>
                                setYear(event.target.value)
                            }
                        />

                    </div>

                    {/* Availability */}

                    <div className="lu-search-field lu-mobile-filter-field">

                        <label htmlFor="book-availability">
                            Availability
                        </label>

                        <select
                            id="book-availability"
                            name="book-availability"
                            value={availability}
                            onChange={(event) =>
                                setAvailability(event.target.value)
                            }
                        >

                            <option value="">
                                All Statuses
                            </option>

                            <optgroup label="Availability">

                                <option value="Available">
                                    Available
                                </option>

                                <option value="Reserved">
                                    Reserved
                                </option>

                                <option value="Borrowed">
                                    Borrowed
                                </option>

                                <option value="In Use">
                                    In Use
                                </option>

                                <option value="Online">
                                    Online
                                </option>

                            </optgroup>

                            <optgroup label="Book Format">

                                <option value="format:Physical Book">
                                    Physical Book
                                </option>

                                <option value="format:E-book">
                                    E-book
                                </option>

                            </optgroup>

                        </select>

                    </div>

                </div>

                {/* Search footer */}

                <div className="lu-search-footer">

                    <p>
                        Results update automatically as you
                        search or select filters.
                    </p>

                    <div className="lu-search-actions">

                        <button
                            type="button"
                            className="lu-reset-button"
                            onClick={resetFilters}
                        >
                            <RotateCcw size={15} />
                            Reset Filters
                        </button>

                        <button
                            type="button"
                            className="lu-primary-button lu-mobile-filter-done"
                            onClick={() => setFiltersOpen(false)}
                        >
                            Done
                        </button>

                    </div>

                </div>

            </form>

            {/* ========================================
                MOBILE BOOK RESULTS
            ======================================== */}

            <section
                className="lu-mobile-results"
                aria-label="Book search results"
            >

                {filteredBooks.length === 0 ? (

                    <div className="lu-section lu-mobile-empty">

                        <Search size={28} />

                        <h3>No matching books</h3>

                        <p>
                            Try another search or change
                            your selected filters.
                        </p>

                        <button
                            type="button"
                            className="lu-outline-button"
                            onClick={resetFilters}
                        >
                            Reset Filters
                        </button>

                    </div>

                ) : (

                    <div className="lu-mobile-book-list">

                        {filteredBooks.map((book) => (

                            <button
                                key={book.id}
                                type="button"
                                className="lu-mobile-book-item"
                                aria-label={`View details for ${book.title}, ${book.status}`}
                                onClick={() => onViewBook(book.id)}
                            >

                                {/* Book cover and availability */}

                                <span className="lu-mobile-book-visual">

                                    <span
                                        className={`lu-mobile-book-cover ${book.color}`}
                                    >
                                        <BookOpen
                                            size={30}
                                            strokeWidth={1.5}
                                            aria-hidden="true"
                                        />
                                    </span>

                                    {/* Status below the cover */}

                                    <span className={getStatusClass(book.status)}>
                                        {book.status}
                                    </span>

                                </span>

                                {/* Book information */}

                                <span className="lu-mobile-book-info">

                                    <strong className="lu-mobile-book-title">
                                        {book.title}
                                    </strong>

                                    <span className="lu-mobile-book-author">

                                        {book.author}

                                        {book.year !== null &&
                                            ` · ${book.year}`}

                                    </span>

                                    <span className="lu-mobile-book-category">
                                        {getBookSubjects(book).join(', ')}
                                    </span>

                                    {/* Book format */}

                                    <span className="lu-mobile-book-tags">

                                        <span className="lu-mobile-book-format">
                                            {book.format}
                                        </span>

                                    </span>

                                    {/* Call number */}

                                    <span className="lu-mobile-book-location">
                                        {book.callNumber}
                                    </span>

                                    {/* Shelf location */}

                                    <span className="lu-mobile-book-location">
                                        {book.shelfLocation}
                                    </span>

                                </span>

                                {/* Details arrow */}

                                <ChevronRight
                                    size={17}
                                    className="lu-mobile-book-arrow"
                                    aria-hidden="true"
                                />

                            </button>

                        ))}

                    </div>

                )}

            </section>

            {/* ========================================
                DESKTOP AND TABLET RESULTS
            ======================================== */}

            <section className="lu-section lu-search-results">

                <div className="lu-table-wrapper">

                    <table className="lu-results-table">

                        <thead>
                            <tr>
                                <th>Book / Author</th>
                                <th>Call No. / Shelf</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>

                            {filteredBooks.length === 0 ? (

                                <tr>
                                    <td colSpan={4}>

                                        <div className="lu-no-books">

                                            <Search size={18} />

                                            No matching books in
                                            this demonstration catalog.

                                        </div>

                                    </td>
                                </tr>

                            ) : (

                                filteredBooks.map((book) => (

                                    <tr key={book.id}>

                                        {/* Book information */}

                                        <td>

                                            <strong>{book.title}</strong>

                                            <small>

                                                {book.author}

                                                {' · '}

                                                {book.year ??
                                                    'Year not specified'}

                                            </small>

                                        </td>

                                        {/* Call number and shelf */}

                                        <td>

                                            {book.callNumber}

                                            <small>
                                                {book.shelfLocation}
                                            </small>

                                        </td>

                                        {/* Availability status */}

                                        <td>
                                            <span className={getStatusClass(book.status)}>
                                                {book.status}
                                            </span>
                                        </td>

                                        {/* Book Details button */}

                                        <td>

                                            <button
                                                type="button"
                                                className="lu-outline-button"
                                                onClick={() => onViewBook(book.id)}
                                            >
                                                Details
                                            </button>

                                        </td>

                                    </tr>

                                ))

                            )}

                        </tbody>

                    </table>

                </div>

                {/* Result counter */}

                <div
                    className="lu-results-footer"
                    aria-live="polite"
                >
                    {resultText}
                </div>

            </section>

        </div>
    );
}
