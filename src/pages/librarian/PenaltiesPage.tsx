import { useEffect, useRef, useState } from 'react';
import { Wallet, Clock, CheckCircle, AlertCircle, ShieldCheck, X } from 'lucide-react';
import type { User } from '../../types/user';
import { getBookById } from '../../data/books';
import { getLevelOneAccounts, isAuthorizedLibrarian } from '../../services/auth.service';
import {
    getAllLoans, getLoanFine, getOutstandingFine, getOverdueDays,
    recordFinePayment, waiveFine, getBookIssue, isActiveLoan, type PenaltyLoan
} from '../../services/loan.service';
import '../../styles/books-management.css';
import '../../styles/archiving.css';
import '../../styles/books-circulation.css';
import '../../styles/librarian-card-actions.css';
import '../../styles/book-issues.css';

interface PenaltiesPageProps {
    user: User;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    onTransactionChange: () => void;
}

const filters = ['All', 'Unpaid', 'Paid', 'Waived'] as const;
type FineFilter = (typeof filters)[number];
type FineStatus = Exclude<FineFilter, 'All'>;

function formatMoney(amount: number): string {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount);
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat('en-PH', {
        day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Manila'
    }).format(new Date(value));
}

export default function PenaltiesPage({ user, searchQuery, onSearchChange, onTransactionChange }: PenaltiesPageProps) {
    const canWaive = isAuthorizedLibrarian(user.userId);
    const [filter, setFilter] = useState<FineFilter>('All');
    const [feedback, setFeedback] = useState('');
    const [error, setError] = useState('');
    const [paymentLoanId, setPaymentLoanId] = useState<string | null>(null);
    const [receiptNumber, setReceiptNumber] = useState('');
    const [waiverLoanId, setWaiverLoanId] = useState<string | null>(null);
    const [waiverReason, setWaiverReason] = useState('');
    const [, setRevision] = useState(0);
    const settlementDialog = useRef<HTMLDialogElement>(null);
    let loans: PenaltyLoan[] = [];
    let members: User[] = [];
    let loadError = false;
    try {
        loans = getAllLoans();
        members = getLevelOneAccounts(user.userId);
    } catch { loadError = true; }

    const now = new Date();
    const records = loans.map((loan) => ({
        loan,
        title: getBookById(loan.bookId)?.title ?? 'Book not recorded',
        memberName: members.find((item) => item.idNumber === loan.userId)?.fullName ?? 'Member not recorded',
        totalFine: getLoanFine(loan, now),
        outstanding: getOutstandingFine(loan, now),
        days: getOverdueDays(loan, now),
        status: (getOutstandingFine(loan, now) > 0 ? 'Unpaid' : loan.fineWaiver ? 'Waived' : 'Paid') as FineStatus
    })).filter((record) => record.totalFine > 0 || record.loan.paidFine > 0);
    const unpaidRecords = records.filter((record) => record.status === 'Unpaid').length;
    const paidRecords = records.filter((record) => record.status === 'Paid').length;
    const waivedRecords = records.filter((record) => record.status === 'Waived').length;
    const statistics = [
        { label: 'Total Penalties', value: records.length, icon: Wallet, filter: 'All' as const },
        { label: 'Unpaid', value: unpaidRecords, icon: Clock, filter: 'Unpaid' as const },
        { label: 'Paid', value: paidRecords, icon: CheckCircle, filter: 'Paid' as const },
        { label: 'Waived', value: waivedRecords, icon: ShieldCheck, filter: 'Waived' as const }
    ];
    const term = searchQuery.trim().toLowerCase();
    const filteredRecords = records.filter((record) => {
        const matchesSearch = [record.title, record.memberName, record.loan.userId, record.loan.bookId]
            .some((value) => value.toLowerCase().includes(term));
        return matchesSearch && (filter === 'All' || record.status === filter);
    });
    const paymentRecord = records.find((record) => record.loan.id === paymentLoanId);
    const waiverRecord = records.find((record) => record.loan.id === waiverLoanId);
    const isSettlementOpen = Boolean(paymentRecord || (canWaive && waiverRecord));

    useEffect(() => {
        const dialog = settlementDialog.current;
        if (!dialog) return;
        if (isSettlementOpen && !dialog.open) dialog.showModal();
        else if (!isSettlementOpen && dialog.open) dialog.close();
    }, [isSettlementOpen]);

    // Recalculate active penalties while the page is open.
    useEffect(() => {
        const timer = window.setInterval(() => setRevision((value) => value + 1), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    function closeSettlement() {
        setPaymentLoanId(null);
        setWaiverLoanId(null);
        setReceiptNumber('');
        setWaiverReason('');
        setError('');
    }


    function refreshRecords(message: string) {
        setFeedback(message);
        setError('');
        setRevision((value) => value + 1);
        onTransactionChange();
    }

    function handlePayment() {
        if (!paymentRecord) return;
        if (!receiptNumber.trim()) { setError('Enter the official receipt number.'); return; }
        const result = recordFinePayment(user.userId, paymentRecord.loan.id, receiptNumber);
        if (!result.success) { setError(result.message); return; }
        setPaymentLoanId(null);
        setReceiptNumber('');
        refreshRecords(result.message);
    }

    function handleWaiver() {
        if (!canWaive || !waiverRecord) return;
        if (!waiverReason.trim()) { setError('Enter a reason for the waiver.'); return; }
        const result = waiveFine(user.userId, waiverRecord.loan.id, waiverReason);
        if (!result.success) { setError(result.message); return; }
        setWaiverLoanId(null);
        setWaiverReason('');
        refreshRecords(result.message);
    }

    return (
        <div className="bm-page cc-page penalties-page">
            {feedback && <div className="cc-issue-feedback" role="status">{feedback}</div>}
            {(loadError || (error && !isSettlementOpen)) && <div className="cc-issue-error" role="alert"><AlertCircle size={18} />{loadError ? 'Unable to load penalty records.' : error}</div>}
            <section className="ar-statistics">
                {statistics.map((stat) => {
                    const Icon = stat.icon;
                    return <button type="button" className="ar-stat-card staff-stat-action" key={stat.label} aria-pressed={filter === stat.filter} onClick={() => { onSearchChange(''); setFilter(stat.filter); }}>
                        <span className="ar-stat-icon"><Icon size={22} /></span>
                        <span className="ar-stat-info"><strong>{loadError ? '\u2014' : stat.value}</strong><span>{stat.label}</span></span>
                    </button>;
                })}
            </section>
            <section className="bm-panel">
                <div className="bm-heading"><h2>Lost / Damaged Book Charges</h2></div>
                <p className="bi-note">Separate from ordinary overdue fines. Review and settle book issues in Books Circulation → Book Issues.</p>
                <div style={{overflowX:'auto'}}>
                  <table className="bm-table">
                    <thead><tr><th>Member</th><th>Book</th><th>Condition</th><th>Assessed charge</th><th>Settlement</th></tr></thead>
                    <tbody>{loans.filter(loan => {
                        const issue = getBookIssue(loan);
                        return issue?.status === 'Confirmed' || issue?.status === 'Resolved';
                    }).map(loan => {
                        const issue = getBookIssue(loan)!;
                        return <tr key={loan.id}>
                          <td>{members.find(member => member.idNumber === loan.userId)?.fullName ?? loan.userId}</td>
                          <td>{getBookById(loan.bookId)?.title ?? loan.bookId}</td>
                          <td>{issue.kind}</td>
                          <td>{issue.assessment ? formatMoney(issue.assessment.amount) : 'Pending assessment'}</td>
                          <td>{issue.status === 'Resolved' ? 'Resolved' : 'Unsettled'}</td>
                        </tr>;
                    })}
                    {!loans.some(loan => ['Confirmed','Resolved'].includes(getBookIssue(loan)?.status ?? '')) &&
                        <tr><td colSpan={5}>No verified book issue charges.</td></tr>}
                    </tbody>
                  </table>
                </div>
            </section>
            <section className="bm-panel">
                <div className="bm-heading">
                    <h2>Penalty Records</h2>
                </div>
                <div className="ar-filters">
                    {filters.map((item) => <button type="button" key={item} className={`bm-sort-button ${filter === item ? 'is-active' : ''}`} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
                </div>
                <div className="bm-sort-note">{filteredRecords.length} records found</div>
                <div style={{ overflowX: 'auto' }}>
                   <table
    className="bm-table"
    style={{
        minWidth: 1050,
        width: '100%',
        tableLayout: 'fixed'
    }}
>
    <colgroup>
        <col style={{ width: '16%' }} />
        <col style={{ width: '20%' }} />
        <col style={{ width: '12%' }} />
        <col style={{ width: '12%' }} />
        <col style={{ width: '9%' }} />
        <col style={{ width: '10%' }} />
        <col style={{ width: '8%' }} />
        <col style={{ width: '13%' }} />
    </colgroup>
                        <thead>
                            <tr>
                                <th scope="col">Name</th>
                                <th scope="col">Book Title</th>
                                <th scope="col">Pickup Date</th>
                                <th scope="col">Due Date</th>
                                <th scope="col">Days Overdue</th>
                                <th scope="col">Total Fees</th>
                                <th scope="col">Status</th>
                                <th scope="col">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRecords.length === 0 ? (
                                <tr>
                                    <td colSpan={8}>
                                        <div className="bm-empty">
                                            <Wallet size={38} />
                                            <h3>{loadError ? 'Records unavailable' : records.length ? 'No matching records' : 'No penalty records'}</h3>
                                            <p>{loadError ? 'Please try again.' : records.length ? 'Try another search or status filter.' : 'Overdue borrowing fines will appear here.'}</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredRecords.map((record) => (
                                <tr key={record.loan.id}>
                                    <td>
                                        <div className="cc-member">
                                            {record.memberName}
                                            <small>{record.loan.userId}</small>
                                        </div>
                                    </td>
                                    <td>
                                        <strong>{record.title}</strong>
                                        {record.loan.id.startsWith('demo-penalty-') && (
                                            <small style={{ display: 'block' }}>Sample record</small>
                                        )}
                                    </td>
                                    <td>{formatDate(record.loan.borrowedAt)}</td>
                                    <td>{formatDate(record.loan.dueAt)}</td>
                                    <td>
                                        <strong style={{ color: record.status === 'Unpaid' ? '#b91c1c' : 'inherit' }}>
                                            {record.days} {record.days === 1 ? 'day' : 'days'}
                                        </strong>
                                        <small style={{ display: 'block', marginTop: 4 }}>
                                            {record.loan.returnedAt
                                                ? `Returned ${formatDate(record.loan.returnedAt)}`
                                                : getBookIssue(record.loan)?.status === 'Resolved'
                                                    ? 'Closed by issue resolution' : 'Still unreturned'}
                                        </small>
                                    </td>
                                    <td>
                                        <strong>{formatMoney(record.totalFine)}</strong>
                                        {(record.loan.paidFine > 0 || record.loan.fineWaiver) && (
                                            <small style={{ display: 'block', marginTop: 4 }}>
                                                Paid: {formatMoney(record.loan.paidFine)}
                                            </small>
                                        )}
                                        {record.outstanding !== record.totalFine && (
                                            <small style={{ display: 'block', marginTop: 4 }}>
                                                Balance: {formatMoney(record.outstanding)}
                                            </small>
                                        )}
                                    </td>
                                    <td>
                                        <span
                                            className={`cc-status ${record.status === 'Unpaid' ? 'overdue' : record.status === 'Paid' ? 'returned' : 'waived'}`}
                                            style={record.status === 'Waived' ? { background: '#eeeafd', color: '#6251a7' } : undefined}
                                        >
                                            {record.status}
                                        </span>

                                        {(record.loan.fineWaiver || record.loan.paidFine > 0 || record.loan.finePayments?.length) ? (
                                            <details style={{ marginTop: 8, fontSize: 12 }}>
                                                <summary style={{ cursor: 'pointer' }}>Settlement details</summary>
                                                {record.loan.fineWaiver && (
                                                    <div>
                                                        Waived: {formatMoney(record.loan.fineWaiver.amount)}
                                                        <small style={{ display: 'block' }}>{record.loan.fineWaiver.reason}</small>
                                                        <small style={{ display: 'block' }}>
                                                            {formatDate(record.loan.fineWaiver.waivedAt)} — Librarian ID: {record.loan.fineWaiver.librarianId}
                                                        </small>
                                                    </div>
                                                )}
                                                {record.loan.finePayments?.length
                                                    ? record.loan.finePayments.map((payment, index) => (
                                                        <div key={`${payment.receiptNumber}-${index}`}>
                                                            Receipt: {payment.receiptNumber}
                                                            <small style={{ display: 'block' }}>
                                                                {formatDate(payment.paidAt)}
                                                            </small>
                                                            <small style={{ display: 'block' }}>
                                                                Recorded by ID: {payment.librarianId}
                                                            </small>
                                                        </div>
                                                    ))
                                                    : record.loan.paidFine > 0
                                                        ? 'Legacy payment; receipt not recorded'
                                                        : null}
                                            </details>
                                        ) : null}
                                    </td>
                                    <td>
                                        {record.outstanding > 0 ? (
                                            isActiveLoan(record.loan) ? (
                                                <span>Awaiting return</span>
                                            ) : (
                                                <div className="cc-record-actions">
                                                    {canWaive && (
                                                        <button
                                                            type="button"
                                                            className="bm-sort-button"
                                                            onClick={() => {
                                                                setPaymentLoanId(null);
                                                                setWaiverLoanId(record.loan.id);
                                                                setWaiverReason('');
                                                                setFeedback('');
                                                                setError('');
                                                            }}
                                                        >
                                                            Waive
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="lu-primary-button"
                                                        onClick={() => {
                                                            setWaiverLoanId(null);
                                                            setPaymentLoanId(record.loan.id);
                                                            setReceiptNumber('');
                                                            setFeedback('');
                                                            setError('');
                                                        }}
                                                    >
                                                        Mark Paid
                                                    </button>
                                                </div>
                                            )
                                        ) : (
                                            <span className="cc-completed">Completed</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
            <dialog
                ref={settlementDialog}
                className="penalty-dialog"
                aria-labelledby="penalty-dialog-title"
                onCancel={(event) => {
                    event.preventDefault();
                    closeSettlement();
                }}
            >
                {isSettlementOpen && (
                    <>
                        <div className="penalty-dialog-heading">
                            <h2 id="penalty-dialog-title">
                                {paymentRecord ? 'Record Verified Payment' : 'Waive Penalty'}
                            </h2>
                            <button type="button" className="penalty-dialog-close" aria-label="Close dialog" onClick={closeSettlement}>
                                <X size={20} aria-hidden="true" />
                            </button>
                        </div>
                        {paymentRecord ? (
                            <form className="penalty-dialog-form" onSubmit={(event) => { event.preventDefault(); handlePayment(); }}>
                                <div className="penalty-dialog-details">
                                    <div><span>Member</span><strong>{paymentRecord.memberName}</strong></div>
                                    <div><span>Book Title</span><strong>{paymentRecord.title}</strong></div>
                                </div>
                                <div className="penalty-dialog-amount">
                                    <span>Outstanding fine</span><strong>{formatMoney(paymentRecord.outstanding)}</strong>
                                </div>
                                <label htmlFor="penalty-receipt">Official receipt number <span aria-hidden="true">*</span></label>
                                <input id="penalty-receipt" value={receiptNumber} onChange={(event) => setReceiptNumber(event.target.value)} required placeholder="Enter receipt number" />
                                <p className="penalty-dialog-note">Confirm only after the full amount has been received and the official receipt verified.</p>
                                {error && <div className="cc-issue-error" role="alert">{error}</div>}
                                <div className="penalty-dialog-actions">
                                    <button type="button" className="lu-outline-button" onClick={closeSettlement}>Cancel</button>
                                    <button type="submit" className="lu-primary-button">Confirm Payment</button>
                                </div>
                            </form>
                        ) : canWaive && waiverRecord ? (
                            <form className="penalty-dialog-form" onSubmit={(event) => { event.preventDefault(); handleWaiver(); }}>
                                <div className="penalty-dialog-details">
                                    <div><span>Member</span><strong>{waiverRecord.memberName}</strong></div>
                                    <div><span>Book Title</span><strong>{waiverRecord.title}</strong></div>
                                </div>
                                <div className="penalty-dialog-amount">
                                    <span>Outstanding fine</span><strong>{formatMoney(waiverRecord.outstanding)}</strong>
                                </div>
                                <label htmlFor="penalty-waiver-reason">Reason for waiver <span aria-hidden="true">*</span></label>
                                <textarea id="penalty-waiver-reason" value={waiverReason} onChange={(event) => setWaiverReason(event.target.value)} required rows={3} placeholder="Enter reason..." />
                                <p className="penalty-dialog-note">Confirming waives the outstanding fine. No payment will be recorded.</p>
                                {error && <div className="cc-issue-error" role="alert">{error}</div>}
                                <div className="penalty-dialog-actions">
                                    <button type="button" className="lu-outline-button" onClick={closeSettlement}>Cancel</button>
                                    <button type="submit" className="lu-primary-button">Confirm Waiver</button>
                                </div>
                            </form>
                        ) : null}
                    </>
                )}
            </dialog>
        </div>
    );
}
