import { useEffect, useRef, useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import type { Loan, BookIssueKind, BookIssueDisposition } from '../types/loan';
import type { User } from '../types/user';
import { getBookById } from '../data/books';
import { getBookIssue, getIssueLabel, reportBookIssue, reviewBookIssue, assessBookIssue, settleBookIssue, isCirculatingLoan, getUnavailableCopyCondition, latestCopyWithdrawal } from '../services/loan.service';
import '../styles/book-issues.css';

export const issueMoney = (amount: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount);

export default function BookIssueDialog({ user, loan, onClose, onChanged }: {
    user: User; loan: Loan; onClose: () => void; onChanged: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const issue = getBookIssue(loan);
    const staff = user.accessLevel === 2;
    const withdrawal = issue ? latestCopyWithdrawal(issue) : undefined;
    const restoreBlocked = withdrawal?.status === 'Approved' || withdrawal?.status === 'Pending';
    const [kind, setKind] = useState<BookIssueKind>('Lost');
    const [remarks, setRemarks] = useState('');
    const [decisionNote, setDecisionNote] = useState('');
    const [assessment, setAssessment] = useState(issue?.assessment ? String(issue.assessment.amount) : '');
    const [assessmentNote, setAssessmentNote] = useState(issue?.assessment?.note ?? '');
    const [disposition, setDisposition] = useState<BookIssueDisposition>('Unavailable');
    const [settlementNote, setSettlementNote] = useState('');
    const [receipt, setReceipt] = useState('');
    const [error, setError] = useState('');
    useEffect(() => {
        if (ref.current && !ref.current.open) ref.current.showModal();
    }, []);
    function apply(result: { success: boolean; message: string }) {
        if (!result.success) { setError(result.message); return; }
        onChanged();
        onClose();
    }
    const editable = isCirculatingLoan(loan) && (!issue || issue.status === 'Declined');
    const canAccess = staff || (user.accessLevel === 1 && user.idNumber === loan.userId);
    return (
      <dialog ref={ref} className="bi-dialog" aria-labelledby="bi-title" onClose={onClose}>
        <header className="bi-header">
          <h2 id="bi-title"><AlertTriangle size={22} aria-hidden="true" /> {editable ? 'Report Book Issue' : 'Book Issue Details'}</h2>
          <button type="button" className="bi-close" aria-label="Close" onClick={onClose}><X size={22} /></button>
        </header>
        {!canAccess ? <p className="bi-body" role="alert">Access unavailable.</p> : <div className="bi-body">
          <div className="bi-summary">
            <strong>{getBookById(loan.bookId)?.title ?? loan.bookId}</strong>
            <small>{loan.bookId} · Member {loan.userId}</small>
          </div>
          {issue && (
            <section className="bi-summary">
              <span className="bi-status">{getIssueLabel(loan) ?? 'Declined'}</span>
              <p>{issue.remarks}</p>
              <small>Reported: {new Date(issue.reportedAt).toLocaleString('en-PH', {timeZone:'Asia/Manila'})}</small>
              {issue.decision && <p><strong>Verification:</strong> {issue.decision.note}</p>}
              {getUnavailableCopyCondition(issue) && <p><strong>Physical copy:</strong> {getUnavailableCopyCondition(issue)}{withdrawal?.status === 'Pending' ? ' (withdrawal pending)' : ''}</p>}
              {issue.restoredToStock && <p><strong>Restored later:</strong> {issue.restoredToStock.note}</p>}
              {issue.assessment && <p><strong>Assessed charge:</strong> {issueMoney(issue.assessment.amount)} — {issue.assessment.note}</p>}
              {issue.status === 'Confirmed' && !issue.assessment && <p>Pending charge assessment by the librarian.</p>}
              {issue.settlement && <p><strong>Resolution:</strong> {issue.settlement.note} · {issue.settlement.disposition === 'Restored' ? 'Copy restored to stock' : 'Copy remains unavailable'}</p>}
            </section>
          )}
          {(loan.bookIssues?.length ?? 0) > 1 && <details><summary>Earlier reports</summary>
            <ul>{loan.bookIssues?.slice(0,-1).map(previous => <li key={previous.id}>{previous.kind} — {previous.status}: {previous.remarks} {previous.decision?.note}</li>)}</ul>
          </details>}
          {editable && <>
            <label>Book condition<select value={kind} onChange={event => setKind(event.target.value as BookIssueKind)}>
              <option value="Lost">Lost</option><option value="Damaged">Damaged</option>
            </select></label>
            <label>Incident remarks<textarea value={remarks} onChange={event => setRemarks(event.target.value)} rows={3} maxLength={1000} placeholder="Describe what happened." /></label>
            <p className="bi-note">A report requires librarian verification before the official condition changes.</p>
            <button type="button" className="bi-primary" disabled={!remarks.trim()} onClick={() => apply(reportBookIssue(user.userId,loan.id,kind,remarks))}>Submit Report</button>
          </>}
          {staff && issue?.status === 'Pending' && <>
            <label>Verification note<textarea rows={3} value={decisionNote} onChange={event => setDecisionNote(event.target.value)} maxLength={1000} placeholder="Record the verified condition or reason for declining." /></label>
            <p className="bi-note">Confirming this report marks the copy as {issue.kind.toLowerCase()} and forwards the verified report to the Head Librarian. The member will also be notified.</p>
            <div className="bi-actions">
              <button type="button" className="bi-primary" disabled={!decisionNote.trim()} onClick={() => apply(reviewBookIssue(user.userId,loan.id,issue.id,'Confirmed',decisionNote))}>Confirm &amp; Notify Head</button>
              <button type="button" className="bi-secondary" disabled={!decisionNote.trim()} onClick={() => apply(reviewBookIssue(user.userId,loan.id,issue.id,'Declined',decisionNote))}>Decline Report</button>
            </div>
          </>}
          {staff && issue?.status === 'Confirmed' && <>
            <p className="bi-note">Verified report forwarded to the Head Librarian. Charge assessment and settlement updates will also appear in their notifications.</p>
            <h3>Assess charge</h3>
            <label>Charge (PHP)<input type="number" min="0" step="0.01" value={assessment} onChange={event => setAssessment(event.target.value)} placeholder="0.00" /></label>
            <label>Assessment basis<textarea rows={2} value={assessmentNote} onChange={event => setAssessmentNote(event.target.value)} maxLength={1000} placeholder="University policy, replacement, repair, or no charge." /></label>
            <button type="button" className="bi-primary" disabled={!assessment.trim() || !assessmentNote.trim()} onClick={() => apply(assessBookIssue(user.userId,loan.id,issue.id,Number(assessment),assessmentNote))}>Save Assessment</button>
            {issue.assessment && <>
              <h3>Record settlement</h3>
              <label>Physical copy outcome<select value={disposition} onChange={event => setDisposition(event.target.value as BookIssueDisposition)}>
                <option value="Unavailable">Paid/settled — copy still unavailable</option>
                <option value="Restored" disabled={restoreBlocked}>Recovered, repaired, or replacement received — copy usable</option>
              </select></label>
              {restoreBlocked && <p className="bi-note">A pending or approved withdrawal prevents restoration. Settlement alone does not change the physical withdrawal decision.</p>}
              <label>Resolution details<textarea rows={2} value={settlementNote} onChange={event => setSettlementNote(event.target.value)} maxLength={1000} /></label>
              {issue.assessment.amount > 0 && <label>Official receipt / settlement reference<input value={receipt} onChange={event => setReceipt(event.target.value)} /></label>}
              <button type="button" className="bi-primary" disabled={!settlementNote.trim() || (issue.assessment.amount > 0 && !receipt.trim())} onClick={() => apply(settleBookIssue(user.userId,loan.id,issue.id,disposition,settlementNote,receipt))}>Resolve Issue</button>
              <p className="bi-note">Resolve only after the assessed charge is settled or the approved replacement/repair is complete.</p>
            </>}
          </>}
          {error && <p role="alert" className="bi-error">{error}</p>}
        </div>}
        <footer className="bi-footer"><button type="button" className="bi-secondary" onClick={onClose}>Close</button></footer>
      </dialog>
    );
}
