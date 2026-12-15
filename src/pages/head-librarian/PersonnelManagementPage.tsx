import { useState } from 'react';
import type { FormEvent } from 'react';

import {
    getLevelTwoAccounts,
    saveLevelTwoAccount,
    setLevelTwoAccountStatus
} from '../../services/auth.service';

import {
    getPendingArchiveRequests,
    approveArchiveRequest,
    rejectArchiveRequest
} from '../../data/books';

import type { User } from '../../types/user';

import '../../styles/accounts.css';

interface PersonnelManagementPageProps {
    user: User;
}

export default function PersonnelManagementPage({
    user
}: PersonnelManagementPageProps) {
    const [accounts, setAccounts] = useState(
        () => getLevelTwoAccounts(user.userId)
    );

    const [archiveRequests, setArchiveRequests] = useState(
        () => getPendingArchiveRequests()
    );

    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<User | null>(null);

    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);

    function refreshAccounts() {
        setAccounts(getLevelTwoAccounts(user.userId));
    }

    function refreshArchiveRequests() {
        setArchiveRequests(getPendingArchiveRequests());
    }

    function handleApproveArchive(requestId: string) {
        const result = approveArchiveRequest(requestId);
        setIsError(!result.success);
        setMessage(result.message);
        refreshArchiveRequests();
    }

    function handleRejectArchive(requestId: string) {
        const result = rejectArchiveRequest(requestId);
        setIsError(!result.success);
        setMessage(result.message);
        refreshArchiveRequests();
    }

    function openCreateForm() {
        setEditing(null);
        setMessage('');
        setShowForm(true);
    }

    function openEditForm(account: User) {
        setEditing(account);
        setMessage('');
        setShowForm(true);
    }

    function handleSave(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        const form = new FormData(event.currentTarget);

        const error = saveLevelTwoAccount(
            user.userId,
            {
                idNumber: String(form.get('idNumber')),
                fullName: String(form.get('fullName')),
                email: String(form.get('email')),
                role: (
                    editing?.role ?? form.get('role')
                ) as 'librarian' | 'library_staff',
                password: String(
                    form.get('password') ?? ''
                )
            },
            editing?.userId
        );

        if (error) {
            setIsError(true);
            setMessage(error);
            return;
        }

        setIsError(false);

        setMessage(
            editing
                ? 'Personnel account updated successfully.'
                : 'Personnel account created successfully.'
        );

        setEditing(null);
        setShowForm(false);
        refreshAccounts();
    }

    function handleStatus(account: User) {
        const status =
            account.status === 'active'
                ? 'deactivated'
                : 'active';

        if (!window.confirm(
            `Are you sure you want to change this account to ${status}?`
        )) {
            return;
        }

        const error = setLevelTwoAccountStatus(
            user.userId,
            account.userId,
            status
        );

        setIsError(Boolean(error));

        setMessage(
            error ?? `Account ${status} successfully.`
        );

        refreshAccounts();
    }

    const filteredAccounts = accounts.filter((account) => {
        const query = search.trim().toLowerCase();

        const matchesSearch =
            account.fullName.toLowerCase().includes(query) ||
            account.idNumber.toLowerCase().includes(query) ||
            account.email.toLowerCase().includes(query);

        const matchesRole =
            roleFilter === 'all' ||
            account.role === roleFilter;

        const matchesStatus =
            statusFilter === 'all' ||
            account.status === statusFilter;

        return matchesSearch &&
            matchesRole &&
            matchesStatus;
    });

    return (
        <section className="accounts-section">
            <div style={{ marginBottom: '2rem' }}>
                <div className="accounts-header">
                    <div>
                        <h2>Book Archive Approval Requests</h2>
                        <p>
                            Review and approve or decline book archive requests submitted by Librarians.
                        </p>
                    </div>
                </div>

                {archiveRequests.length === 0 ? (
                    <div className="accounts-empty">
                        <h3>No pending archive requests</h3>
                        <p>All librarian archive requests have been reviewed.</p>
                    </div>
                ) : (
                    <div className="accounts-table-wrapper">
                        <table className="accounts-table">
                            <thead>
                                <tr>
                                    <th>Book(s)</th>
                                    <th>Book ID(s)</th>
                                    <th>Reason</th>
                                    <th>Requested By</th>
                                    <th>Date Requested</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {archiveRequests.map((req) => (
                                    <tr key={req.id}>
                                        <td>{req.bookTitles.join(', ')}</td>
                                        <td>{req.bookIds.join(', ')}</td>
                                        <td>{req.reason}</td>
                                        <td>{req.requestedBy}</td>
                                        <td>
                                            {new Date(req.requestedAt).toLocaleDateString('en-PH', {
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric'
                                            })}
                                        </td>
                                        <td>
                                            <div className="account-actions">
                                                <button
                                                    type="button"
                                                    className="approve-button"
                                                    onClick={() => handleApproveArchive(req.id)}
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    type="button"
                                                    className="reject-button"
                                                    onClick={() => handleRejectArchive(req.id)}
                                                >
                                                    Reject
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="accounts-header">
                <div>
                    <h2>Library Personnel Management</h2>

                    <p>
                        Manage librarian and library staff accounts.
                    </p>
                </div>

                <button
                    className="edit-button"
                    onClick={openCreateForm}
                >
                    + Add Personnel
                </button>
            </div>

            <div className="member-filters">
                <input
                    type="search"
                    aria-label="Search personnel"
                    placeholder="Search name, ID or email"
                    value={search}
                    onChange={(e) =>
                        setSearch(e.target.value)
                    }
                />

                <select
                    aria-label="Filter personnel role"
                    value={roleFilter}
                    onChange={(e) =>
                        setRoleFilter(e.target.value)
                    }
                >
                    <option value="all">All Roles</option>
                    <option value="librarian">
                        Librarian
                    </option>
                    <option value="library_staff">
                        Library Staff
                    </option>
                </select>

                <select
                    aria-label="Filter personnel status"
                    value={statusFilter}
                    onChange={(e) =>
                        setStatusFilter(e.target.value)
                    }
                >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="deactivated">
                        Deactivated
                    </option>
                </select>
            </div>

            {message && (
                <p
                    className={
                        isError
                            ? 'account-message error'
                            : 'account-message success'
                    }
                    role={isError ? 'alert' : 'status'}
                >
                    {message}
                </p>
            )}

            {showForm && (
                <form
                    className="member-edit-form"
                    onSubmit={handleSave}
                    key={editing?.userId ?? 'new'}
                >
                    <h3>
                        {editing
                            ? 'Edit Personnel Account'
                            : 'Create Personnel Account'}
                    </h3>

                    <label htmlFor="personnelId">
                        ID Number
                    </label>

                    <input
                        id="personnelId"
                        name="idNumber"
                        defaultValue={editing?.idNumber}
                        required
                    />

                    <label htmlFor="personnelName">
                        Full Name
                    </label>

                    <input
                        id="personnelName"
                        name="fullName"
                        defaultValue={editing?.fullName}
                        required
                    />

                    <label htmlFor="personnelEmail">
                        Institutional Email
                    </label>

                    <input
                        id="personnelEmail"
                        type="email"
                        name="email"
                        placeholder="staff@myCampus.com"
                        defaultValue={editing?.email}
                        required
                    />

                    {!editing && (
                        <>
                            <label htmlFor="personnelRole">
                                Account Role
                            </label>

                            <select
                                id="personnelRole"
                                name="role"
                                required
                            >
                                <option value="librarian">
                                    Librarian
                                </option>

                                <option value="library_staff">
                                    Library Staff
                                </option>
                            </select>

                            <label htmlFor="personnelPassword">
                                Demo Password
                            </label>

                            <input
                                id="personnelPassword"
                                name="password"
                                type="password"
                                placeholder="At least 8 characters"
                                autoComplete="new-password"
                                minLength={8}
                                required
                            />

                            <p className="personnel-note">
                                Use fictional account information
                                and a demo password only.
                            </p>
                        </>
                    )}

                    <div className="account-actions">
                        <button
                            type="submit"
                            className="edit-button"
                        >
                            {editing
                                ? 'Save Changes'
                                : 'Create Account'}
                        </button>

                        <button
                            type="button"
                            className="cancel-button"
                            onClick={() => {
                                setShowForm(false);
                                setEditing(null);
                                setMessage('');
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {filteredAccounts.length === 0 ? (
                <div className="accounts-empty">
                    <h3>No personnel found</h3>
                    <p>Try changing your search or filters.</p>
                </div>
            ) : (
                <div className="accounts-table-wrapper">
                    <table className="accounts-table">
                        <thead>
                            <tr>
                                <th>ID Number</th>
                                <th>Full Name</th>
                                <th>Email</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredAccounts.map((account) => (
                                <tr key={account.userId}>
                                    <td>{account.idNumber}</td>
                                    <td>{account.fullName}</td>
                                    <td>{account.email}</td>

                                    <td className="account-role">
                                        {account.role.replace(/_/g, ' ')}
                                    </td>

                                    <td>
                                        <span
                                            className={
                                                `member-status status-${account.status}`
                                            }
                                        >
                                            {account.status}
                                        </span>
                                    </td>

                                    <td>
                                        <div className="account-actions">
                                            <button
                                                className="edit-button"
                                                onClick={() =>
                                                    openEditForm(account)
                                                }
                                            >
                                                Edit
                                            </button>

                                            <button
                                                className={
                                                    account.status === 'active'
                                                        ? 'reject-button'
                                                        : 'approve-button'
                                                }
                                                onClick={() =>
                                                    handleStatus(account)
                                                }
                                            >
                                                {account.status === 'active'
                                                    ? 'Deactivate'
                                                    : 'Activate'}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}