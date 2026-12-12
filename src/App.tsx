import { useState } from 'react';

import LoginPage from './pages/auth/LoginPage';

import AccountApprovalPage from
    './pages/librarian/AccountApprovalPage';

import type { User } from './types/user';

function App() {
    const [user, setUser] = useState<User | null>(null);

    if (!user) {
        return <LoginPage onLogin={setUser} />;
    }

    const dashboardNames = {
        1: 'Library User Dashboard',
        2: 'Librarian Dashboard',
        3: 'Head Librarian Dashboard'
    };

    return (
        <main style={{ padding: '2rem' }}>
            <h1>{dashboardNames[user.accessLevel]}</h1>

            <h2>Welcome, {user.fullName}!</h2>

            <p>ID Number: {user.idNumber}</p>

            <p>Role: {user.role.replace(/_/g, ' ')}</p>

            <p>Access Level: {user.accessLevel}</p>

            <p>Account Status: {user.status}</p>

            {user.role === 'librarian' &&
                user.accessLevel === 2 && (
                    <AccountApprovalPage user={user} />
                )}

            <button
                className="login-button"
                style={{ maxWidth: '12rem' }}
                onClick={() => setUser(null)}
            >
                Log Out
            </button>
        </main>
    );
}

export default App;