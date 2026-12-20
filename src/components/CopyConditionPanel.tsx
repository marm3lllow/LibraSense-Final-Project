import { useState } from 'react';
import type { CopyConditionRecord, CopyConditionSummary } from '../services/loan.service';
import { latestCopyWithdrawal, markCopyUnderRepair, requestCopyWithdrawal, restoreSettledCopy } from '../services/loan.service';
import '../styles/copy-conditions.css';

export function CopyConditionBadges({ summary }: { summary: CopyConditionSummary }) {
    const states = [
        { label: 'Good', value: summary.usable, tone: 'good' },
        { label: 'Damaged', value: summary.damaged, tone: 'damaged' },
        { label: 'Lost', value: summary.lost, tone: 'lost' },
        { label: 'Under Repair', value: summary.repair, tone: 'repair' },
        { label: 'Withdrawn', value: summary.withdrawn, tone: 'withdrawn' }
    ];
    return <div className="cp-badges">
        {states.filter(state => state.value > 0).map(state => <span key={state.tone} className={`cp-badge cp-${state.tone}`}>{state.label} · {state.value}</span>)}
        {summary.pendingWithdrawal > 0 && <span className="cp-badge cp-pending">Withdrawal pending · {summary.pendingWithdrawal}</span>}
    </div>;
}

function CopyRecord({ record, actorId, onChanged }: { record: CopyConditionRecord; actorId: number; onChanged: () => void }) {
    const [note, setNote] = useState('');
    const [error, setError] = useState('');
    const [action, setAction] = useState<'repair' | 'withdraw' | 'restore' | null>(null);
    const latest = latestCopyWithdrawal(record.issue);
    const waiting = latest?.status === 'Pending';
    const withdrawn = record.condition === 'Withdrawn';
    function submit() {
        if (!action || !note.trim()) return;
        const args = [actorId, record.loanId, record.issue.id, note] as const;
        const result = action === 'repair' ? markCopyUnderRepair(...args)
            : action === 'withdraw' ? requestCopyWithdrawal(...args) : restoreSettledCopy(...args);
        if (!result.success) { setError(result.message); return; }
        setError(''); setNote(''); setAction(null); onChanged();
    }
    return <article className="cp-record">
        <strong>{record.condition} — {record.issue.kind} report</strong>
        <small>Member {record.memberId} · {new Date(record.issue.reportedAt).toLocaleDateString('en-PH', {timeZone:'Asia/Manila'})}</small>
        <p>{record.issue.remarks}</p>
        {record.issue.repair && <p><strong>Repair:</strong> {record.issue.repair.note}</p>}
        {latest && <p><strong>Withdrawal {latest.status.toLowerCase()}:</strong> {latest.requested.note}{latest.reviewed && <> · Decision: {latest.reviewed.note}</>}</p>}
        {waiting && <p className="cp-note">Awaiting Head Librarian approval. This copy stays unavailable.</p>}
        {withdrawn && <p className="cp-note">Permanently withdrawn by the Head Librarian. Member settlement is handled separately.</p>}
        {!waiting && !withdrawn && <div className="cp-actions">
            {record.condition === 'Damaged' && <button type="button" className="lu-outline-button" onClick={() => {setNote('');setError('');setAction('repair');}}>Mark Under Repair</button>}
            <button type="button" className="lu-outline-button" onClick={() => {setNote('');setError('');setAction('withdraw');}}>Request Withdrawal</button>
            {record.issue.status === 'Resolved' && <button type="button" className="lu-outline-button" onClick={() => {setNote('');setError('');setAction('restore');}}>Restore to Stock</button>}
        </div>}
        {record.issue.status === 'Confirmed' && !withdrawn && <p className="cp-note">To record settlement and a recovered or repaired copy, use Books Circulation → Review Issue.</p>}
        {action && !waiting && !withdrawn && <div className="cp-form">
            <label>{action === 'withdraw' ? 'Reason for permanent withdrawal' : action === 'repair' ? 'Repair details' : 'Recovery or inspection details'}
                <textarea rows={3} maxLength={1000} value={note} onChange={event => setNote(event.target.value)} />
            </label>
            {action === 'withdraw' && <p className="cp-note">Only this affected copy is requested for withdrawal; the other copies are not removed.</p>}
            <div className="cp-actions">
                <button type="button" className="lu-primary-button" disabled={!note.trim()} onClick={submit}>{action === 'withdraw' ? 'Send to Head Librarian' : 'Save Condition'}</button>
                <button type="button" className="lu-outline-button" onClick={() => {setAction(null);setNote('');setError('');}}>Cancel</button>
            </div>
        </div>}
        {error && <p role="alert" className="cp-error">{error}</p>}
    </article>;
}

export default function CopyConditionPanel({ summary, records, actorId, onChanged }: {
    summary: CopyConditionSummary; records: readonly CopyConditionRecord[]; actorId: number; onChanged: () => void
}) {
    return <section className="cp-panel" aria-label="Physical copy condition">
        <h3>Physical Copy Condition</h3>
        <div className="cp-totals"><div><strong>{summary.total}</strong><span>Total Copies</span></div><div><strong>{summary.usable}</strong><span>Usable Copies</span></div><div><strong>{summary.total - summary.usable}</strong><span>Unavailable Copies</span></div></div>
        <CopyConditionBadges summary={summary} />
        <p className="cp-note">Usable copies may still be borrowed or reserved. Total includes withdrawn copies kept in the inventory history.</p>
        {records.length === 0 ? <p className="cp-note">No verified unavailable-copy reports.</p> : records.map(record =>
            <CopyRecord key={record.issue.id} record={record} actorId={actorId} onChanged={onChanged} />
        )}
    </section>;
}
