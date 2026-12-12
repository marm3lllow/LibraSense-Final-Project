import { useEffect } from 'react';

const SESSION_TIMEOUT = 30 * 60 * 1000;

export function useSessionTimeout(
    isLoggedIn: boolean,
    onExpire: () => void
) {
    useEffect(() => {
        if (!isLoggedIn) return;

        let lastActivity = Date.now();
        let timer: ReturnType<typeof setTimeout>;

        function checkSession() {
            clearTimeout(timer);

            const elapsed = Date.now() - lastActivity;
            const remaining = SESSION_TIMEOUT - elapsed;

            if (remaining <= 0) {
                onExpire();
                return;
            }

            timer = setTimeout(checkSession, remaining);
        }

        function resetTimer() {
            if (Date.now() - lastActivity >= SESSION_TIMEOUT) {
                onExpire();
                return;
            }

            lastActivity = Date.now();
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

            document.removeEventListener(
                'visibilitychange',
                checkSession
            );
        };
    }, [isLoggedIn, onExpire]);
}