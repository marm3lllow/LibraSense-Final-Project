import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown, Info, Plus, Users, X } from 'lucide-react';
import type { User } from '../../types/user';

import {
    getLevelOneAccounts,
    getLevelTwoAccounts,
    saveLevelTwoAccount,
    setLevelTwoAccountStatus
} from '../../services/auth.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/staff-users.css';

/* ========================================
   ACCOUNT LABELS AND DATA
======================================== */

const roles: Record<User['role'], string> = {
    student: 'Student',
    faculty: 'Faculty',
    staff: 'Staff',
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

type RoleFilter = 'all' | (typeof roleFilters)[number];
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
            error: ''
        };
    } catch {
        return {
            accounts: [] as User[],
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

    const statistics = [
        { label: 'Students', value: accounts.filter((account) => account.role === 'student').length, color: 'blue' },
        { label: 'Faculty', value: accounts.filter((account) => account.role === 'faculty').length, color: 'purple' },
        { label: 'Library Staff', value: accounts.filter((account) => account.accessLevel === 2).length, color: 'cyan' },
        { label: 'Inactive', value: accounts.filter((account) => account.status === 'deactivated').length, color: 'lavender' }
    ];

    const filtered = accounts.filter((account) =>
        (roleFilter === 'all' || account.role === roleFilter) &&
        (statusFilter === 'all' || account.status === statusFilter) &&
        [account.fullName, account.idNumber, account.email, roles[account.role]].some((value) =>
            value.toLowerCase().includes(normalizedQuery)
        )
    );

    function handleSaved(message: string) {
        setModal(null);
        setData(loadAccounts(user.userId));
        setFeedback(message);
    }

    return (
        <div className="hd-page su-page">
            <section className="hd-statistics" aria-label="Account statistics">
                {statistics.map((stat) => (
                    <article className={`hd-stat-card hd-${stat.color}`} key={stat.label}>
                        <strong>{data.error ? '—' : stat.value.toLocaleString('en-PH')}</strong>
                        <span>{stat.label}</span>
                    </article>
                ))}
            </section>

            {data.error && <div className="hd-notice hd-error" role="alert"><Info size={17} />{data.error}</div>}
            {feedback && <div className="hd-notice" role="status"><Info size={17} />{feedback}</div>}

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