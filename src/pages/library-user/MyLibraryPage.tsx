import { useEffect, useState } from 'react';
import {
    ArrowRight, ArrowLeft, History, Heart, BookOpen, Calendar,
    Layers, Check, AlertCircle
} from 'lucide-react';

import type { User } from '../../types/user';
import BookIssueDialog from '../../components/BookIssueDialog';
import type { Loan } from '../../types/loan';
import type { ReadingHistoryRecord } from '../../types/reading';
import { getBookById } from '../../data/books';
import { getCombinedReadingHistory, subscribeReadingHistory } from '../../services/reading.service';
import { getLoanStatus, getBookIssue, getIssueLabel, isCirculatingLoan } from '../../services/loan.service';

import '../../styles/library-user.css';
import '../../styles/my-library-redesign.css';

interface MyLibraryPageProps {
    userId: string;
    user: User;
    onTransactionChange: () => void;
    loans: Loan[];
    now: Date;
    onNavigate: (page: string) => void;
    onViewBook: (bookId: string) => void;
    onReadOnline: (bookId: string) => void;
    onToggleFavorite: (bookId: string) => void;
    favoriteBookIds: string[];
}

type CatalogBook = NonNullable<ReturnType<typeof getBookById>>;

const dateFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
});

function formatDate(value: string | null): string {
    return value && Number.isFinite(Date.parse(value))
        ? dateFormatter.format(new Date(value))
        : '—';
}

function Cover({ book }: { book?: CatalogBook }) {
    return (
        <span className={`lu-book-cover mlr-cover ${book?.color ?? 'blue'}`} aria-hidden="true">
            <BookOpen size={24} strokeWidth={1.65} />
        </span>
    );
}

export default function MyLibraryPage({
    userId, user, onTransactionChange, loans, now, onNavigate, onViewBook, onReadOnline,
    onToggleFavorite, favoriteBookIds
}: MyLibraryPageProps) {
    const [issueTarget, setIssueTarget] = useState<Loan | null>(null);
    const [allLoans, setAllLoans] = useState(false);
    const [, refreshReading] = useState(0);
    useEffect(() => subscribeReadingHistory(userId,
        () => refreshReading(revision => revision + 1)), [userId]);

    let history: ReadingHistoryRecord[] = [];
    let readingError = false;
    try {
        history = getCombinedReadingHistory(userId);
    } catch {
        readingError = true;
    }

    const favorites = favoriteBookIds.map(id => ({
        id, book: getBookById(id)
    }));
    const sortedLoans = [...loans].sort((a, b) => Date.parse(b.borrowedAt) - Date.parse(a.borrowedAt));
    const visibleLoans = allLoans ? sortedLoans : sortedLoans.slice(0, 5);

    return (
        <div className="mlr-page">
            {issueTarget && <BookIssueDialog user={user} loan={issueTarget}
                onClose={() => setIssueTarget(null)} onChanged={onTransactionChange} />}
            {allLoans && (
                <button type="button" className="mlr-back" onClick={() => setAllLoans(false)}>
                    <ArrowLeft size={17} /> Back to My Library
                </button>
            )}

            {!allLoans && (
                <div className="mlr-grid">
                    <section className="mlr-card" aria-labelledby="mlr-reading-title">
                        <header className="mlr-header">
                            <h2 id="mlr-reading-title"><History size={24} /> Reading History</h2>
                            <button type="button" className="mlr-view-all" onClick={() => onNavigate('My History')}>
                                View All <ArrowRight size={17} />
                            </button>
                        </header>
                        {readingError ? (
                            <div className="mlr-empty" role="alert">
                                <AlertCircle size={34} />
                                <strong>Reading history unavailable</strong>
                                <p>Refresh the page to try again.</p>
                            </div>
                        ) : history.length === 0 ? (
                            <div className="mlr-empty">
                                <BookOpen size={35} strokeWidth={1.5} />
                                <strong>No reading history</strong>
                                <p>Books you read online or mark as read will appear here.</p>
                            </div>
                        ) : (
                            <ul className="mlr-list">
                                {history.slice(0, 3).map(record => {
                                    const book = getBookById(record.bookId);
                                    return (
                                        <li key={record.bookId} className="mlr-item">
                                            <button type="button" className="mlr-book" onClick={() => {
                                                if (!book) return;
                                                if (record.source === 'manual') onViewBook(record.bookId);
                                                else onReadOnline(record.bookId);
                                            }} disabled={!book}>
                                                <Cover book={book} />
                                                <span className="mlr-book-text">
                                                    <strong>{book?.title ?? 'Book unavailable'}</strong>
                                                    <span>{book?.author ?? '—'}{record.source === 'manual' ? ' · Marked as read' : ''}</span>
                                                </span>
                                            </button>
                                            <span className="mlr-date"><Calendar size={16} aria-hidden="true" /> {formatDate(record.lastReadAt)}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>

                    <section className="mlr-card" aria-labelledby="mlr-favorites-title">
                        <header className="mlr-header">
                            <h2 id="mlr-favorites-title"><Heart size={24} /> My Favorites</h2>
                            <button type="button" className="mlr-view-all" onClick={() => onNavigate('Favorites')}>
                                View All <ArrowRight size={17} />
                            </button>
                        </header>
                        {favorites.length === 0 ? (
                            <div className="mlr-empty">
                                <Heart size={35} strokeWidth={1.5} />
                                <strong>No favorite books</strong>
                                <p>Books you mark as favorite will appear here.</p>
                            </div>
                        ) : (
                            <ul className="mlr-list">
                                {favorites.slice(0, 3).map(({ id, book }) => (
                                    <li key={id} className="mlr-item">
                                        <button type="button" className="mlr-book" onClick={() => book && onViewBook(id)} disabled={!book}>
                                            <Cover book={book} />
                                            <span className="mlr-book-text">
                                                <strong>{book?.title ?? 'Book unavailable'}</strong>
                                                <span>{book?.author ?? '—'}</span>
                                            </span>
                                        </button>
                                        <button type="button" className="mlr-heart" title="Remove from favorites"
                                            aria-label={`Remove ${book?.title ?? id} from favorites`}
                                            onClick={() => onToggleFavorite(id)}>
                                            <Heart size={25} fill="currentColor" strokeWidth={1.8} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            )}

            <section className="mlr-card mlr-loans" aria-labelledby="mlr-loans-title">
                <header className="mlr-header">
                    <h2 id="mlr-loans-title"><Layers size={25} /> Borrowed History</h2>
                    {!allLoans && (
                        <button type="button" className="mlr-view-all" onClick={() => setAllLoans(true)}>
                            View All <ArrowRight size={17} />
                        </button>
                    )}
                </header>
                {visibleLoans.length === 0 ? (
                    <div className="mlr-empty mlr-empty-loans">
                        <BookOpen size={35} strokeWidth={1.5} />
                        <strong>No borrowing history</strong>
                        <p>Books you borrow or return will appear here.</p>
                    </div>
                ) : (
                    <div className="mlr-table-wrap">
                        <table className="mlr-table">
                            <thead>
                                <tr>
                                    <th scope="col">Title</th>
                                    <th scope="col">Author</th>
                                    <th scope="col">Date Borrowed</th>
                                    <th scope="col">Date Returned</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleLoans.map(loan => {
                                    const book = getBookById(loan.bookId);
                                    const status = getLoanStatus(loan, now);
                                    const StatusIcon = status === 'Returned' ? Check : status === 'Overdue' ? AlertCircle : BookOpen;
                                    return (
                                        <tr key={loan.id}>
                                            <td>
                                                <button type="button" className="mlr-table-book" disabled={!book} onClick={() => onViewBook(loan.bookId)}>
                                                    <BookOpen size={17} aria-hidden="true" />
                                                    <strong>{book?.title ?? 'Book unavailable'}</strong>
                                                </button>
                                            </td>
                                            <td>{book?.author ?? '—'}</td>
                                            <td><span className="mlr-date"><Calendar size={15} aria-hidden="true" /> {formatDate(loan.borrowedAt)}</span></td>
                                            <td><span className="mlr-date"><Calendar size={15} aria-hidden="true" /> {formatDate(loan.returnedAt)}</span></td>
                                            <td><span className={`mlr-status mlr-status-${status.toLowerCase()}`}><StatusIcon size={16} aria-hidden="true" /> {getIssueLabel(loan) ?? status}</span></td>
                                            <td>{(getBookIssue(loan) || isCirculatingLoan(loan)) ? (
                                                <button type="button" className="bi-secondary" onClick={() => setIssueTarget(loan)}>
                                                    {isCirculatingLoan(loan) && (!getBookIssue(loan) || getBookIssue(loan)?.status === 'Declined') ? 'Report Issue' : 'View Issue'}
                                                </button>
                                            ) : '—'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}
