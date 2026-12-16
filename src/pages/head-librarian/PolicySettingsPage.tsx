<<<<<<< HEAD
import { useState } from 'react';
import type { User } from '../../types/user';

interface PolicySettingsPageProps {
  user: User;
}

export default function PolicySettingsPage({ user }: PolicySettingsPageProps) {
  const [loanDays, setLoanDays] = useState(14);
  const [maxActiveLoans, setMaxActiveLoans] = useState(3);
  const [dailyFine, setDailyFine] = useState(10);
  const [savedMessage, setSavedMessage] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMessage('Policy settings updated for this session.');
  };

  return (
    <section className="ls-card">
      <h2>Policy Settings</h2>
      <p>Configure circulation and penalty rules as {user.fullName}.</p>

      <form onSubmit={handleSave}>
        <div>
          <label htmlFor="loanDays">Default Loan Duration (days)</label>
          <input
            id="loanDays"
            type="number"
            min={1}
            value={loanDays}
            onChange={(e) => setLoanDays(Number(e.target.value))}
          />
        </div>

        <div>
          <label htmlFor="maxActiveLoans">Max Active Loans per Member</label>
          <input
            id="maxActiveLoans"
            type="number"
            min={1}
            value={maxActiveLoans}
            onChange={(e) => setMaxActiveLoans(Number(e.target.value))}
          />
        </div>

        <div>
          <label htmlFor="dailyFine">Overdue Fine per Day</label>
          <input
            id="dailyFine"
            type="number"
            min={0}
            value={dailyFine}
            onChange={(e) => setDailyFine(Number(e.target.value))}
          />
        </div>

        <button type="submit">Save Policies</button>
      </form>

      {savedMessage && <p>{savedMessage}</p>}
    </section>
  );
=======
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { ArrowRight, Info, Save, X } from 'lucide-react';
import type { User } from '../../types/user';

import {
    getLibraryPolicy,
    saveLibraryPolicy
} from '../../services/policy.service';

import type { LibraryPolicy } from '../../services/policy.service';
import { recordAuditActivity } from '../../services/audit.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/policy-settings.css';

/* ========================================
   LOAD SAVED SETTINGS
======================================== */

function loadSettings() {
    try {
        return { policy: getLibraryPolicy(), error: '' };
    } catch (error) {
        return {
            policy: null,
            error: error instanceof Error
                ? error.message
                : 'Unable to load library policies.'
        };
    }
}

/* ========================================
   COMPARE SAVED AND PROPOSED POLICIES
======================================== */

interface PolicyChange {
    label: string;
    before: string;
    after: string;
}

interface PolicyConfirmation {
    previous: LibraryPolicy;
    proposed: LibraryPolicy;
    changes: PolicyChange[];
}

function getPolicyChanges(
    previous: LibraryPolicy,
    proposed: LibraryPolicy
): PolicyChange[] {

    const changes: PolicyChange[] = [];

    if (previous.dailyFine !== proposed.dailyFine) {
        changes.push({
            label: 'Fine per overdue day',
            before: `₱${previous.dailyFine.toFixed(2)}`,
            after: `₱${proposed.dailyFine.toFixed(2)}`
        });
    }

    if (
        previous.weekdayOpen !== proposed.weekdayOpen ||
        previous.weekdayClose !== proposed.weekdayClose
    ) {
        changes.push({
            label: 'Monday–Friday operating hours',
            before: `${previous.weekdayOpen} – ${previous.weekdayClose}`,
            after: `${proposed.weekdayOpen} – ${proposed.weekdayClose}`
        });
    }

    if (
        previous.saturdayOpen !== proposed.saturdayOpen ||
        previous.saturdayClose !== proposed.saturdayClose
    ) {
        changes.push({
            label: 'Saturday operating hours',
            before: `${previous.saturdayOpen} – ${previous.saturdayClose}`,
            after: `${proposed.saturdayOpen} – ${proposed.saturdayClose}`
        });
    }

    return changes;

}

/* ========================================
   POLICY SETTINGS PAGE
======================================== */

export default function PolicySettingsPage({ user }: { user: User }) {
    const [initial] = useState(loadSettings);
    const [policy, setPolicy] = useState<LibraryPolicy | null>(initial.policy);
    const [dailyFine, setDailyFine] = useState(
        () => initial.policy?.dailyFine.toFixed(2) ?? ''
    );
    const [message, setMessage] = useState(initial.error);
    const [isError, setIsError] = useState(Boolean(initial.error));

    const [confirmation, setConfirmation] =
        useState<PolicyConfirmation | null>(null);

    const dialogRef = useRef<HTMLDialogElement>(null);
    const saveButtonRef = useRef<HTMLButtonElement>(null);
    const cancelButtonRef = useRef<HTMLButtonElement>(null);

    /* The native dialog provides modal focus trapping and an inert background. */
    useEffect(() => {

        if (!confirmation) return;

        const dialog = dialogRef.current;
        const saveButton = saveButtonRef.current;

        if (!dialog) return;

        if (!dialog.open) dialog.showModal();
        cancelButtonRef.current?.focus();

        return () => {
            if (dialog.open) dialog.close();
            if (saveButton?.isConnected) saveButton.focus();
        };

    }, [confirmation]);

    const authorized = user.role === 'head_librarian' &&
        user.accessLevel === 3 && user.status === 'active';

    function updateHours(
        field: Exclude<keyof LibraryPolicy, 'dailyFine'>,
        value: string
    ) {
        setPolicy(current => current ? { ...current, [field]: value } : null);
    }

    /* ========================================
       PREVIEW CHANGES — NO WRITES
    ======================================== */

    function handleSave(event: FormEvent<HTMLFormElement>) {

        event.preventDefault();
        if (!policy || !authorized || confirmation) return;

        setMessage('');
        setIsError(false);

        try {

            if (!dailyFine.trim()) {
                throw new Error('Enter the daily overdue fine.');
            }

            const proposed: LibraryPolicy = {
                ...policy,
                dailyFine: Number(dailyFine)
            };

            if (
                !Number.isFinite(proposed.dailyFine) ||
                proposed.dailyFine < 0 ||
                proposed.dailyFine > 10000 ||
                Math.abs(proposed.dailyFine * 100 - Math.round(proposed.dailyFine * 100)) >= 0.000001
            ) {
                throw new Error('Enter a valid daily fine (0–10000 PHP, up to two decimals).');
            }

            const validTime = (value: string) =>
                /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

            if (
                !validTime(proposed.weekdayOpen) ||
                !validTime(proposed.weekdayClose) ||
                !validTime(proposed.saturdayOpen) ||
                !validTime(proposed.saturdayClose) ||
                proposed.weekdayOpen >= proposed.weekdayClose ||
                proposed.saturdayOpen >= proposed.saturdayClose
            ) {
                throw new Error('Opening times must be earlier than closing times.');
            }

            const previous = getLibraryPolicy();
            const changes = getPolicyChanges(previous, proposed);

            if (!changes.length) {
                setMessage('No policy changes to save.');
                return;
            }

            setConfirmation({ previous, proposed, changes });

        } catch (error) {
            setIsError(true);
            setMessage(error instanceof Error
                ? error.message
                : 'Unable to review library policies.');
        }

    }

    /* ========================================
       CONFIRM AND SAVE POLICY CHANGES
    ======================================== */

    function handleConfirmSave() {

        if (!confirmation || !authorized) return;

        setMessage('');
        setIsError(false);

        try {

            const current = getLibraryPolicy();

            if (getPolicyChanges(confirmation.previous, current).length) {
                throw new Error('Saved policies have changed. Review the latest values before confirming again.');
            }

            const settings = confirmation.proposed;
            const changes = saveLibraryPolicy(user, settings);

            setPolicy(settings);
            setDailyFine(settings.dailyFine.toFixed(2));

            if (!changes.length) {
                setMessage('No policy changes to save.');
                return;
            }

            const logged = recordAuditActivity(
                user,
                'Policy',
                `Changed library policy — ${changes.join('; ')}`
            );

            setIsError(!logged);
            setMessage(logged
                ? 'Policy changes saved successfully.'
                : 'Policy changes saved, but the audit record could not be written.');

        } catch (error) {
            setIsError(true);
            setMessage(error instanceof Error
                ? error.message
                : 'Unable to save library policies.');
        } finally {
            setConfirmation(null);
        }

    }

    if (!authorized) {
        return <div className="hd-notice hd-error" role="alert">Unauthorized policy settings access.</div>;
    }

    return (
        <div className="hd-page ps-page">
            <div className="hd-notice">
                <Info size={17} aria-hidden="true" />
                <span>
                    Policy values are demonstration settings. Confirm changes with the library before use.
                </span>
            </div>

            {message && (
                <div
                    className={`hd-notice ${isError ? 'hd-error' : ''}`}
                    role={isError ? 'alert' : 'status'}
                >
                    {message}
                </div>
            )}

            {policy && (
                <form className="ps-form" onSubmit={handleSave}>
                    <section className="ps-panel">
                        <div className="ps-heading">
                            <h2>Borrowing and reservation rules</h2>
                        </div>

                        <div className="ps-grid">
                            <label>
                                Student loan period
                                <input value="Overnight" readOnly />
                            </label>

                            <label>
                                Student maximum active loans
                                <input value="1 (mockup reference)" readOnly />
                            </label>

                            <label>
                                Fine per overdue day (PHP)
                                <input
                                    type="number"
                                    min="0"
                                    max="10000"
                                    step="0.01"
                                    value={dailyFine}
                                    onChange={event => setDailyFine(event.target.value)}
                                    required
                                />
                                <small>Applies to newly issued loans.</small>
                            </label>

                            <label>
                                Reservation hold period (hours)
                                <input value="24 (mockup reference)" readOnly />
                            </label>

                            <label>
                                Return deadline
                                <input value="9:00 AM the following day" readOnly />
                            </label>

                            <label>
                                Friday borrowing
                                <input value="Monday, 9:00 AM" readOnly />
                            </label>

                            <label>
                                Due reminder
                                <input value="5 hours before deadline" readOnly />
                            </label>
                        </div>

                        <p className="ps-note">
                            Read-only rules remain unchanged. Loan limit and hold period are mockup references pending service verification.
                        </p>
                    </section>

                    <section className="ps-panel">
                        <div className="ps-heading">
                            <h2>Library operating hours</h2>
                        </div>

                        <div className="ps-grid">
                            <fieldset className="ps-hours">
                                <legend>Monday–Friday</legend>
                                <label>
                                    Opens
                                    <input
                                        type="time"
                                        value={policy.weekdayOpen}
                                        onChange={event => updateHours('weekdayOpen', event.target.value)}
                                        required
                                    />
                                </label>
                                <label>
                                    Closes
                                    <input
                                        type="time"
                                        value={policy.weekdayClose}
                                        onChange={event => updateHours('weekdayClose', event.target.value)}
                                        required
                                    />
                                </label>
                            </fieldset>

                            <fieldset className="ps-hours">
                                <legend>Saturday</legend>
                                <label>
                                    Opens
                                    <input
                                        type="time"
                                        value={policy.saturdayOpen}
                                        onChange={event => updateHours('saturdayOpen', event.target.value)}
                                        required
                                    />
                                </label>
                                <label>
                                    Closes
                                    <input
                                        type="time"
                                        value={policy.saturdayClose}
                                        onChange={event => updateHours('saturdayClose', event.target.value)}
                                        required
                                    />
                                </label>
                            </fieldset>
                        </div>

                        <p className="ps-note">
                            Times are Philippine time. Operating hours are saved for reference only; they do not restrict transactions or sign-in.
                        </p>

                        <div className="ps-actions">
                            <button
                                ref={saveButtonRef}
                                type="submit"
                                className="lu-primary-button ps-save"
                            >
                                <Save size={16} aria-hidden="true" />
                                Save Policy Changes
                            </button>
                        </div>
                    </section>
                </form>
            )}

            {/* POLICY CHANGE CONFIRMATION */}

            {confirmation && (
                <dialog
                    ref={dialogRef}
                    className="ps-confirm-dialog"
                    aria-labelledby="ps-confirm-title"
                    aria-describedby="ps-confirm-description"
                    onCancel={(event) => {
                        event.preventDefault();
                        setConfirmation(null);
                    }}
                >
                    <div className="ps-confirm-heading">
                        <h2 id="ps-confirm-title">
                            Confirm Policy Changes
                        </h2>

                        <button
                            type="button"
                            className="ps-confirm-close"
                            aria-label="Close confirmation"
                            onClick={() => setConfirmation(null)}
                        >
                            <X size={20} aria-hidden="true" />
                        </button>
                    </div>

                    <div className="ps-confirm-body">
                        <p id="ps-confirm-description">
                            Review the changes below before saving.
                            Only modified settings are listed.
                        </p>

                        <div className="ps-change-list">
                            {confirmation.changes.map((change) => (
                                <div
                                    className="ps-change"
                                    key={change.label}
                                >
                                    <h3>{change.label}</h3>

                                    <div className="ps-change-values">
                                        <div className="ps-change-before">
                                            <small>Current value</small>
                                            <strong>{change.before}</strong>
                                        </div>

                                        <ArrowRight
                                            size={18}
                                            aria-hidden="true"
                                        />

                                        <div className="ps-change-after">
                                            <small>New value</small>
                                            <strong>{change.after}</strong>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="hd-notice ps-confirm-notice">
                            <Info size={17} aria-hidden="true" />
                            <span>
                                Changes will take effect after confirmation
                                and will be recorded in Audit History.
                                Fine changes apply to newly issued loans only.
                                Operating hours are for reference only.
                            </span>
                        </div>
                    </div>

                    <div className="ps-confirm-actions">
                        <button
                            ref={cancelButtonRef}
                            type="button"
                            className="lu-outline-button"
                            onClick={() => setConfirmation(null)}
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="lu-primary-button ps-save"
                            onClick={handleConfirmSave}
                        >
                            <Save size={16} aria-hidden="true" />
                            Confirm Save
                        </button>
                    </div>
                </dialog>
            )}
        </div>
    );
>>>>>>> feature/head-librarian-part2
}