
import { useEffect } from 'react';

import {
    SESSION_TIMEOUT,
    getLastActivity,
    updateSessionActivity,
    restoreSession
} from '../services/session.service';

export function useSessionTimeout(
    isLoggedIn: boolean,
    onExpire: () => void
) {
    useEffect(() => {
        if (!isLoggedIn) return;

        let timer: ReturnType<typeof setTimeout>;

        function checkSession() {
            clearTimeout(timer);

            const lastActivity = getLastActivity();

            if (lastActivity === null) {
                onExpire();
                return;
            }

            const elapsed = Date.now() - lastActivity;
            const remaining = SESSION_TIMEOUT - elapsed;

            if (remaining <= 0 || !restoreSession()) {
                onExpire();
                return;
            }

            timer = setTimeout(checkSession, remaining);
        }

        function resetTimer() {
            if (!restoreSession()) {
                onExpire();
                return;
            }

            updateSessionActivity();
            checkSession();
        }

        const events = [
            'pointerdown',
            'keydown',
            'scroll',
            'touchstart'
        ] as const;

        events.forEach((event) => {
            window.addEventListener(event, resetTimer);
        });

        window.addEventListener('focus', checkSession);
        window.addEventListener('storage', checkSession);

        document.addEventListener(
            'visibilitychange',
            checkSession
        );

        checkSession();

        return () => {
            clearTimeout(timer);

            events.forEach((event) => {
                window.removeEventListener(event, resetTimer);
            });

            window.removeEventListener('focus', checkSession);
            window.removeEventListener('storage', checkSession);

            document.removeEventListener(
                'visibilitychange',
                checkSession
            );
        };
    }, [isLoggedIn, onExpire]);
}
