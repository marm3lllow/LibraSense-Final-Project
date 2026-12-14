import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import {
    Pencil, UserX, UserCheck, X, Save, Users
} from 'lucide-react';

import {
    getLevelOneAccounts, updateLevelOneAccount,
    setLevelOneAccountStatus
} from '../../services/auth.service';

import { getMemberActivity } from '../../services/member-activity.service';
import AccountApprovalPage from './AccountApprovalPage';
import MemberConfirmationDialog from './MemberConfirmationDialog';

import type { User } from '../../types/user';
import '../../styles/accounts.css';

interface MemberManagementPageProps {
    user: User;
    searchQuery: string;
}

type MemberSort = 'name' | 'visits';

const avatarColors = [
    '#3168e9', '#168453', '#6251a7', '#b36b30',
    '#218b83', '#3f519d', '#a82b49', '#647089'
];

function formatVisitDate(value?: string): string {
    if (!value) return '—';

    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Manila'
    }).format(new Date(value));
}

export default function MemberManagementPage({
    user, searchQuery
}: MemberManagementPageProps) {

    const [members, setMembers] = useState(
        () => getLevelOneAccounts(user.userId)
    );

    const [activity, setActivity] = useState(getMemberActivity);
    const [tab, setTab] = useState<'members' | 'pending'>('members');

    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sort, setSort] = useState<MemberSort>('name');

    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [editing, setEditing] = useState<User | null>(null);
    const [statusTarget, setStatusTarget] = useState<User | null>(null);

    const [message, setMessage] = useState('');
    const [editError, setEditError] = useState('');

    const editorRef = useRef<HTMLDialogElement>(null);

    // Refresh activity records
    useEffect(() => {
        function refreshActivity() {
            setActivity(getMemberActivity());
        }

        window.addEventListener('storage', refreshActivity);
        window.addEventListener('focus', refreshActivity);

        return () => {
            window.removeEventListener('storage', refreshActivity);
            window.removeEventListener('focus', refreshActivity);
        };
    }, []);

    // Open editing modal
    useEffect(() => {
        const dialog = editorRef.current;

        if (editing && dialog && !dialog.open) {
            dialog.showModal();
        }
    }, [editing]);

    function refreshMembers() {
        setMembers(getLevelOneAccounts(user.userId));
        setActivity(getMemberActivity());
    }

    function changeTab(nextTab: 'members' | 'pending') {
        setTab(nextTab);
        setEditing(null);
        setStatusTarget(null);
        setSelectedIds([]);
        setMessage('');
        setEditError('');
        refreshMembers();
    }

    // Search, filter and sort
    const query = searchQuery.trim().toLowerCase();

    const filteredMembers = members.filter((member) => {
        const matchesSearch = [
            member.fullName,
            member.idNumber,
            member.email
        ].some((value) => value.toLowerCase().includes(query));

        const matchesRole =
            roleFilter === 'all' || member.role === roleFilter;

        const matchesStatus =
            statusFilter === 'all' || member.status === statusFilter;

        return matchesSearch && matchesRole && matchesStatus;

    }).sort((first, second) => {
        if (sort === 'visits' && activity !== null) {
            const firstVisits =
                activity[String(first.userId)]?.visits ?? 0;

            const secondVisits =
                activity[String(second.userId)]?.visits ?? 0;

            if (firstVisits !== secondVisits) {
                return secondVisits - firstVisits;
            }
        }

        return first.fullName.localeCompare(second.fullName, 'en', {
            sensitivity: 'base'
        });
    });

    // Row selection
    const selectedCount = filteredMembers.filter((member) =>
        selectedIds.includes(member.userId)
    ).length;

    const allSelected =
        filteredMembers.length > 0 &&
        selectedCount === filteredMembers.length;

    function toggleMember(userId: number) {
        setSelectedIds((current) =>
            current.includes(userId)
                ? current.filter((id) => id !== userId)
                : [...current, userId]
        );
    }

    function toggleAllMembers() {
        const visibleIds = filteredMembers.map(
            (member) => member.userId
        );

        setSelectedIds((current) =>
            allSelected
                ? current.filter((id) => !visibleIds.includes(id))
                : [...new Set([...current, ...visibleIds])]
        );
    }

    // Member editing
    function openEditor(member: User) {
        setEditing(member);
        setEditError('');
        setMessage('');
    }

    function closeEditor() {
        setEditing(null);
        setEditError('');
    }

    function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!editing) return;

        const form = new FormData(event.currentTarget);

        const error = updateLevelOneAccount(
            user.userId,
            editing.userId,
            {
                idNumber: String(form.get('idNumber')),
                fullName: String(form.get('fullName')),
                email: String(form.get('email'))
            }
        );

        if (error) {
            setEditError(error);
            return;
        }

        setMessage('Account updated successfully.');
        closeEditor();
        refreshMembers();
    }

    // Activate or deactivate member
    function handleStatus(): string | null {
        if (!statusTarget) return 'No account selected.';

        const nextStatus =
            statusTarget.status === 'active'
                ? 'deactivated'
                : 'active';

        const error = setLevelOneAccountStatus(
            user.userId,
            statusTarget.userId,
            nextStatus
        );

        if (error) return error;

        setMessage(
            nextStatus === 'active'
                ? 'Account activated successfully.'
                : 'Account deactivated successfully.'
        );

        setSelectedIds([]);
        refreshMembers();

        return null;
    }

    const isDeactivating = statusTarget?.status === 'active';

    return (
        <section className="member-management mm-page">

            {/* Member tabs */}
            <div className="member-tabs">

                <button type="button"
                    className={`member-tab ${tab === 'members' ? 'selected' : ''}`}
                    aria-pressed={tab === 'members'}
                    onClick={() => changeTab('members')}>
                    All Members
                </button>

                <button type="button"
                    className={`member-tab ${tab === 'pending' ? 'selected' : ''}`}
                    aria-pressed={tab === 'pending'}
                    onClick={() => changeTab('pending')}>
                    Pending Registrations
                </button>

            </div>

            {tab === 'pending' ? (

                <AccountApprovalPage
                    user={user}
                    searchQuery={searchQuery}
                />

            ) : (

                <section className="accounts-section mm-panel">

                    {/* Header */}
                    <div className="accounts-header">
                        <div>
                            <h2>All Members</h2>
                            <p>Manage student, faculty and staff accounts.</p>
                        </div>

                        <span className="member-count">
                            {members.length} Members
                        </span>
                    </div>

                    {/* Inline member toolbar */}
                    <div className="mm-toolbar">

                        {/* Sorting */}
                        <div className="mm-sort-group">

                            <span className="mm-control-label">
                                Sort by:
                            </span>

                            <div className="mm-sort-row">

                                <button type="button"
                                    className={`mm-sort-button ${sort === 'name' ? 'is-active' : ''}`}
                                    aria-pressed={sort === 'name'}
                                    onClick={() => setSort('name')}>
                                    Name (A–Z)
                                </button>

                                <button type="button"
                                    className={`mm-sort-button ${sort === 'visits' ? 'is-active' : ''}`}
                                    aria-pressed={sort === 'visits'}
                                    onClick={() => setSort('visits')}>
                                    Most Visits (High to Low)
                                </button>

                            </div>
                        </div>

                        {/* Role and status filters */}
                        <div className="mm-filter-row">

                            <select
                                aria-label="Filter by role"
                                value={roleFilter}
                                onChange={(event) => {
                                    setRoleFilter(event.target.value);
                                    setSelectedIds([]);
                                }}>
                                <option value="all">All Roles</option>
                                <option value="student">Student</option>
                                <option value="faculty">Faculty</option>
                                <option value="staff">Staff</option>
                            </select>

                            <select
                                aria-label="Filter by status"
                                value={statusFilter}
                                onChange={(event) => {
                                    setStatusFilter(event.target.value);
                                    setSelectedIds([]);
                                }}>
                                <option value="all">All Statuses</option>
                                <option value="active">Active</option>
                                <option value="pending">Pending</option>
                                <option value="rejected">Rejected</option>
                                <option value="deactivated">Deactivated</option>
                            </select>

                        </div>
                    </div>

                    {/* Record summary */}
                    <div className="mm-record-summary">

                        <span>
                            {filteredMembers.length} records found
                        </span>

                        {selectedIds.length > 0 && (
                            <div className="mm-selection">
                                <span>{selectedIds.length} selected</span>

                                <button type="button"
                                    onClick={() => setSelectedIds([])}>
                                    Clear selection
                                </button>
                            </div>
                        )}

                    </div>

                    {/* Feedback */}
                    {message && (
                        <p className="account-message success" role="status">
                            {message}
                        </p>
                    )}

                    {activity === null && (
                        <p className="account-message error" role="alert">
                            Unable to load member visit records.
                        </p>
                    )}

                    {/* Member records */}
                    {filteredMembers.length === 0 ? (

                        <div className="accounts-empty mm-empty">
                            <Users size={38} strokeWidth={1.5} />
                            <h3>No members found</h3>
                            <p>Try a different search or filter.</p>
                        </div>

                    ) : (

                        <div className="accounts-table-wrapper">

                            <table className="accounts-table mm-table mm-compact-table">

                                <thead>
                                    <tr>

                                        <th scope="col" className="mm-checkbox-cell">
                                            <input type="checkbox"
                                                aria-label="Select all visible members"
                                                checked={allSelected}
                                                ref={(element) => {
                                                    if (element) {
                                                        element.indeterminate =
                                                            selectedCount > 0 && !allSelected;
                                                    }
                                                }}
                                                onChange={toggleAllMembers}
                                            />
                                        </th>

                                        <th scope="col">No.</th>
                                        <th scope="col">Member Name</th>
                                        <th scope="col">ID Number</th>
                                        <th scope="col">Account</th>
                                        <th scope="col">Visits</th>
                                        <th scope="col">Last Visit</th>
                                        <th scope="col">Action</th>

                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredMembers.map((member, index) => {

                                        const memberActivity =
                                            activity?.[String(member.userId)];

                                        const selected =
                                            selectedIds.includes(member.userId);

                                        return (
                                            <tr key={member.userId}
                                                className={selected ? 'mm-selected-row' : ''}>

                                                <td className="mm-checkbox-cell">
                                                    <input type="checkbox"
                                                        aria-label={`Select ${member.fullName}`}
                                                        checked={selected}
                                                        onChange={() =>
                                                            toggleMember(member.userId)
                                                        }
                                                    />
                                                </td>

                                                <td className="mm-number">
                                                    {index + 1}
                                                </td>

                                                {/* Name and email */}
                                                <td>
                                                    <div className="mm-member-name">

                                                        <span className="mm-avatar"
                                                            aria-hidden="true"
                                                            style={{
                                                                background: avatarColors[
                                                                    member.userId % avatarColors.length
                                                                ]
                                                            }}>
                                                            {member.fullName.trim().charAt(0).toUpperCase()}
                                                        </span>

                                                        <div className="mm-member-details">
                                                            <strong>{member.fullName}</strong>
                                                            <small>{member.email}</small>
                                                        </div>

                                                    </div>
                                                </td>

                                                <td className="mm-id-number">
                                                    {member.idNumber}
                                                </td>

                                                {/* Role and status */}
                                                <td>
                                                    <div className="mm-account-info">

                                                        <span className="mm-role">
                                                            {member.role}
                                                        </span>

                                                        <span className={`member-status status-${member.status}`}>
                                                            {member.status}
                                                        </span>

                                                    </div>
                                                </td>

                                                <td className="mm-visit-count">
                                                    {activity === null
                                                        ? '—'
                                                        : memberActivity?.visits ?? 0}
                                                </td>

                                                <td className="mm-last-visit">
                                                    {formatVisitDate(memberActivity?.lastVisit)}
                                                </td>

                                                {/* Action buttons */}
                                                <td>
                                                    <div className="mm-actions">

                                                        <button type="button"
                                                            className="mm-icon-button mm-edit-button"
                                                            title="Edit member"
                                                            aria-label={`Edit ${member.fullName}`}
                                                            onClick={() => openEditor(member)}>
                                                            <Pencil size={16} strokeWidth={1.8} />
                                                        </button>

                                                        {member.status === 'active' && (
                                                            <button type="button"
                                                                className="mm-icon-button mm-deactivate-button"
                                                                title="Deactivate member"
                                                                aria-label={`Deactivate ${member.fullName}`}
                                                                onClick={() => {
                                                                    setMessage('');
                                                                    setStatusTarget(member);
                                                                }}>
                                                                <UserX size={17} strokeWidth={1.8} />
                                                            </button>
                                                        )}

                                                        {member.status === 'deactivated' && (
                                                            <button type="button"
                                                                className="mm-icon-button mm-activate-button"
                                                                title="Activate member"
                                                                aria-label={`Activate ${member.fullName}`}
                                                                onClick={() => {
                                                                    setMessage('');
                                                                    setStatusTarget(member);
                                                                }}>
                                                                <UserCheck size={17} strokeWidth={1.8} />
                                                            </button>
                                                        )}

                                                    </div>
                                                </td>

                                            </tr>
                                        );
                                    })}
                                </tbody>

                            </table>
                        </div>
                    )}

                    <p className="mm-activity-note">
                        Visits represent successful online library logins
                        recorded by this browser.
                    </p>

                </section>
            )}

            {/* Account confirmation modal */}
            {statusTarget && (

                <MemberConfirmationDialog
                    title={
                        isDeactivating
                            ? 'Deactivate Account?'
                            : 'Activate Account?'
                    }
                    message={`Are you sure you want to ${
                        isDeactivating ? 'deactivate' : 'activate'
                    } ${statusTarget.fullName}'s account?`}
                    confirmLabel={
                        isDeactivating ? 'Deactivate' : 'Activate'
                    }
                    danger={isDeactivating}
                    onConfirm={handleStatus}
                    onClose={() => setStatusTarget(null)}
                />

            )}

            {/* Edit member modal */}
            {editing && (

                <dialog
                    ref={editorRef}
                    className="mm-edit-dialog"
                    aria-labelledby="mm-edit-title"
                    onCancel={(event) => {
                        event.preventDefault();
                        closeEditor();
                    }}>

                    <div className="mm-dialog-header">

                        <div>
                            <h3 id="mm-edit-title">
                                Edit Member Account
                            </h3>

                            <p>
                                {editing.idNumber} — {editing.fullName}
                            </p>
                        </div>

                        <button type="button"
                            className="mm-icon-button mm-edit-button"
                            aria-label="Close member editor"
                            onClick={closeEditor}>
                            <X size={19} />
                        </button>

                    </div>

                    <form
                        className="member-edit-form mm-dialog-form"
                        onSubmit={handleSave}
                        key={editing.userId}>

                        <label htmlFor="editMemberId">
                            ID Number
                        </label>

                        <input
                            id="editMemberId"
                            name="idNumber"
                            defaultValue={editing.idNumber}
                            required
                        />

                        <label htmlFor="editMemberName">
                            Full Name
                        </label>

                        <input
                            id="editMemberName"
                            name="fullName"
                            defaultValue={editing.fullName}
                            required
                        />

                        <label htmlFor="editMemberEmail">
                            Institutional Email
                        </label>

                        <input
                            id="editMemberEmail"
                            type="email"
                            name="email"
                            defaultValue={editing.email}
                            required
                        />

                        <label htmlFor="editMemberRole">
                            Role
                        </label>

                        <input
                            id="editMemberRole"
                            value={editing.role}
                            readOnly
                        />

                        <label htmlFor="editMemberStatus">
                            Account Status
                        </label>

                        <input
                            id="editMemberStatus"
                            value={editing.status}
                            readOnly
                        />

                        {editError && (
                            <p className="account-message error" role="alert">
                                {editError}
                            </p>
                        )}

                        <div className="mm-dialog-actions">

                            <button type="button"
                                className="mm-cancel-button"
                                onClick={closeEditor}>
                                Cancel
                            </button>

                            <button type="submit"
                                className="edit-button">
                                <Save size={16} />
                                Save Changes
                            </button>

                        </div>

                    </form>
                </dialog>

            )}

        </section>
    );
}