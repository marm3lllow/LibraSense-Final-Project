
import { useState, useCallback } from 'react';

import LoginPage from './pages/auth/LoginPage';

import MemberManagementPage from
    './pages/librarian/MemberManagementPage';

import PersonnelManagementPage from
    './pages/head-librarian/PersonnelManagementPage';

import { useSessionTimeout } from './hooks/useSessionTimeout';

import {
    createSession,
    restoreSession,
    clearSession
} from './services/session.service';

import type { User } from './types/user';

function App() {
    const [user, setUser] = useState<User | null>(
        () => restoreSession()
    );

    const [sessionMessage, setSessionMessage] =
        useState('');

    const handleSessionExpiration = useCallback(() => {
        clearSession();
        setUser(null);

        setSessionMessage(
            'Your session has expired or is no longer valid. Please log in again.'
        );
    }, []);

    useSessionTimeout(
        user !== null,
        handleSessionExpiration
    );

    function handleLogin(loggedInUser: User) {
        try {
            createSession(loggedInUser);

            setSessionMessage('');
            setUser(loggedInUser);
        } catch {
            setSessionMessage(
                'Unable to establish a session. Please check your browser settings.'
            );
        }
    }

    function handleLogout() {
        clearSession();
        setSessionMessage('');
        setUser(null);
    }

    if (!user) {
        return (
            <LoginPage
                onLogin={handleLogin}
                initialMessage={sessionMessage}
            />
        );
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
                    <MemberManagementPage user={user} />
                )}

            {user.role === 'head_librarian' &&
                user.accessLevel === 3 && (
                    <PersonnelManagementPage user={user} />
                )}

            <button
                className="login-button"
                style={{ maxWidth: '12rem' }}
                onClick={handleLogout}
            >
                Log Out
            </button>
        </main>
    );
}

export default App;
