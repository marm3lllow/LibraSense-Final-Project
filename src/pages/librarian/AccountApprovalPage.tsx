import { useState } from 'react';
import { UserCheck, UserX, Users } from 'lucide-react';

import {
    getPendingAccounts, reviewAccount
} from '../../services/auth.service';

import type { User } from '../../types/user';
import MemberConfirmationDialog from './MemberConfirmationDialog';

import '../../styles/accounts.css';

interface AccountApprovalPageProps {
    user: User;
    searchQuery?: string;
}

interface ReviewTarget {
    member: User;
    decision: 'active' | 'rejected';
}

export default function AccountApprovalPage({
    user, searchQuery = ''
}: AccountApprovalPageProps) {

    const [pendingAccounts, setPendingAccounts] = useState(
        () => getPendingAccounts(user.userId)
    );

    const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
    const [message, setMessage] = useState('');

    // Search pending registrations
    const query = searchQuery.trim().toLowerCase();

    const filteredAccounts = pendingAccounts.filter((member) =>
        [member.fullName, member.idNumber, member.email].some((value) =>
            value.toLowerCase().includes(query)
        )
    );

    function refreshAccounts() {
        setPendingAccounts(getPendingAccounts(user.userId));
    }

    // Open confirmation modal
    function openConfirmation(
        member: User,
        decision: 'active' | 'rejected'
    ) {
        setMessage('');
        setReviewTarget({ member, decision });
    }

    // Approve or reject registration
    function handleReview(): string | null {
        if (!reviewTarget) return 'No account selected.';

        const { member, decision } = reviewTarget;

        const error = reviewAccount(
            user.userId, member.userId, decision
        );

        if (error) return error;

        setMessage(decision === 'active'
            ? `${member.fullName}'s account was approved successfully.`
            : `${member.fullName}'s registration was rejected.`
        );

        refreshAccounts();

        return null;
    }

    const isRejecting = reviewTarget?.decision === 'rejected';

    return (
        <section className="accounts-section mm-panel">

            <div className="accounts-header">
                <div>
                    <h2>Pending Registrations</h2>
                    <p>Review newly registered library accounts.</p>
                </div>

                <span className="pending-count">
                    {pendingAccounts.length} Pending
                </span>
            </div>

            {message && (
                <p className="account-message success" role="status">
                    {message}
                </p>
            )}

            {/* Pending registration records */}
            {filteredAccounts.length === 0 ? (
                <div className="accounts-empty mm-empty">
                    <Users size={38} strokeWidth={1.5} />

                    <h3>{pendingAccounts.length
                        ? 'No matching registrations'
                        : 'No pending registrations'}
                    </h3>

                    <p>{pendingAccounts.length
                        ? 'Try a different search.'
                        : 'New registration requests will appear here.'}
                    </p>
                </div>
            ) : (
                <div className="accounts-table-wrapper">
                    <table className="accounts-table mm-table mm-pending-table">
                        <thead>
                            <tr>
                                <th scope="col">No.</th>
                                <th scope="col">Member Name</th>
                                <th scope="col">ID Number</th>
                                <th scope="col">Account</th>
                                <th scope="col">Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredAccounts.map((member, index) => (
                                <tr key={member.userId}>

                                    <td className="mm-number">
                                        {index + 1}
                                    </td>

                                    <td>
                                        <div className="mm-member-name">
                                            <span className="mm-avatar"
                                                aria-hidden="true">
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

                                    <td>
                                        <div className="mm-account-info">
                                            <span className="mm-role">
                                                {member.role}
                                            </span>

                                            <span className="member-status status-pending">
                                                Pending
                                            </span>
                                        </div>
                                    </td>

                                    <td>
                                        <div className="mm-actions">

                                            <button type="button"
                                                className="mm-icon-button mm-activate-button"
                                                title="Approve registration"
                                                aria-label={`Approve ${member.fullName}`}
                                                onClick={() =>
                                                    openConfirmation(member, 'active')
                                                }>
                                                <UserCheck size={17} strokeWidth={1.8} />
                                            </button>

                                            <button type="button"
                                                className="mm-icon-button mm-deactivate-button"
                                                title="Reject registration"
                                                aria-label={`Reject ${member.fullName}`}
                                                onClick={() =>
                                                    openConfirmation(member, 'rejected')
                                                }>
                                                <UserX size={17} strokeWidth={1.8} />
                                            </button>

                                        </div>
                                    </td>

                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Approve or reject confirmation */}
            {reviewTarget && (
                <MemberConfirmationDialog
                    title={isRejecting ? 'Reject Registration?' : 'Approve Account?'}
                    message={`Are you sure you want to ${
                        isRejecting ? 'reject' : 'approve'
                    } ${reviewTarget.member.fullName}'s registration?`}
                    confirmLabel={isRejecting ? 'Reject' : 'Approve'}
                    danger={isRejecting}
                    onConfirm={handleReview}
                    onClose={() => setReviewTarget(null)}
                />
            )}

        </section>
    );
}