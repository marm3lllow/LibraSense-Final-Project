import { useEffect, useState } from 'react';
import { ChevronDown, Download, Info, ShieldCheck } from 'lucide-react';
import type { User } from '../../types/user';
import type { AuditCategory, AuditRecord } from '../../services/audit.service';
import {
    auditCategories,
    exportAuditCsv,
    formatAuditDate,
    getAuditRecords
} from '../../services/audit.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/audit-history.css';

interface AuditHistoryPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
}

type ActivityFilter = 'all' | AuditCategory;

function loadAudit(user: User) {
    try {
        return { ...getAuditRecords(user), error: '' };
    } catch {
        return {
            records: [] as AuditRecord[],
            unavailable: [] as string[],
            error: 'Unable to load audit history.'
        };
    }
}

/* ========================================
   AUDIT HISTORY PAGE
======================================== */

export default function AuditHistoryPage({
    user,
    searchQuery,
    onSearchChange
}: AuditHistoryPageProps) {
    const [data, setData] = useState(() => loadAudit(user));
    const [activity, setActivity] = useState<ActivityFilter>('all');
    const [feedback, setFeedback] = useState('');
    const [exportError, setExportError] = useState(false);

    useEffect(() => {
        function refresh() {
            setData(loadAudit(user));
        }

        window.addEventListener('storage', refresh);
        window.addEventListener('focus', refresh);
        window.addEventListener('librasense:audit-updated', refresh);
        window.addEventListener('librasense:archive-review-updated', refresh);

        return () => {
            window.removeEventListener('storage', refresh);
            window.removeEventListener('focus', refresh);
            window.removeEventListener('librasense:audit-updated', refresh);
            window.removeEventListener('librasense:archive-review-updated', refresh);
        };
    }, [user]);

    const query = searchQuery.trim().toLowerCase();

    const filteredRecords = data.records.filter(record => {
        const matchesActivity = activity === 'all' || record.category === activity;
        const matchesSearch = [record.actor, record.action, record.result, record.category]
            .some(value => value.toLowerCase().includes(query));

        return matchesActivity && matchesSearch;
    });

    function handleExport() {
        setFeedback('');
        setExportError(false);

        try {
            exportAuditCsv(user, filteredRecords);
            setFeedback('CSV export started.');
        } catch (error) {
            setExportError(true);
            setFeedback(error instanceof Error ? error.message : 'Unable to export audit records.');
        }
    }

    return (
        <div className="hd-page ah-page">

            <div className="hd-notice">
                <Info size={17} aria-hidden="true" />
                <span>
                    Administrative actions are recorded for review.
                    Log entries are read-only in this prototype.
                </span>
            </div>

            {data.error && (
                <div className="hd-notice hd-error" role="alert">{data.error}</div>
            )}

            {data.unavailable.length > 0 && (
                <div className="hd-notice hd-error" role="alert">
                    Some records could not be loaded: {data.unavailable.join(', ')}.
                </div>
            )}

            {feedback && (
                <div className={`hd-notice${exportError ? ' hd-error' : ''}`} role={exportError ? 'alert' : 'status'}>
                    {feedback}
                </div>
            )}

            <section className="ah-panel">

                {/* PANEL HEADER AND EXPORT */}

                <div className="ah-heading">
                    <h2>Recent audit records</h2>

                    <div className="ah-heading-actions">
                        <span className="ah-count">
                            {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'}
                        </span>

                        <button
                            type="button"
                            className="lu-outline-button ah-export"
                            disabled={!filteredRecords.length || Boolean(data.error) || data.unavailable.length > 0}
                            onClick={handleExport}
                        >
                            <Download size={16} aria-hidden="true" />
                            Export
                        </button>
                    </div>
                </div>

                {/* SEARCH AND ACTIVITY FILTER */}

                <div className="ah-toolbar">
                    <input
                        type="search"
                        aria-label="Search audit records"
                        placeholder="Search action or staff"
                        value={searchQuery}
                        onChange={event => onSearchChange(event.target.value)}
                    />

                    <div className="ah-select-wrapper">
                        <select
                            aria-label="Filter audit activity"
                            value={activity}
                            onChange={event => setActivity(event.target.value as ActivityFilter)}
                        >
                            <option value="all">All activities</option>
                            {auditCategories.map(category => (
                                <option key={category} value={category}>{category}</option>
                            ))}
                        </select>
                        <ChevronDown className="ah-chevron" size={16} strokeWidth={1.8} aria-hidden="true" />
                    </div>
                </div>

                {/* AUDIT TABLE */}

                <div className="ah-table-wrapper">
                    <table className="ah-table">
                        <thead>
                            <tr>
                                <th scope="col">Date / Time</th>
                                <th scope="col">User</th>
                                <th scope="col">Action</th>
                                <th scope="col">Result</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRecords.map(record => (
                                <tr key={record.id}>
                                    <td className="ah-date">{formatAuditDate(record.loggedAt)}</td>
                                    <td>{record.actor}</td>
                                    <td>{record.action}</td>
                                    <td>
                                        <span className={`ah-result ah-result-${record.result.toLowerCase()}`}>
                                            {record.result}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {!filteredRecords.length && (
                    <div className="ah-empty">
                        <ShieldCheck size={36} strokeWidth={1.5} aria-hidden="true" />
                        <strong>{data.error || data.unavailable.length ? 'No readable matching records' : 'No matching audit records'}</strong>
                        <p>Recorded administrative activities will appear here.</p>
                    </div>
                )}
            </section>

            <div className="hd-notice">
                <Info size={17} aria-hidden="true" />
                <span>
                    Browser-local history includes saved account changes, archive decisions and retained report previews.
                    Older unrecorded actions cannot be recovered. Catalog and policy events require logging at the action source.
                </span>
            </div>
        </div>
    );
}