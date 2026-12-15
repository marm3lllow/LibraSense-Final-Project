import {
    useState,
    useSyncExternalStore
} from 'react';

import {
    BookOpen,
    Info
} from 'lucide-react';

import {
    subscribeCatalog,
    getCatalogSnapshot,
    getEffectiveBookStatus
} from '../../data/books';

import {
    getAllLoans
} from '../../services/loan.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/collection-oversight.css';

/* ========================================
   COLLECTION OVERSIGHT PROPERTIES
======================================== */

interface CollectionOversightPageProps {

    searchQuery: string;

    reservedBookIds: string[];

    borrowedBookIds: string[];

    reservationLoadError?: boolean;

    loanLoadError?: boolean;

}

const resourceFilters = [

    'All Resources',
    'Physical',
    'E-Resources'

] as const;

type ResourceFilter =
    (typeof resourceFilters)[number];

/* ========================================
   COLLECTION OVERSIGHT PAGE
======================================== */

export default function CollectionOversightPage({

    searchQuery,
    reservedBookIds,
    borrowedBookIds,
    reservationLoadError = false,
    loanLoadError = false

}: CollectionOversightPageProps) {

    const catalog = useSyncExternalStore(

        subscribeCatalog,
        getCatalogSnapshot

    );

    const [filter, setFilter] =
        useState<ResourceFilter>('All Resources');
    
    const [now] = useState(() => Date.now());

    /* ========================================
       COLLECTION STATISTICS
    ======================================== */

    const physicalBooks = catalog.filter(

        (book) =>
            book.format === 'Physical Book'

    );

    const electronicResources = catalog.filter(

        (book) =>
            book.format === 'E-book'

    );

    const categories = new Set(

        catalog.map(
            (book) => book.category
        )

    );

    /* ========================================
       RECENT BORROWING ACTIVITY
    ======================================== */

    let recentLoanBookIds = new Set<string>();

    let activityLoadError = false;

    try {

        const periodStart = now - 30 * 24 * 60 * 60 * 1000;
        recentLoanBookIds = new Set(
            getAllLoans()
                .filter((loan) => {
                    const borrowedAt =
                        Date.parse(loan.borrowedAt);

                    return (

                        borrowedAt >= periodStart &&

                        borrowedAt <= now

                    );

                })

                .map( (loan) => loan.bookId )

        );

    } catch {

        activityLoadError = true;

    }

    const noRecentLoans = physicalBooks.filter(

        (book) =>
            !recentLoanBookIds.has(book.id)

    ).length;

    /* ========================================
       STATISTIC CARDS
    ======================================== */

    const statistics = [

        {
            label: 'Physical Books',
            value: physicalBooks.length,
            color: 'blue'
        },

        {
            label: 'E-Resources',
            value: electronicResources.length,
            color: 'purple'
        },

        {
            label: 'Categories',
            value: categories.size,
            color: 'cyan'
        },

        {
            label: 'No Recent Loans',
            value: activityLoadError
                ? '—'
                : noRecentLoans,
            color: 'lavender'
        }

    ];

    /* ========================================
       GLOBAL SEARCH AND RESOURCE FILTERS
    ======================================== */

    const query =
        searchQuery.trim().toLowerCase();

    const filteredBooks = catalog.filter(

        (book) => {

            const matchesSearch = [

                book.title,
                book.author,
                book.id,
                book.category,
                book.callNumber

            ].some(

                (value) =>
                    value.toLowerCase()
                        .includes(query)

            );

            const matchesResource =

                filter === 'All Resources' ||

                (
                    filter === 'Physical' &&
                    book.format === 'Physical Book'
                ) ||

                (
                    filter === 'E-Resources' &&
                    book.format === 'E-book'
                );

            return (

                matchesSearch &&
                matchesResource

            );

        }

    );

    const availabilityLoadError =

        reservationLoadError ||
        loanLoadError;

    /* ========================================
       PAGE CONTENT
    ======================================== */

    return (

        <div className="hd-page co-page">

            {/* ========================================
                COLLECTION STATISTICS
            ======================================== */}

            <section
                className="hd-statistics co-statistics"
                aria-label="Collection statistics"
            >

                {statistics.map((stat) => (

                    <article
                        key={stat.label}
                        className={`hd-stat-card co-stat-card hd-${stat.color}`}
                    >

                        <strong>

                            {typeof stat.value === 'number'
                                ? stat.value.toLocaleString('en-PH')
                                : stat.value}

                        </strong>

                        <span>

                            {stat.label}

                        </span>

                    </article>

                ))}

            </section>

            {/* ========================================
                DATA LOADING ERROR
            ======================================== */}

            {(availabilityLoadError ||
                activityLoadError) && (

                <div
                    className="hd-notice hd-error"
                    role="alert"
                >

                    <Info size={17} />

                    <span>

                        Some library activity or
                        availability records could
                        not be loaded.

                    </span>

                </div>

            )}

            {/* ========================================
                RESOURCE FILTERS
            ======================================== */}

            <div
                className="co-filters"
                aria-label="Filter collection resources"
            >

                {resourceFilters.map((item) => (

                    <button
                        type="button"
                        key={item}
                        className={`co-filter-button ${
                            filter === item
                                ? 'is-active'
                                : ''
                        }`}
                        aria-pressed={
                            filter === item
                        }
                        onClick={() =>
                            setFilter(item)
                        }
                    >

                        {item}

                    </button>

                ))}

            </div>

            {/* ========================================
                COLLECTION OVERVIEW
            ======================================== */}

            <section className="co-panel">

                <div className="co-panel-heading">

                    <h2>

                        Collection Overview

                    </h2>

                    <span className="co-record-count">

                        {filteredBooks.length}

                        {' '}

                        {filteredBooks.length === 1
                            ? 'record'
                            : 'records'}

                    </span>

                </div>

                {/* ========================================
                    EMPTY STATE
                ======================================== */}

                {filteredBooks.length === 0 ? (

                    <div className="co-empty">

                        <BookOpen
                            size={42}
                            strokeWidth={1.4}
                        />

                        <h3>

                            No matching resources

                        </h3>

                        <p>

                            Try another search or
                            resource filter.

                        </p>

                    </div>

                ) : (

                    <div className="co-table-wrapper">

                        <table className="co-table">

                            <thead>

                                <tr>

                                    <th scope="col">

                                        Resource

                                    </th>

                                    <th scope="col">

                                        Category

                                    </th>

                                    <th scope="col">

                                        Format

                                    </th>

                                    <th scope="col">

                                        Status

                                    </th>

                                </tr>

                            </thead>

                            <tbody>

                                {filteredBooks.map((book) => {

                                    const status =

                                        availabilityLoadError &&
                                        book.format === 'Physical Book'

                                            ? 'Unavailable'

                                            : getEffectiveBookStatus(

                                                book,
                                                reservedBookIds,
                                                borrowedBookIds

                                            );

                                    const statusClass = status
                                        .toLowerCase()
                                        .replace(/\s+/g, '-');

                                    return (

                                        <tr key={book.id}>

                                            {/* Resource */}

                                            <td>

                                                <div className="co-resource">

                                                    <strong>

                                                        {book.title}

                                                    </strong>

                                                    <small>

                                                        {book.id}

                                                    </small>

                                                </div>

                                            </td>

                                            {/* Category */}

                                            <td>

                                                {book.category}

                                            </td>

                                            {/* Format */}

                                            <td>

                                                {book.format === 'Physical Book'

                                                    ? 'Print'

                                                    : 'E-book'}

                                            </td>

                                            {/* Availability */}

                                            <td>

                                                <span
                                                    className={`co-status co-status-${statusClass}`}
                                                >

                                                    {status}

                                                </span>

                                            </td>

                                        </tr>

                                    );

                                })}

                            </tbody>

                        </table>

                    </div>

                )}

            </section>

            {/* ========================================
                COLLECTION INFORMATION
            ======================================== */}

            <div className="hd-notice">

                <Info size={17} />

                <span>

                    No Recent Loans refers to physical
                    books without recorded borrowing
                    activity in the last 30 days.
                    Statistics are based on locally
                    recorded library data.

                </span>

            </div>

        </div>

    );

}