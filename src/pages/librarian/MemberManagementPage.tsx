import { useState } from 'react';
import type { FormEvent } from 'react';

import {
    getLevelOneAccounts,
    updateLevelOneAccount,
    setLevelOneAccountStatus
} from '../../services/auth.service';

import AccountApprovalPage from './AccountApprovalPage';

import type { User } from '../../types/user';

import '../../styles/accounts.css';

interface MemberManagementPageProps {
    user: User;
}

export default function MemberManagementPage({
    user
}: MemberManagementPageProps) {
    const [members, setMembers] = useState(
        () => getLevelOneAccounts(user.userId)
    );

    const [tab, setTab] =
        useState<'members' | 'pending'>('members');

    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    const [editing, setEditing] =
        useState<User | null>(null);

    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);

    function refreshMembers() {
        setMembers(getLevelOneAccounts(user.userId));
    }

    function changeTab(nextTab: 'members' | 'pending') {
        setTab(nextTab);
        setEditing(null);
        setMessage('');
        refreshMembers();
    }

    const filteredMembers = members.filter((member) => {
        const query = search.trim().toLowerCase();

        const matchesSearch =
            member.fullName.toLowerCase().includes(query) ||
            member.idNumber.toLowerCase().includes(query) ||
            member.email.toLowerCase().includes(query);

        const matchesRole =
            roleFilter === 'all' ||
            member.role === roleFilter;

        const matchesStatus =
            statusFilter === 'all' ||
            member.status === statusFilter;

        return matchesSearch &&
            matchesRole &&
            matchesStatus;
    });

    function handleSave(
        event: FormEvent<HTMLFormElement>
    ) {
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
            setIsError(true);
            setMessage(error);
            return;
        }

        setIsError(false);
        setMessage('Account updated successfully.');
        setEditing(null);
        refreshMembers();
    }

    function handleStatus(member: User) {
        const nextStatus =
            member.status === 'active'
                ? 'deactivated'
                : 'active';

        const action =
            nextStatus === 'active'
                ? 'activate'
                : 'deactivate';

        if (!window.confirm(
            `Are you sure you want to ${action} this account?`
        )) {
            return;
        }

        const error = setLevelOneAccountStatus(
            user.userId,
            member.userId,
            nextStatus
        );

        if (error) {
            setIsError(true);
            setMessage(error);
            return;
        }

        setIsError(false);

        setMessage(
            nextStatus === 'active'
                ? 'Account activated successfully.'
                : 'Account deactivated successfully.'
        );

        refreshMembers();
    }

    return (
        <section className="member-management">
            <div className="member-tabs">
                <button
                    className={
                        tab === 'members'
                            ? 'member-tab selected'
                            : 'member-tab'
                    }
                    aria-pressed={tab === 'members'}
                    onClick={() => changeTab('members')}
                >
                    All Members
                </button>

                <button
                    className={
                        tab === 'pending'
                            ? 'member-tab selected'
                            : 'member-tab'
                    }
                    aria-pressed={tab === 'pending'}
                    onClick={() => changeTab('pending')}
                >
                    Pending Registrations
                </button>
            </div>

            {tab === 'pending' ? (
                <AccountApprovalPage user={user} />
            ) : (
                <section className="accounts-section">
                    <div className="accounts-header">
                        <div>
                            <h2>Member Management</h2>

                            <p>
                                Manage student, faculty and
                                staff accounts.
                            </p>
                        </div>

                        <span className="member-count">
                            {members.length} Members
                        </span>
                    </div>

                    <div className="member-filters">
                        <input
                            type="search"
                            aria-label="Search members"
                            placeholder="Search name, ID or email"
                            value={search}
                            onChange={(e) =>
                                setSearch(e.target.value)
                            }
                        />

                        <select
                            aria-label="Filter by role"
                            value={roleFilter}
                            onChange={(e) =>
                                setRoleFilter(e.target.value)
                            }
                        >
                            <option value="all">All Roles</option>
                            <option value="student">Student</option>
                            <option value="faculty">Faculty</option>
                            <option value="staff">Staff</option>
                        </select>

                        <select
                            aria-label="Filter by status"
                            value={statusFilter}
                            onChange={(e) =>
                                setStatusFilter(e.target.value)
                            }
                        >
                            <option value="all">All Statuses</option>
                            <option value="active">Active</option>
                            <option value="pending">Pending</option>
                            <option value="rejected">Rejected</option>
                            <option value="deactivated">Deactivated</option>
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

                    {editing && (
                        <form
                            className="member-edit-form"
                            onSubmit={handleSave}
                            key={editing.userId}
                        >
                            <h3>Edit Member Account</h3>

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

                            <div className="account-actions">
                                <button
                                    type="submit"
                                    className="edit-button"
                                >
                                    Save Changes
                                </button>

                                <button
                                    type="button"
                                    className="cancel-button"
                                    onClick={() => {
                                        setEditing(null);
                                        setMessage('');
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}

                    {filteredMembers.length === 0 ? (
                        <div className="accounts-empty">
                            <h3>No members found</h3>

                            <p>
                                Try a different search or filter.
                            </p>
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
                                    {filteredMembers.map((member) => (
                                        <tr key={member.userId}>
                                            <td>{member.idNumber}</td>
                                            <td>{member.fullName}</td>
                                            <td>{member.email}</td>

                                            <td className="account-role">
                                                {member.role}
                                            </td>

                                            <td>
                                                <span
                                                    className={
                                                        `member-status status-${member.status}`
                                                    }
                                                >
                                                    {member.status}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="account-actions">
                                                    <button
                                                        className="edit-button"
                                                        onClick={() => {
                                                            setEditing(member);
                                                            setMessage('');
                                                        }}
                                                    >
                                                        Edit
                                                    </button>

                                                    {(member.status === 'active' ||
                                                        member.status === 'deactivated') && (
                                                        <button
                                                            className={
                                                                member.status === 'active'
                                                                    ? 'reject-button'
                                                                    : 'approve-button'
                                                            }
                                                            onClick={() =>
                                                                handleStatus(member)
                                                            }
                                                        >
                                                            {member.status === 'active'
                                                                ? 'Deactivate'
                                                                : 'Activate'}
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
        </section>
    );
}