import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown, Info, Plus, Users, X } from 'lucide-react';
import type { User } from '../../types/user';

import {
    getLevelOneAccounts,
    getLevelTwoAccounts,
    saveLevelTwoAccount,
    setLevelTwoAccountStatus,
    getLibraryRegistrationRequests,
    reviewLibraryRegistration
} from '../../services/auth.service';
import type { LibraryRegistrationRequest } from '../../services/auth.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/staff-users.css';

/* ========================================
   ACCOUNT LABELS AND DATA
======================================== */

const roles: Record<User['role'], string> = {
    student: 'Student',
    faculty: 'Faculty',
    staff: 'University Staff',
    librarian: 'Librarian',
    library_staff: 'Library Staff',
    head_librarian: 'Head Librarian'
};

const statuses: Record<User['status'], string> = {
    active: 'Active',
    deactivated: 'Inactive',
    pending: 'Pending',
    rejected: 'Rejected'
};

const roleFilters = [
    'student',
    'faculty',
    'staff',
    'librarian',
    'library_staff'
] as const;

type RoleFilter = 'all' | 'level2' | (typeof roleFilters)[number];
type StatusFilter = 'all' | User['status'];
type PersonnelRole = 'librarian' | 'library_staff';

function loadAccounts(actorId: number) {
    try {
        const accounts = [
            ...getLevelTwoAccounts(actorId),
            ...getLevelOneAccounts(actorId)
        ];

        return {
            accounts: accounts.sort((first, second) =>
                first.fullName.localeCompare(second.fullName)
            ),
            requests: getLibraryRegistrationRequests(actorId),
            error: ''
        };
    } catch {
        return {
            accounts: [] as User[],
            requests: [] as LibraryRegistrationRequest[],
            error: 'Unable to load library accounts.'
        };
    }
}

/* ========================================
   ACCOUNT DETAILS MODAL
======================================== */

interface AccountModalProps {
    actorId: number;
    account: User | null;
    onClose: () => void;
    onSaved: (message: string) => void;
}

function AccountModal({
    actorId,
    account,
    onClose,
    onSaved
}: AccountModalProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const adding = account === null;
    const personnel = account?.accessLevel === 2;
    const editable = adding || personnel;

    const [idNumber, setIdNumber] = useState(account?.idNumber ?? '');
    const [fullName, setFullName] = useState(account?.fullName ?? '');
    const [email, setEmail] = useState(account?.email ?? '');
    const [role, setRole] = useState<PersonnelRole>(
        account?.role === 'library_staff' ? 'library_staff' : 'librarian'
    );
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [confirmStatus, setConfirmStatus] = useState(false);

    useEffect(() => {
        const element = dialog.current;

        if (element && !element.open) {
            element.showModal();
        }
    }, []);

    function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError('');

        if (!editable) return;

        try {
            const result = saveLevelTwoAccount(
                actorId,
                {
                    idNumber,
                    fullName,
                    email,
                    role,
                    password: adding ? password : ''
                },
                account?.userId
            );

            if (result) {
                setError(result);
                return;
            }

            onSaved(adding ? 'Personnel account created.' : 'Account details updated.');
        } catch {
            setError('Unable to save account changes.');
        }
    }

    function changeStatus() {
        if (!account || !personnel) return;

        if (account.status !== 'active' && account.status !== 'deactivated') return;

        const nextStatus = account.status === 'active' ? 'deactivated' : 'active';

        try {
            const result = setLevelTwoAccountStatus(actorId, account.userId, nextStatus);

            if (result) {
                setError(result);
                setConfirmStatus(false);
                return;
            }

            onSaved(nextStatus === 'active' ? 'Account activated.' : 'Account deactivated.');
        } catch {
            setError('Unable to update account status.');
            setConfirmStatus(false);
        }
    }

    return (
        <dialog
            ref={dialog}
            className="su-dialog"
            aria-labelledby="su-dialog-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClose={onClose}
        >
            <div className="su-heading">
                <h2 id="su-dialog-title">
                    {adding ? 'Add Personnel' : 'Account Details'}
                </h2>

                <button
                    type="button"
                    className="su-close"
                    aria-label="Close account details"
                    onClick={onClose}
                >
                    <X size={20} />
                </button>
            </div>

            <form className="su-form" onSubmit={save}>
                {account && (
                    <div className="su-account-summary">
                        <span>Access Level {account.accessLevel}</span>
                        <span className={`su-status su-status-${account.status}`}>
                            {statuses[account.status]}
                        </span>
                    </div>
                )}

                <div className="su-fields">
                    <label>
                        ID Number
                        <input
                            value={idNumber}
                            onChange={(event) => setIdNumber(event.target.value)}
                            readOnly={!editable}
                            required
                        />
                    </label>

                    <label>
                        Full Name
                        <input
                            value={fullName}
                            onChange={(event) => setFullName(event.target.value)}
                            readOnly={!editable}
                            required
                        />
                    </label>

                    <label>
                        Institutional Email
                        <input
                            type="email"
                            placeholder="staff@myCampus.com"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            readOnly={!editable}
                            required
                        />
                    </label>

                    <label>
                        Role
                        {adding ? (
                            <div className="su-select-wrapper">
                                <select
                                    value={role}
                                    onChange={(event) => setRole(event.target.value as PersonnelRole)}
                                >
                                    <option value="librarian">Librarian</option>
                                    <option value="library_staff">Library Staff</option>
                                </select>
                                <ChevronDown className="su-chevron" size={16} aria-hidden="true" />
                            </div>
                        ) : (
                            <input value={roles[account.role]} readOnly />
                        )}
                    </label>

                    {adding && (
                        <label className="su-wide">
                            Demo Password
                            <input
                                type="password"
                                autoComplete="new-password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                minLength={8}
                                required
                            />
                            <small>At least 8 characters. Use fictional demo credentials only.</small>
                        </label>
                    )}
                </div>

                {!editable && (
                    <p className="su-note">
                        Routine member account updates are handled by Level 2 library personnel.
                    </p>
                )}

                {error && <p className="su-error" role="alert">{error}</p>}

                {confirmStatus && account && (
                    <div className="su-confirm" role="group" aria-label="Confirm account status change">
                        <p>
                            {account.status === 'active'
                                ? 'Deactivate this account? Its existing records will be retained.'
                                : 'Activate this account? The user will regain access.'}
                        </p>
                        <div className="su-actions">
                            <button type="button" className="lu-outline-button" onClick={() => setConfirmStatus(false)}>
                                Cancel
                            </button>
                            <button type="button" className="lu-primary-button" onClick={changeStatus}>
                                Confirm {account.status === 'active' ? 'Deactivation' : 'Activation'}
                            </button>
                        </div>
                    </div>
                )}

                {!confirmStatus && (
                    <div className="su-footer">
                        {personnel && account && (account.status === 'active' || account.status === 'deactivated') && (
                            <button
                                type="button"
                                className="lu-outline-button"
                                onClick={() => {
                                    setError('');
                                    setConfirmStatus(true);
                                }}
                            >
                                {account.status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                        )}

                        <div className="su-actions">
                            <button type="button" className="lu-outline-button" onClick={onClose}>
                                {editable ? 'Cancel' : 'Close'}
                            </button>

                            {editable && (
                                <button type="submit" className="lu-primary-button">
                                    {adding ? 'Create Account' : 'Save Changes'}
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </form>
        </dialog>
    );
}

/* ========================================
   PERSONNEL VERIFICATION REQUEST REVIEW
======================================== */

const requestStatuses = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' } as const;

function RegistrationRequestModal({
    actorId, request, onClose, onSaved
}: {
    actorId: number;
    request: LibraryRegistrationRequest;
    onClose: () => void;
    onSaved: (message: string) => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [note, setNote] = useState('');
    const [error, setError] = useState('');
    const [decision, setDecision] = useState<'approved' | 'rejected' | null>(null);

    useEffect(() => {
        if (dialog.current && !dialog.current.open) dialog.current.showModal();
    }, []);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!decision || !note.trim()) return;
        try {
            const result = reviewLibraryRegistration(actorId, request.id, decision, note);
            if (result) { setError(result); return; }
            onSaved(decision === 'approved'
                ? 'Personnel request approved. The applicant can now sign in as Level 2.'
                : 'Personnel request rejected. No account or access was granted.');
        } catch {
            setError('Unable to save the review. Try again.');
        }
    }

    const pending = request.status === 'pending';
    return (
        <dialog ref={dialog} className="su-dialog" aria-labelledby="su-request-title"
            onCancel={event => { event.preventDefault(); onClose(); }} onClose={onClose}>
            <div className="su-heading">
                <h2 id="su-request-title">Personnel Verification Request</h2>
                <button type="button" className="su-close" aria-label="Close request" onClick={onClose}><X size={20} /></button>
            </div>
            <form className="su-form" onSubmit={submit}>
                <div className="su-account-summary">
                    <span>Requested access: Level 2</span>
                    <span className={`su-status su-status-${request.status === 'approved' ? 'active' : request.status}`}>
                        {requestStatuses[request.status]}
                    </span>
                </div>
                <div className="su-fields">
                    <label>Employee ID<input value={request.idNumber} readOnly /></label>
                    <label>Full Name<input value={request.fullName} readOnly /></label>
                    <label>Institutional Email<input value={request.email} readOnly /></label>
                    <label>Requested Role<input value={roles[request.role]} readOnly /></label>
                </div>
                <div className={`hd-notice${request.matchesDemoRoster ? '' : ' hd-error'}`} role="status">
                    <Info size={17} />
                    <span>{request.matchesDemoRoster
                        ? 'Matches an eligible simulated library personnel record. Confirm the applicant before approving.'
                        : 'No matching eligible simulated library personnel record. Approval is blocked; reject the request if identity cannot be verified.'}</span>
                </div>
                {pending ? (
                    <>
                        {decision ? (
                            <div className="su-confirm">
                                <strong>{decision === 'approved' ? 'Confirm approval and create the Level 2 account?' : 'Confirm rejection of this request?'}</strong>
                                <label className="su-registration-note">
                                    {decision === 'approved' ? 'Verification note' : 'Rejection reason'}
                                    <textarea value={note} onChange={event => setNote(event.target.value)}
                                        rows={3} maxLength={500} required />
                                </label>
                                <div className="su-actions">
                                    <button type="button" className="lu-outline-button" onClick={() => {setDecision(null);setError('');}}>Cancel</button>
                                    <button type="submit" className="lu-primary-button" disabled={!note.trim()}>
                                        Confirm {decision === 'approved' ? 'Approval' : 'Rejection'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="su-actions">
                                <button type="button" className="lu-outline-button" onClick={() => setDecision('rejected')}>Reject</button>
                                <button type="button" className="lu-primary-button" disabled={!request.matchesDemoRoster} onClick={() => setDecision('approved')}>Approve</button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="su-confirm">
                        <strong>Review decision: {requestStatuses[request.status]}</strong>
                        <p>Reviewed by: {request.reviewedBy ?? 'Not recorded'}</p>
                        <p>{request.reviewNote ?? 'No review note'}</p>
                    </div>
                )}
                {error && <p className="su-error" role="alert">{error}</p>}
                <div className="su-footer">
                    <button type="button" className="lu-outline-button" onClick={onClose}>Close</button>
                </div>
            </form>
        </dialog>
    );
}

/* ========================================
   STAFF AND USERS PAGE
======================================== */

interface PersonnelManagementPageProps {
    user: User;
    searchQuery?: string;
    onSearchChange?: (query: string) => void;
}

export default function PersonnelManagementPage({
    user,
    searchQuery,
    onSearchChange
}: PersonnelManagementPageProps) {
    const [data, setData] = useState(() => loadAccounts(user.userId));
    const [localQuery, setLocalQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [modal, setModal] = useState<User | 'add' | null>(null);
    const [feedback, setFeedback] = useState('');
    const [requestModal, setRequestModal] = useState<LibraryRegistrationRequest | null>(null);
    const [requestFilter, setRequestFilter] = useState<'pending' | 'all'>('pending');

    useEffect(() => {
        function refresh() {
            setData(loadAccounts(user.userId));
        }

        window.addEventListener('storage', refresh);
        window.addEventListener('focus', refresh);

        return () => {
            window.removeEventListener('storage', refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [user.userId]);

    const query = searchQuery ?? localQuery;
    const normalizedQuery = query.trim().toLowerCase();
    const accounts = data.accounts;
    const pendingRequests = data.requests.filter(request => request.status === 'pending');
    const visibleRequests = requestFilter === 'pending' ? pendingRequests : data.requests;

    const statistics = [
        { label: 'Students', roleTarget: 'student' as const, statusTarget: 'all' as const, value: accounts.filter((account) => account.role === 'student').length, color: 'blue' },
        { label: 'Faculty', roleTarget: 'faculty' as const, statusTarget: 'all' as const, value: accounts.filter((account) => account.role === 'faculty').length, color: 'purple' },
        { label: 'Library Staff', roleTarget: 'level2' as const, statusTarget: 'all' as const, value: accounts.filter((account) => account.accessLevel === 2).length, color: 'cyan' },
        { label: 'Inactive', roleTarget: 'all' as const, statusTarget: 'deactivated' as const, value: accounts.filter((account) => account.status === 'deactivated').length, color: 'lavender' }
    ];

    const filtered = accounts.filter((account) =>
        (roleFilter === 'all' || (roleFilter === 'level2' ? account.accessLevel === 2 : account.role === roleFilter)) &&
        (statusFilter === 'all' || account.status === statusFilter) &&
        [account.fullName, account.idNumber, account.email, roles[account.role]].some((value) =>
            value.toLowerCase().includes(normalizedQuery)
        )
    );

    function handleSaved(message: string) {
        setModal(null);
        setRequestModal(null);
        setData(loadAccounts(user.userId));
        setFeedback(message);
    }

    return (
        <div className="hd-page su-page">
            <section className="hd-statistics" aria-label="Account statistics">
                {statistics.map((stat) => (
                    <button type="button" className={`hd-stat-card hd-${stat.color}`} key={stat.label}
                        aria-pressed={roleFilter === stat.roleTarget && statusFilter === stat.statusTarget}
                        onClick={() => { setRoleFilter(stat.roleTarget); setStatusFilter(stat.statusTarget); }}>
                        <strong>{data.error ? '—' : stat.value.toLocaleString('en-PH')}</strong>
                        <span>{stat.label}</span>
                    </button>
                ))}
            </section>

            {data.error && <div className="hd-notice hd-error" role="alert"><Info size={17} />{data.error}</div>}
            {feedback && <div className="hd-notice" role="status"><Info size={17} />{feedback}</div>}

            <section className="su-panel">
                <div className="su-heading">
                    <h2>Personnel Verification Requests</h2>
                    <span className="su-note">{pendingRequests.length} pending</span>
                </div>
                <div className="su-toolbar">
                    <div className="su-select-wrapper">
                        <select aria-label="Filter personnel requests" value={requestFilter}
                            onChange={event => setRequestFilter(event.target.value as 'pending' | 'all')}>
                            <option value="pending">Pending requests</option>
                            <option value="all">All requests / history</option>
                        </select>
                        <ChevronDown className="su-chevron" size={16} aria-hidden="true" />
                    </div>
                </div>
                {visibleRequests.length === 0 ? (
                    <div className="su-empty">
                        <Users size={32} strokeWidth={1.5} aria-hidden="true" />
                        <strong>{data.error ? 'Requests unavailable' : 'No matching verification requests'}</strong>
                        <span>New library personnel applications appear here.</span>
                    </div>
                ) : (
                    <div className="su-table-wrapper">
                        <table className="su-table">
                            <thead><tr><th scope="col">Applicant</th><th scope="col">Requested Role</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                            <tbody>
                                {visibleRequests.map(request => (
                                    <tr key={request.id}>
                                        <td><div className="su-name"><strong>{request.fullName}</strong><small>{request.idNumber}</small></div></td>
                                        <td>{roles[request.role]}</td>
                                        <td><span className={`su-status su-status-${request.status === 'approved' ? 'active' : request.status}`}>{requestStatuses[request.status]}</span></td>
                                        <td><button type="button" className="lu-outline-button" onClick={() => setRequestModal(request)}>{request.status === 'pending' ? 'Review' : 'View'}</button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="su-panel">
                <div className="su-heading">
                    <h2>Accounts and roles</h2>
                    <div className="su-actions">
                        <span className="su-note">{filtered.length} records</span>
                        <button type="button" className="lu-primary-button" onClick={() => setModal('add')}>
                            <Plus size={16} aria-hidden="true" />
                            Add Personnel
                        </button>
                    </div>
                </div>

                <div className="su-toolbar">
                    <input
                        type="search"
                        aria-label="Search accounts"
                        placeholder="Search name, ID or email"
                        value={query}
                        onChange={(event) => {
                            if (onSearchChange) onSearchChange(event.target.value);
                            else setLocalQuery(event.target.value);
                        }}
                    />

                    <div className="su-select-wrapper">
                        <select
                            aria-label="Filter account role"
                            value={roleFilter}
                            onChange={(event) => setRoleFilter(event.target.value as RoleFilter)}
                        >
                            <option value="all">All roles</option>
                            <option value="level2">All library personnel (Level 2)</option>
                            {roleFilters.map((item) => (
                                <option value={item} key={item}>{roles[item]}</option>
                            ))}
                        </select>
                        <ChevronDown className="su-chevron" size={16} strokeWidth={1.8} aria-hidden="true" />
                    </div>

                    <div className="su-select-wrapper">
                        <select
                            aria-label="Filter account status"
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value as StatusFilter)
                            }
                        >
                            <option value="all">All statuses</option>
                            <option value="active">Active</option>
                            <option value="deactivated">Inactive</option>
                            <option value="pending">Pending</option>
                            <option value="rejected">Rejected</option>
                        </select>
                        <ChevronDown
                            className="su-chevron"
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <div className="su-empty">
                        <Users size={36} strokeWidth={1.5} aria-hidden="true" />
                        <strong>No matching accounts</strong>
                        <span>Try another search, role, or status.</span>
                    </div>
                ) : (
                    <div className="su-table-wrapper">
                        <table className="su-table">
                            <thead>
                                <tr>
                                    <th scope="col">Name</th>
                                    <th scope="col">Role</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((account) => (
                                    <tr key={account.userId}>
                                        <td>
                                            <div className="su-name">
                                                <strong>{account.fullName}</strong>
                                                <small>{account.idNumber}</small>
                                            </div>
                                        </td>
                                        <td>{roles[account.role]}</td>
                                        <td>
                                            <span className={`su-status su-status-${account.status}`}>
                                                {statuses[account.status]}
                                            </span>
                                        </td>
                                        <td>
                                            <button type="button" className="lu-outline-button" onClick={() => setModal(account)}>
                                                View
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <div className="hd-notice">
                <Info size={17} />
                <span>Manage Level 2 personnel and review Level 1 accounts. Account data is stored locally for this prototype.</span>
            </div>

            {requestModal && (
                <RegistrationRequestModal
                    key={requestModal.id}
                    actorId={user.userId}
                    request={requestModal}
                    onClose={() => setRequestModal(null)}
                    onSaved={handleSaved}
                />
            )}

            {modal !== null && (
                <AccountModal
                    key={modal === 'add' ? 'add' : modal.userId}
                    actorId={user.userId}
                    account={modal === 'add' ? null : modal}
                    onClose={() => setModal(null)}
                    onSaved={handleSaved}
                />
            )}
        </div>
    );
}
