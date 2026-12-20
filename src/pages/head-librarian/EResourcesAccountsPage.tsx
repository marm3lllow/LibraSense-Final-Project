import {
    useEffect,
    useState,
    useSyncExternalStore
} from 'react';

import {
    BookOpen,
    Info,
    Users
} from 'lucide-react';

import type { User } from '../../types/user';

import {
    getCatalogSnapshot,
    subscribeCatalog
} from '../../data/books';

import { getEResourcesOverview } from '../../services/e-resources.service';
import type { EResourcesOverview } from '../../services/e-resources.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/e-resources.css';

/* ========================================
   PAGE PROPERTIES
======================================== */

interface EResourcesAccountsPageProps {
    user: User;
    searchQuery: string;
}

type OverviewTab = 'E-Resources' | 'Accounts';

const tabs: OverviewTab[] = ['E-Resources', 'Accounts'];

/* ========================================
   E-RESOURCES AND ACCOUNTS PAGE
======================================== */

export default function EResourcesAccountsPage({
    user,
    searchQuery
}: EResourcesAccountsPageProps) {

    const catalog = useSyncExternalStore(
        subscribeCatalog,
        getCatalogSnapshot
    );

    const [activeTab, setActiveTab] =
        useState<OverviewTab>('E-Resources');

    const [statusFilter, setStatusFilter] = useState('');
    const [, refresh] = useState(0);

    useEffect(() => {
        const update = () => refresh((value) => value + 1);

        window.addEventListener('focus', update);
        window.addEventListener('storage', update);

        return () => {
            window.removeEventListener('focus', update);
            window.removeEventListener('storage', update);
        };
    }, []);

    let overview: EResourcesOverview | null = null;

    try {
        overview = getEResourcesOverview(user, catalog);
    } catch {
        // Do not present failed data loads as zero records.
    }

    const statistics = [
        {
            label: 'Published E-Resources',
            tab: 'E-Resources' as const,
            target: 'published',
            value: overview?.published ?? '—',
            color: 'blue'
        },
        {
            label: 'Unpublished',
            tab: 'E-Resources' as const,
            target: 'unpublished',
            value: overview?.unpublished ?? '—',
            color: 'purple'
        },
        {
            label: 'Accounts Pending',
            tab: 'Accounts' as const,
            target: 'pending',
            value: overview?.pending ?? '—',
            color: 'cyan'
        },
        {
            label: 'Public Downloads',
            tab: null,
            target: '',
            value: '—',
            color: 'lavender'
        }
    ];

    const records = activeTab === 'E-Resources'
        ? overview?.resources ?? []
        : overview?.accounts ?? [];

    const query = searchQuery.trim().toLowerCase();

    const filteredRecords = records.filter((record) =>
        (!statusFilter || record.status.toLowerCase() === statusFilter) &&
        [
            record.id,
            record.item,
            record.category,
            record.access,
            record.status
        ].some((value) => value.toLowerCase().includes(query))
    );

    const EmptyIcon = activeTab === 'E-Resources' ? BookOpen : Users;

    /* ========================================
       PAGE CONTENT
    ======================================== */

    return (
        <div className="hd-page er-page">

            {/* STATISTICS */}

            <section className="hd-statistics" aria-label="Resource and account statistics">
                {statistics.map((stat) => (
                    <button
                        type="button"
                        key={stat.label}
                        className={`hd-stat-card hd-${stat.color}`}
                        onClick={() => {
                            if (stat.tab) {
                                setActiveTab(stat.tab);
                                setStatusFilter(stat.target);
                            }
                        }}
                        aria-pressed={stat.tab !== null && activeTab === stat.tab && statusFilter === stat.target}
                        disabled={stat.tab === null}
                        title={stat.tab === null ? "Public downloads are not tracked in this prototype" : undefined}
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

            {/* OVERSIGHT TABS */}

            <div className="er-tabs" role="group" aria-label="Oversight view">
                {tabs.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        className={`er-tab ${activeTab === tab ? 'er-tab-active' : ''}`}
                        aria-pressed={activeTab === tab}
                        onClick={() => { setActiveTab(tab); setStatusFilter(""); }}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {statusFilter && (
                <div className="hd-filter-summary" role="status">
                    <span>Showing: {statusFilter} {activeTab.toLowerCase()}</span>
                    <button type="button" className="hd-detail-link" onClick={() => setStatusFilter('')}>Clear filter</button>
                </div>
            )}

            {/* RESOURCE AND ACCOUNT RECORDS */}

            <section className="er-panel">
                <div className="er-heading">
                    <h2>Resources and account oversight</h2>
                    {overview && (
                        <span>
                            {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'}
                        </span>
                    )}
                </div>

                {!overview ? (
                    <div className="er-empty" role="alert">
                        <Info size={28} aria-hidden="true" />
                        <strong>Unable to load oversight records</strong>
                        <p>Refresh the page and try again.</p>
                    </div>
                ) : filteredRecords.length === 0 ? (
                    <div className="er-empty">
                        <EmptyIcon size={36} strokeWidth={1.5} aria-hidden="true" />
                        <strong>
                            {query ? 'No matching records' : `No ${activeTab.toLowerCase()} recorded`}
                        </strong>
                        <p>{query ? 'Try another search in the top search bar.' : 'Records will appear when available.'}</p>
                    </div>
                ) : (
                    <div className="er-table-wrapper">
                        <table className="er-table">
                            <thead>
                                <tr>
                                    <th scope="col">Item</th>
                                    <th scope="col">Category / Role</th>
                                    <th scope="col">Access</th>
                                    <th scope="col">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRecords.map((record) => (
                                    <tr key={record.id}>
                                        <td>
                                            <div className="er-item">
                                                <strong>{record.item}</strong>
                                                <small>{record.id}</small>
                                            </div>
                                        </td>
                                        <td>{record.category}</td>
                                        <td>{record.access}</td>
                                        <td>
                                            <span className={`er-status er-status-${record.status.toLowerCase()}`}>
                                                {record.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* OVERSIGHT INFORMATION */}

            <div className="hd-notice">
                <Info size={17} aria-hidden="true" />
                <span>
                    Oversight only: uploading and routine updates remain librarian tasks.
                    Publication status reflects current catalog and reader availability.
                    Public downloads are not tracked in this prototype.
                </span>
            </div>
        </div>
    );
}
