import { useEffect, useRef, useState } from 'react';
import { Archive, Info, X } from 'lucide-react';
import type { FormEvent } from 'react';
import type { User } from '../../types/user';
import { subscribeCatalog } from '../../data/books';
import {
    getArchiveReview,
    recordArchiveDecision
} from '../../services/archive-review.service';
import type {
    ArchiveReviewRecord,
    ArchiveDecision,
    ReviewStatus
} from '../../services/archive-review.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/archive-review.css';

interface ArchiveReviewPageProps {
    user: User;
    searchQuery: string;
    onViewArchived: () => void;
}

const tabs: ReviewStatus[] = ['Pending', 'Approved', 'Rejected'];

function loadReview(user: User) {
    try {
        return { ...getArchiveReview(user), error: '' };
    } catch (error) {
        return {
            records: [] as ArchiveReviewRecord[],
            archivedCount: 0,
            usageUnavailable: false,
            error: error instanceof Error ? error.message : 'Unable to load archive records.'
        };
    }
}

function displayDate(value: string | null): string {
    return value
        ? new Date(value).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Manila'
        })
        : 'Not recorded';
}

export default function ArchiveReviewPage({
    user,
    searchQuery,
    onViewArchived
}: ArchiveReviewPageProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [data, setData] = useState(() => loadReview(user));
    const [activeTab, setActiveTab] = useState<ReviewStatus>('Pending');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [decision, setDecision] = useState<ArchiveDecision>('Approved');
    const [note, setNote] = useState('');
    const [feedback, setFeedback] = useState('');
    const [feedbackError, setFeedbackError] = useState(false);

    useEffect(() => {
        function refresh() {
            setData(loadReview(user));
        }

        const unsubscribe = subscribeCatalog(refresh);
        window.addEventListener('storage', refresh);
        window.addEventListener('focus', refresh);

        return () => {
            unsubscribe();
            window.removeEventListener('storage', refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [user]);

    const statistics = [
        { label: 'Pending Review', target: 'Pending' as const, value: data.records.filter(record => record.status === 'Pending').length, color: 'blue' },
        { label: 'Approved', target: 'Approved' as const, value: data.records.filter(record => record.status === 'Approved').length, color: 'purple' },
        { label: 'Rejected', target: 'Rejected' as const, value: data.records.filter(record => record.status === 'Rejected').length, color: 'cyan' },
        { label: 'Archived', target: 'Archived' as const, value: data.archivedCount, color: 'lavender' }
    ];

    const query = searchQuery.trim().toLowerCase();
    const filteredRecords = data.records.filter(record =>
        record.status === activeTab &&
        [record.title, record.bookId, record.author, record.reason].some(value =>
            value.toLowerCase().includes(query)
        )
    );
    const selected = data.records.find(record => record.id === selectedId);
    const isReviewOpen = Boolean(selected);

    /* ========================================
       NATIVE REVIEW MODAL
    ======================================== */

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (isReviewOpen && !dialog.open) {
            dialog.showModal();
        } else if (!isReviewOpen && dialog.open) {
            dialog.close();
        }
    }, [isReviewOpen]);

    function closeReview() {
        setSelectedId(null);
        setFeedback('');
        setFeedbackError(false);
    }


    function openReview(record: ArchiveReviewRecord) {
        setSelectedId(record.id);
        setDecision('Approved');
        setNote('');
        setFeedback('');
    }

    function handleDecision(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!selected || selected.status !== 'Pending') return;

        try {
            const reviewed = recordArchiveDecision(user, selected.id, decision, note);
            setData(loadReview(user));
            setSelectedId(null);
            setActiveTab(reviewed.status);
            setFeedback(
                reviewed.status === 'Approved'
                    ? 'Archive approved. The inventory condition has been updated.'
                    : 'Archive rejected. The inventory condition remains Good.'
            );
            setFeedbackError(false);
        } catch (error) {
            setData(loadReview(user));
            setFeedback(error instanceof Error ? error.message : 'Unable to save the decision.');
            setFeedbackError(true);
        }
    }

    return (
        <div className="hd-page ar-page">

            {/* ARCHIVE STATISTICS */}

            <section className="hd-statistics" aria-label="Archive statistics">
                {statistics.map(stat => (
                    <button type="button" key={stat.label} className={`hd-stat-card hd-${stat.color}`}
                        aria-pressed={stat.target === 'Archived' ? undefined : activeTab === stat.target}
                        onClick={() => {
                            if (stat.target === 'Archived') onViewArchived();
                            else {
                                setActiveTab(stat.target);
                                setSelectedId(null);
                                setFeedback('');
                            }
                        }}>
                        <strong>{data.error ? '—' : stat.value.toLocaleString('en-PH')}</strong>
                        <span>{stat.label}</span>
                    </button>
                ))}
            </section>

            {data.error && (
                <div className="hd-notice hd-error" role="alert">
                    <Info size={17} />
                    <span>{data.error}</span>
                </div>
            )}

            {data.usageUnavailable && (
                <div className="hd-notice" role="status">
                    <Info size={17} />
                    <span>Some borrowing activity could not be loaded. Missing usage dates are not proof that a book was unused.</span>
                </div>
            )}

            {feedback && !selected && (
                <div className={`ar-feedback ${feedbackError ? 'ar-error' : 'ar-success'}`} role={feedbackError ? 'alert' : 'status'}>
                    {feedback}
                </div>
            )}

            {/* ARCHIVE STATUS TABS */}

            <div className="ar-tabs" aria-label="Filter archive requests">
                {tabs.map(tab => (
                    <button
                        key={tab}
                        type="button"
                        aria-pressed={activeTab === tab}
                        className={`ar-tab ${activeTab === tab ? 'ar-tab-active' : ''}`}
                        onClick={() => {
                            setActiveTab(tab);
                            setSelectedId(null);
                            setFeedback('');
                        }}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* ARCHIVE REVIEW DETAILS */}

            <dialog
                ref={dialogRef}
                className="ar-panel ar-review-modal"
                aria-labelledby="archive-details-title"
                onCancel={(event) => {
                    event.preventDefault();
                    closeReview();
                }}
            >
                {selected && (
                    <>
                    <div className="ar-heading ar-heading-actions">
                        <h2 id="archive-details-title">Archive Review Details</h2>
                        <button type="button" className="ar-close" aria-label="Close review details" onClick={closeReview}>
                            <X size={19} />
                        </button>
                    </div>
                    <div className="ar-details">
                        {feedback && feedbackError && (
                            <div className="ar-feedback ar-error" role="alert">
                                {feedback}
                            </div>
                        )}
                        <dl className="ar-detail-grid">
                            <div><dt>Book ID</dt><dd>{selected.bookId}</dd></div>
                            <div><dt>Title</dt><dd>{selected.title}</dd></div>
                            <div><dt>Author</dt><dd>{selected.author}</dd></div>
                            <div><dt>Archive reason</dt><dd>{selected.reason}</dd></div>
                            <div><dt>Withdrawn on</dt><dd>{displayDate(selected.archivedAt)}</dd></div>
                            <div><dt>Last Used</dt><dd>{displayDate(selected.lastUsed)}</dd></div>
                        </dl>
                        {selected.status === 'Pending' ? (
                            <form className="ar-review-form" onSubmit={handleDecision}>
                                <fieldset>
                                    <legend>Decision</legend>
                                    <label>
                                        <input type="radio" name="archive-decision" checked={decision === 'Approved'} onChange={() => setDecision('Approved')} />
                                        Approve
                                    </label>
                                    <label>
                                        <input type="radio" name="archive-decision" checked={decision === 'Rejected'} onChange={() => setDecision('Rejected')} />
                                        Reject
                                    </label>
                                </fieldset>
                                <label className="ar-note-label">
                                    {decision === 'Rejected' ? 'Rejection reason (required)' : 'Review note (optional)'}
                                    <textarea value={note} onChange={event => setNote(event.target.value)} required={decision === 'Rejected'} maxLength={500} rows={3} />
                                </label>
                                {decision === 'Rejected' && <p className="ar-muted">The inventory condition remains Good. The book stays unavailable until staff verify it is safe to restore.</p>}
                                <div className="ar-form-actions">
                                    <button type="button" className="lu-outline-button" onClick={closeReview}>Cancel</button>
                                    <button type="submit" className="lu-primary-button" disabled={Boolean(data.error)}>Confirm {decision === 'Approved' ? 'Approval' : 'Rejection'}</button>
                                </div>
                            </form>
                        ) : (
                            <dl className="ar-detail-grid">
                                <div><dt>Decision</dt><dd>{selected.status}</dd></div>
                                <div><dt>Reviewed by</dt><dd>{selected.reviewedBy}</dd></div>
                                <div><dt>Review date</dt><dd>{displayDate(selected.reviewedAt)}</dd></div>
                                <div><dt>Review note</dt><dd>{selected.note || 'No note'}</dd></div>
                            </dl>
                        )}
                    </div>
                    </>
                )}
            </dialog>

            {/* ARCHIVE REQUEST TABLE */}

            <section className="ar-panel">
                <div className="ar-heading">
                    <h2>{activeTab} archive requests</h2>
                </div>
                {filteredRecords.length ? (
                    <div className="ar-table-wrapper">
                        <table className="ar-table">
                            <thead>
                                <tr>
                                    <th scope="col">Title</th>
                                    <th scope="col">Reason</th>
                                    <th scope="col">Last Used</th>
                                    <th scope="col">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRecords.map(record => (
                                    <tr key={record.id}>
                                        <td>{record.title}<small>{record.bookId}</small></td>
                                        <td>{record.reason}</td>
                                        <td>{displayDate(record.lastUsed)}</td>
                                        <td>
                                            <button type="button" className={record.status === 'Pending' ? 'lu-primary-button ar-review-button' : 'lu-outline-button ar-review-button'} onClick={() => openReview(record)}>
                                                {record.status === 'Pending' ? 'Review' : 'View'}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="ar-empty">
                        <Archive size={36} strokeWidth={1.5} />
                        <strong>{data.error ? 'Unable to load records' : `No ${activeTab.toLowerCase()} archive requests`}</strong>
                        <p>{data.error ? 'Check the stored records before making decisions.' : 'Matching records will appear here.'}</p>
                    </div>
                )}
            </section>

            <div className="hd-notice">
                <Info size={17} />
                <span>Inventory retains Good until an archive reason is approved. Original archive records are retained. Archived counts current withdrawals, including pending and rejected records; decision counts include past reviews.</span>
            </div>
        </div>
    );
}
