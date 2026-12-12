import { useState, useCallback } from 'react';

import LoginPage from './pages/auth/LoginPage';

import DashboardLayout from './layouts/DashboardLayout';

import { useSessionTimeout } from './hooks/useSessionTimeout';

import type { User } from './types/user';

function App() {
    const [user, setUser] =
        useState<User | null>(null);

    const [sessionMessage, setSessionMessage] =
        useState('');

    const handleSessionExpiration = useCallback(() => {
        setUser(null);

        setSessionMessage(
            'Your session has expired due to inactivity. Please log in again.'
        );
    }, []);

    useSessionTimeout(
        user !== null,
        handleSessionExpiration
    );

    function handleLogin(loggedInUser: User) {
        setSessionMessage('');
        setUser(loggedInUser);
    }

    function handleLogout() {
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

    return (
        <DashboardLayout
            key={user.userId}
            user={user}
            onLogout={handleLogout}
        />
    );
}

export default App;