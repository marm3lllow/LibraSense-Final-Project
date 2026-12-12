import { useState } from 'react';

import {
    getPendingAccounts,
    reviewAccount
} from '../../services/auth.service';

import type { User } from '../../types/user';

import '../../styles/accounts.css';

interface AccountApprovalPageProps {
    user: User;
}

export default function AccountApprovalPage({
    user
}: AccountApprovalPageProps) {
    const [accounts, setAccounts] = useState(
        () => getPendingAccounts(user.userId)
    );

    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);

    function handleDecision(
        accountId: number,
        decision: 'active' | 'rejected'
    ) {
        const action =
            decision === 'active' ? 'approve' : 'reject';

        const confirmed = window.confirm(
            `Are you sure you want to ${action} this account?`
        );

        if (!confirmed) return;

        const error = reviewAccount(
            user.userId,
            accountId,
            decision
        );

        if (error) {
            setIsError(true);
            setMessage(error);
            return;
        }

        setIsError(false);

        setMessage(
            decision === 'active'
                ? 'Account approved successfully.'
                : 'Account rejected successfully.'
        );

        setAccounts(
            getPendingAccounts(user.userId)
        );
    }

    return (
        <section className="accounts-section">
            <div className="accounts-header">
                <div>
                    <h2>Pending Registrations</h2>

                    <p>
                        Review newly registered library accounts.
                    </p>
                </div>

                <span className="pending-count">
                    {accounts.length} Pending
                </span>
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

            {accounts.length === 0 ? (
                <div className="accounts-empty">
                    <h3>No pending registrations</h3>

                    <p>
                        New account requests will appear here.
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
                            {accounts.map((account) => (
                                <tr key={account.userId}>
                                    <td>{account.idNumber}</td>

                                    <td>{account.fullName}</td>

                                    <td>{account.email}</td>

                                    <td className="account-role">
                                        {account.role}
                                    </td>

                                    <td>
                                        <span className="status-pending">
                                            Pending
                                        </span>
                                    </td>

                                    <td>
                                        <div className="account-actions">
                                            <button
                                                className="approve-button"
                                                onClick={() =>
                                                    handleDecision(
                                                        account.userId,
                                                        'active'
                                                    )
                                                }
                                            >
                                                Approve
                                            </button>

                                            <button
                                                className="reject-button"
                                                onClick={() =>
                                                    handleDecision(
                                                        account.userId,
                                                        'rejected'
                                                    )
                                                }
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
        </section>
    );
}