
import { getActiveUser } from './auth.service';
import type { User } from '../types/user';

const SESSION_KEY = 'librasense-session';

export const SESSION_TIMEOUT = 30 * 60 * 1000;

interface SessionData {
    userId: number;
    lastActivity: number;
}

// Retrieve saved session information

function readSession(): SessionData | null {
    try {
        const saved = sessionStorage.getItem(SESSION_KEY);

        if (!saved) {
            return null;
        }

        const session = JSON.parse(saved) as SessionData;

        if (
            !session ||
            !Number.isInteger(session.userId) ||
            !Number.isFinite(session.lastActivity)
        ) {
            return null;
        }

        return session;
    } catch {
        return null;
    }
}

// Establish a new session

export function createSession(user: User): void {
    const session: SessionData = {
        userId: user.userId,
        lastActivity: Date.now()
    };

    sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(session)
    );
}

// Retrieve the last recorded activity

export function getLastActivity(): number | null {
    return readSession()?.lastActivity ?? null;
}

// Update activity without creating a new session

export function updateSessionActivity(): void {
    const session = readSession();

    if (!session) return;

    session.lastActivity = Date.now();

    sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(session)
    );
}

// Restore an authenticated user

export function restoreSession(): User | null {
    const session = readSession();

    if (!session) {
        return null;
    }

    const elapsed = Date.now() - session.lastActivity;

    if (elapsed < 0 || elapsed >= SESSION_TIMEOUT) {
        return null;
    }

    return getActiveUser(session.userId);
}

// Remove the session

export function clearSession(): void {
    sessionStorage.removeItem(SESSION_KEY);
}
