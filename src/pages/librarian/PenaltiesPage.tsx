import { useState } from 'react';
import { Wallet, Clock, CheckCircle, AlertCircle, BookOpen } from 'lucide-react';
import type { User } from '../../types/user';
import { getBookById } from '../../data/books';
import { getLevelOneAccounts } from '../../services/auth.service';
import {
    getAllLoans, getLoanFine, getOutstandingFine, getOverdueDays, getLoanStatus,
    recordFinePayment, waiveFine, type PenaltyLoan
} from '../../services/loan.service';
import '../../styles/books-management.css';
import '../../styles/archiving.css';
import '../../styles/books-circulation.css';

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
    const [filter, setFilter] = useState<FineFilter>('All');
    const [feedback, setFeedback] = useState('');
    const [error, setError] = useState('');
    const [paymentLoanId, setPaymentLoanId] = useState<string | null>(null);
    const [receiptNumber, setReceiptNumber] = useState('');
    const [waiverLoanId, setWaiverLoanId] = useState<string | null>(null);
    const [waiverReason, setWaiverReason] = useState('');
    const [, setRevision] = useState(0);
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
    // Count active overdue loans, not historical late returns.
    const overdueBooks = loans.filter((loan) => getLoanStatus(loan, now) === 'Overdue').length;
    const statistics = [
        { label: 'Total Penalties', value: records.length, icon: Wallet },
        { label: 'Unpaid', value: unpaidRecords, icon: Clock },
        { label: 'Paid', value: paidRecords, icon: CheckCircle },
        { label: 'Overdue Books', value: overdueBooks, icon: BookOpen }
    ];
    const term = searchQuery.trim().toLowerCase();
    const filteredRecords = records.filter((record) => {
        const matchesSearch = [record.title, record.memberName, record.loan.userId, record.loan.bookId]
            .some((value) => value.toLowerCase().includes(term));
        return matchesSearch && (filter === 'All' || record.status === filter);
    });
    const paymentRecord = records.find((record) => record.loan.id === paymentLoanId);
    const waiverRecord = records.find((record) => record.loan.id === waiverLoanId);

    function refreshRecords(message: string) {
        setFeedback(message);
        setError('');
        setRevision((value) => value + 1);
        onTransactionChange();
    }

    function handlePayment() {
        if (!paymentRecord) return;
        if (!receiptNumber.trim()) { setError('Enter the official receipt number.'); return; }
        if (!window.confirm(`Confirm that ${formatMoney(paymentRecord.outstanding)} was received and verified?`)) return;
        const result = recordFinePayment(user.userId, paymentRecord.loan.id, receiptNumber);
        if (!result.success) { setError(result.message); return; }
        setPaymentLoanId(null);
        setReceiptNumber('');
        refreshRecords(result.message);
            }

    function handleWaiver() {
        if (!waiverRecord) return;
        if (!waiverReason.trim()) { setError('Enter a reason for the waiver.'); return; }
        if (!window.confirm(`Waive the remaining fine of ${formatMoney(waiverRecord.outstanding)}? No payment will be recorded.`)) return;
        const result = waiveFine(user.userId, waiverRecord.loan.id, waiverReason);
        if (!result.success) { setError(result.message); return; }
        setWaiverLoanId(null);
        setWaiverReason('');
        refreshRecords(result.message);
    }

    return (
        <div className="bm-page cc-page penalties-page">
            {feedback && <div className="cc-issue-feedback" role="status">{feedback}</div>}
            {(loadError || error) && <div className="cc-issue-error" role="alert"><AlertCircle size={18} />{loadError ? 'Unable to load penalty records.' : error}</div>}
            <section className="ar-statistics">
                {statistics.map((stat) => {
                    const Icon = stat.icon;
                    return <article className="ar-stat-card" key={stat.label}>
                        <div className="ar-stat-icon"><Icon size={22} /></div>
                        <div className="ar-stat-info"><strong>{loadError ? '\u2014' : stat.value}</strong><span>{stat.label}</span></div>
                    </article>;
                })}
            </section>
            <section className="bm-panel">
                <div className="bm-heading">
                    <h2>Penalty Records</h2>
                    <input type="search" className="bm-search" placeholder="Search by book or member" aria-label="Search penalties" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} />
                </div>
                <div className="ar-filters">
                    {filters.map((item) => <button type="button" key={item} className={`bm-sort-button ${filter === item ? 'is-active' : ''}`} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
                </div>
                <div className="bm-sort-note">{filteredRecords.length} records found</div>
                {paymentRecord && <form className="bm-panel" onSubmit={(event) => { event.preventDefault(); handlePayment(); }}>
                    <h3>Record verified payment</h3>
                    <p>{paymentRecord.memberName} — {paymentRecord.title}</p>
                    <p>Amount: {formatMoney(paymentRecord.outstanding)}</p>
                    <label htmlFor="penalty-receipt">Official receipt number</label>
                    <input id="penalty-receipt" className="bm-search" value={receiptNumber} onChange={(event) => setReceiptNumber(event.target.value)} required placeholder="Enter receipt number" />
                    <div className="cc-record-actions" style={{ marginTop: '12px' }}>
                        <button type="submit" className="lu-primary-button">Confirm Payment</button>
                        <button type="button" className="bm-sort-button" onClick={() => { setPaymentLoanId(null); setReceiptNumber(''); setError(''); }}>Cancel</button>
                    </div>
                </form>}
                {waiverRecord && <form className="bm-panel" onSubmit={(event) => { event.preventDefault(); handleWaiver(); }}>
                    <h3>Waive penalty</h3>
                    <p>{waiverRecord.memberName} — {waiverRecord.title}</p>
                    <p>Outstanding amount: {formatMoney(waiverRecord.outstanding)}</p>
                    <label htmlFor="penalty-waiver-reason">Reason for waiver</label>
                    <input id="penalty-waiver-reason" className="bm-search" value={waiverReason} onChange={(event) => setWaiverReason(event.target.value)} required placeholder="Enter reason" />
                    <div className="cc-record-actions" style={{ marginTop: '12px' }}>
                        <button type="submit" className="lu-primary-button">Confirm Waiver</button>
                        <button type="button" className="bm-sort-button" onClick={() => { setWaiverLoanId(null); setWaiverReason(''); setError(''); }}>Cancel</button>
                    </div>
                </form>}
                {filteredRecords.length === 0 ? <div className="bm-empty">
                    <Wallet size={38} />
                    <h3>{loadError ? 'Records unavailable' : records.length ? 'No matching records' : 'No penalty records'}</h3>
                    <p>{records.length ? 'Try another search or status filter.' : 'Overdue borrowing fines will appear here.'}</p>
                </div> : <div style={{ overflowX: 'auto' }}>
                    <table className="cc-table br-table">
                        <thead><tr>
                            <th>Member</th><th>Book Title</th><th>Reason</th><th>Date Issued / Accruing</th>
                            <th>Total Fine</th><th>Paid Amount</th><th>Balance</th><th>Status</th><th>Settlement Details</th><th>Action</th>
                        </tr></thead>
                        <tbody>{filteredRecords.map((record) => <tr key={record.loan.id}>
                            <td><div className="cc-member">{record.memberName}<small>{record.loan.userId}</small></div></td>
                            <td>{record.title}{record.loan.id.startsWith('demo-penalty-') && <small style={{ display: 'block' }}>Sample record</small>}</td>
                            <td>Overdue ({record.days} {record.days === 1 ? 'day' : 'days'})</td>
                            <td>{record.loan.returnedAt ? formatDate(record.loan.returnedAt) : `Since ${formatDate(record.loan.dueAt)}`}</td>
                            <td>{formatMoney(record.totalFine)}</td><td>{formatMoney(record.loan.paidFine)}</td><td>{formatMoney(record.outstanding)}</td>
                            <td><span className={`cc-status ${record.status === 'Unpaid' ? 'overdue' : record.status === 'Paid' ? 'returned' : 'waived'}`} style={record.status === 'Waived' ? { background: '#eeeafd', color: '#6251a7' } : undefined}>{record.status}</span></td>
                            <td>{record.loan.fineWaiver && <div>Waived: {formatMoney(record.loan.fineWaiver.amount)}<small style={{ display: 'block' }}>{record.loan.fineWaiver.reason}</small><small style={{ display: 'block' }}>{formatDate(record.loan.fineWaiver.waivedAt)} — Librarian ID: {record.loan.fineWaiver.librarianId}</small></div>}{record.loan.finePayments?.length ? record.loan.finePayments.map((payment, index) => <div key={`${payment.receiptNumber}-${index}`}>{payment.receiptNumber}<small style={{ display: 'block' }}>{formatDate(payment.paidAt)}</small><small style={{ display: 'block' }}>Librarian ID: {payment.librarianId}</small></div>) : record.loan.paidFine > 0 ? 'Legacy payment; receipt not recorded' : record.loan.fineWaiver ? null : '\u2014'}</td>
                            <td>{record.outstanding > 0 ? record.loan.returnedAt === null ? <span>Awaiting return</span> : <div className="cc-record-actions"><button type="button" className="bm-sort-button" onClick={() => { setPaymentLoanId(null); setWaiverLoanId(record.loan.id); setWaiverReason(''); setFeedback(''); setError(''); }}>Waive</button><button type="button" className="lu-primary-button" onClick={() => { setWaiverLoanId(null); setPaymentLoanId(record.loan.id); setReceiptNumber(''); setFeedback(''); setError(''); }}>Mark Paid</button></div> : <span className="cc-completed">Completed</span>}</td>
                        </tr>)}</tbody>
                    </table>
                </div>}
            </section>
        </div>
    );
}