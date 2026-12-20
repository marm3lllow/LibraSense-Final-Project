import {
    useEffect,
    useState,
    useSyncExternalStore
} from 'react';

import type { FormEvent } from 'react';

import {
    Package,
    Info,
    Download,
    ChevronDown
} from 'lucide-react';

import type { User } from '../../types/user';

import {
    subscribeCatalog,
    getCatalogSnapshot,
    getEffectiveBookStatus
} from '../../data/books';

import {
    getInventoryBooks,
    exportInventoryCsv
} from '../../services/inventory.service';

import { subscribeArchiveDecisions } from '../../services/archive-review.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/inventory.css';
import { CopyConditionBadges } from '../../components/CopyConditionPanel';

/* ========================================
   INVENTORY PAGE PROPERTIES
======================================== */

interface InventoryPageProps {
    user: User;
    searchQuery: string;
    initialView?: string;
    onSearchChange: (query: string) => void;
    reservedBookIds: string[];
    borrowedBookIds: string[];
    reservationLoadError?: boolean;
    loanLoadError?: boolean;
}

/* ========================================
   INVENTORY FILTERS
======================================== */

const statusFilters = [
    'All Conditions',
    'Good',
    'Damaged',
    'Missing',
    'Under Repair',
    'Withdrawn',
    'Unknown',
    'Outdated',
    'Active Titles',
    'Usable Copies',
    'Damaged / Repair',
    'Missing Copies',
    'Archived Titles'
] as const;

type InventoryFilter =
    (typeof statusFilters)[number];

/* ========================================
   INVENTORY PAGE
======================================== */

export default function InventoryPage({

    searchQuery,
    initialView = "",
    onSearchChange,
    reservedBookIds,
    borrowedBookIds,
    reservationLoadError = false,
    loanLoadError = false

}: InventoryPageProps) {

    const catalog = useSyncExternalStore(
        subscribeCatalog,
        getCatalogSnapshot
    );

    const [, setReviewRevision] = useState(0);

    useEffect(() => {
        return subscribeArchiveDecisions(() => {
            setReviewRevision(previous => previous + 1);
        });
    }, []);

    const [activeFilter, setActiveFilter] =
    useState<InventoryFilter>(initialView === 'Archived Titles' ? 'Archived Titles' : 'All Conditions');

    const [feedback, setFeedback] =
        useState('');

    const [feedbackError, setFeedbackError] =
        useState(false);

    /* ========================================
       PHYSICAL INVENTORY RECORDS
    ======================================== */

    const availabilityLoadError =
        reservationLoadError || loanLoadError;

    const records = getInventoryBooks(catalog)
        .map((record) => ({

            id: record.book.id,

            title: record.book.title,

            location:
                record.book.shelfLocation ||
                'Not assigned',

            condition: record.condition,
            copies: record.copies,

            archived: record.archived,

            status: record.archived
                ? 'Archived'
                : availabilityLoadError
                    ? 'Unavailable'
                    : getEffectiveBookStatus(
                        record.book,
                        reservedBookIds,
                        borrowedBookIds
                    )

        }));

    /* ========================================
       INVENTORY STATISTICS
    ======================================== */

    const active = records.filter(record => !record.archived);
    const unknown = active.some(record => !record.copies) || loanLoadError;
    const totalCopies = active.reduce((sum, record) => sum + (record.copies?.total ?? 0), 0);
    const usableCopies = active.reduce((sum, record) => sum + (record.copies?.usable ?? 0), 0);
    const damagedCount = active.reduce((sum, record) => sum + (record.copies ? record.copies.damaged + record.copies.repair : 0), 0);
    const missingCount = active.reduce((sum, record) => sum + (record.copies?.lost ?? 0), 0);

    const statistics = [
        {
            label: 'Total Copies',
            target: 'Active Titles' as const,
            value: unknown ? '—' : totalCopies,
            color: 'blue'
        },
        {
            label: 'Usable Copies',
            target: 'Usable Copies' as const,
            value: unknown ? '—' : usableCopies,
            color: 'purple'
        },
        {
            label: 'Damaged / Repair',
            target: 'Damaged / Repair' as const,
            value: unknown ? '—' : damagedCount,
            color: 'cyan'
        },
        {
            label: 'Missing',
            target: 'Missing Copies' as const,
            value: unknown ? '—' : missingCount,
            color: 'lavender'
        }
    ];

    /* ========================================
       SEARCH AND FILTER
    ======================================== */

    const query =
        searchQuery.trim().toLowerCase();

    const filteredRecords = records.filter(
        (record) => {

            const matchesSearch = [
                record.id,
                record.title,
                record.location,
                record.condition
            ].some(
                (value) =>
                    value.toLowerCase().includes(query)
            );

            const counts = record.copies;
            const matchesFilter = activeFilter === 'All Conditions' ||
                (activeFilter === 'Archived Titles' ? record.archived :
                activeFilter === 'Active Titles' ? !record.archived :
                activeFilter === 'Usable Copies' ? !record.archived && (counts?.usable ?? 0) > 0 :
                activeFilter === 'Damaged / Repair' ? !record.archived && Boolean(counts && counts.damaged + counts.repair > 0) :
                activeFilter === 'Missing Copies' ? !record.archived && (counts?.lost ?? 0) > 0 :
                (counts ?
                (activeFilter === 'Good' && counts.usable > 0) ||
                (activeFilter === 'Damaged' && counts.damaged > 0) ||
                (activeFilter === 'Missing' && counts.lost > 0) ||
                (activeFilter === 'Under Repair' && counts.repair > 0) ||
                (activeFilter === 'Withdrawn' && counts.withdrawn > 0)
                : record.condition === activeFilter));

            return matchesSearch && matchesFilter;
        }
    );

    /* ========================================
       EXPORT INVENTORY RECORDS
    ======================================== */

    function handleExport(
        event: FormEvent<HTMLFormElement>
    ) {

        event.preventDefault();

        if (filteredRecords.length === 0) {

            setFeedback(
                'There are no inventory records to export.'
            );

            setFeedbackError(true);

            return;
        }

        try {

            exportInventoryCsv(filteredRecords);

            setFeedback(
                'Inventory exported successfully.'
            );

            setFeedbackError(false);

        } catch {

            setFeedback(
                'Unable to export inventory records.'
            );

            setFeedbackError(true);
        }
    }

    /* ========================================
       PAGE CONTENT
    ======================================== */

    return (

        <div className="hd-page inv-page">

            {/* INVENTORY STATISTICS */}

            <section
                className="hd-statistics inv-statistics"
                aria-label="Inventory statistics"
            >

                {statistics.map((stat) => (

                    <button
                        type="button"
                        key={stat.label}
                        className={`hd-stat-card inv-stat-card hd-${stat.color}`}
                        onClick={() => setActiveFilter(stat.target)}
                        aria-pressed={activeFilter === stat.target}
                    >

                        <strong>
                            {typeof stat.value === 'number'
                                ? stat.value.toLocaleString('en-PH')
                                : stat.value}
                        </strong>

                        <span>{stat.label}</span>

                    </button>

                ))}

            </section>

            {/* FEEDBACK MESSAGE */}

            {feedback && (

                <div
                    className={`inv-feedback ${
                        feedbackError
                            ? 'inv-feedback-error'
                            : 'inv-feedback-success'
                    }`}
                    role={feedbackError ? 'alert' : 'status'}
                >
                    {feedback}
                </div>

            )}

            {/* LOADING ERROR */}

            {availabilityLoadError && (

                <div
                    className="hd-notice hd-error"
                    role="alert"
                >

                    <Info size={17} />

                    <span>
                        Some circulation records could
                        not be loaded.
                    </span>

                </div>

            )}

            {/* INVENTORY RECORDS */}

            <section className="inv-panel">

                <form
                    id="inventory-export-form"
                    onSubmit={handleExport}
                    hidden
                />

                {/* PANEL HEADER */}

                <div className="inv-panel-heading">

                    <h2>{activeFilter === "All Conditions" ? "Inventory Records" : `Inventory Records — ${activeFilter}`}</h2>

                    <div className="inv-heading-actions">

                        <span className="inv-record-count">

                            {filteredRecords.length}
                            {' '}
                            {filteredRecords.length === 1
                                ? 'record'
                                : 'records'}

                        </span>

                        <button
                            type="submit"
                            form="inventory-export-form"
                            className="lu-outline-button inv-export-button"
                        >

                            <Download size={16} />

                            Export

                        </button>

                    </div>

                </div>

                {/* SEARCH AND FILTER TOOLBAR */}

                <div className="inv-toolbar">

                    <input
                        type="search"
                        className="inv-search"
                        placeholder="Search title or book ID"
                        aria-label="Search inventory"
                        value={searchQuery}
                        onChange={(event) =>
                            onSearchChange(event.target.value)
                        }
                    />

                    <div className="inv-select-wrapper">

                        <select
                            className="inv-filter"
                            aria-label="Filter inventory condition"
                            value={activeFilter}
                            onChange={(event) =>
                                setActiveFilter(event.target.value as InventoryFilter)
                            }
                        >

                            {statusFilters.map((status) => (

                                <option
                                    key={status}
                                    value={status}
                                >
                                    {status}
                                </option>

                            ))}

                        </select>

                        <ChevronDown
                            className="inv-select-chevron"
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />

                    </div>

                </div>

                {/* EMPTY STATE */}

                {filteredRecords.length === 0 ? (

                    <div className="inv-empty">

                        <Package
                            size={42}
                            strokeWidth={1.4}
                        />

                        <h3>
                            No matching inventory records
                        </h3>

                        <p>
                            Try another search or inventory filter.
                        </p>

                    </div>

                ) : (

                    <div className="inv-table-wrapper">

                        <table className="inv-table">

                            <thead>

                                <tr>
                                    <th scope="col">Book ID</th>
                                    <th scope="col">Book</th>
                                    <th scope="col">Location</th>
                                    <th scope="col">Total</th>
                                    <th scope="col">Usable</th>
                                    <th scope="col">Condition</th>
                                </tr>

                            </thead>

                            <tbody>

                                {filteredRecords.map((record) => (

                                    <tr key={record.id}>

                                        <td>
                                            {record.id}
                                        </td>

                                        <td>
                                            {record.title}
                                        </td>

                                        <td>
                                            {record.location}
                                        </td>

                                        <td>{record.copies?.total ?? '—'}</td>
                                        <td>{record.copies?.usable ?? '—'}</td>
                                        <td>

                                            {record.archived && <span className="hd-archived-label">Archived</span>}
                                            {record.copies ? <CopyConditionBadges summary={record.copies} /> : <span
                                                className={`inv-condition-badge inv-condition-${
                                                    record.condition
                                                        .toLowerCase()
                                                        .replace(/\s+/g, '-')
                                                }`}
                                            >

                                                {record.condition}

                                            </span>}

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

            </section>

            {/* INVENTORY INFORMATION */}

            <div className="hd-notice">

                <Info size={17} />

                <span>
                    Active catalog totals include withdrawn copies for inventory history.
                    Good means no verified unavailable-copy report; it is not a physical inspection.
                    Usable does not mean immediately available to borrow. A pending or declined copy withdrawal does not return a lost or damaged copy to stock.
                    Archived title records remain separate.
                </span>

            </div>

        </div>

    );
}
