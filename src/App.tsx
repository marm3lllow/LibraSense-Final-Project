
import { useState, useCallback } from 'react';

import LoginPage from './pages/auth/LoginPage';

import DashboardLayout from './components/layout/DashboardLayout';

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

    
        return (
        <DashboardLayout
            key={user.userId}
            user={user}
            onLogout={handleLogout}
        />
    );
}

export default App;
