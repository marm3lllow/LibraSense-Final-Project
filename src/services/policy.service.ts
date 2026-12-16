import type { User } from '../types/user';
import { getActiveUser } from './auth.service';

/* ========================================
   LIBRARY POLICY SETTINGS
======================================== */

export interface LibraryPolicy {
    dailyFine: number;
    weekdayOpen: string;
    weekdayClose: string;
    saturdayOpen: string;
    saturdayClose: string;
}

interface PolicyVersion {
    effectiveAt: string;
    settings: LibraryPolicy;
}

const STORAGE_KEY = 'librasense:library-policy:v1';

const DEFAULT_POLICY: LibraryPolicy = {
    dailyFine: 25,
    weekdayOpen: '08:00',
    weekdayClose: '18:00',
    saturdayOpen: '08:00',
    saturdayClose: '12:00'
};

function isTime(value: unknown): value is string {
    return typeof value === 'string' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isPolicy(value: unknown): value is LibraryPolicy {
    if (!value || typeof value !== 'object') return false;

    const policy = value as Partial<LibraryPolicy>;

    return (
        typeof policy.dailyFine === 'number' &&
        Number.isFinite(policy.dailyFine) &&
        policy.dailyFine >= 0 &&
        policy.dailyFine <= 10000 &&
        Math.abs(policy.dailyFine * 100 - Math.round(policy.dailyFine * 100)) < 0.000001 &&
        isTime(policy.weekdayOpen) &&
        isTime(policy.weekdayClose) &&
        policy.weekdayOpen < policy.weekdayClose &&
        isTime(policy.saturdayOpen) &&
        isTime(policy.saturdayClose) &&
        policy.saturdayOpen < policy.saturdayClose
    );
}

function isVersion(value: unknown): value is PolicyVersion {
    if (!value || typeof value !== 'object') return false;

    const version = value as Partial<PolicyVersion>;

    return typeof version.effectiveAt === 'string' &&
        Number.isFinite(Date.parse(version.effectiveAt)) &&
        isPolicy(version.settings);
}

function readVersions(): PolicyVersion[] {
    const stored: unknown = JSON.parse(
        localStorage.getItem(STORAGE_KEY) ?? '[]'
    );

    if (!Array.isArray(stored) || !stored.every(isVersion)) {
        throw new Error('Unable to read saved library policies.');
    }

    return stored.sort(
        (first, second) =>
            Date.parse(first.effectiveAt) - Date.parse(second.effectiveAt)
    );
}

/* ========================================
   EFFECTIVE POLICY
======================================== */

export function getLibraryPolicy(
    at: Date = new Date()
): LibraryPolicy {
    const timestamp = at.getTime();

    if (!Number.isFinite(timestamp)) {
        throw new Error('Invalid policy effective date.');
    }

    const applicable = readVersions().filter(
        (version) => Date.parse(version.effectiveAt) <= timestamp
    );

    return {
        ...(applicable[applicable.length - 1]?.settings ?? DEFAULT_POLICY)
    };
}

// Preserve the rate applicable when a loan was issued.
export function getDailyFineForLoan(borrowedAt: string): number {
    return getLibraryPolicy(new Date(borrowedAt)).dailyFine;
}

/* ========================================
   SAVE POLICY (HEAD LIBRARIAN ONLY)
======================================== */

export function saveLibraryPolicy(
    user: User,
    settings: LibraryPolicy
): string[] {
    const actor = getActiveUser(user.userId);

    if (
        !actor ||
        actor.role !== 'head_librarian' ||
        actor.accessLevel !== 3 ||
        actor.status !== 'active' ||
        user.role !== 'head_librarian' ||
        user.accessLevel !== 3 ||
        user.status !== 'active'
    ) {
        throw new Error('Unauthorized policy change.');
    }

    if (!isPolicy(settings)) {
        throw new Error(
            'Enter a valid daily fine (0–10000 PHP, up to two decimals) and opening times earlier than closing times.'
        );
    }

    const current = getLibraryPolicy();
    const changes: string[] = [];

    if (current.dailyFine !== settings.dailyFine) {
        changes.push(`Daily fine: PHP ${current.dailyFine.toFixed(2)} to PHP ${settings.dailyFine.toFixed(2)}`);
    }

    if (
        current.weekdayOpen !== settings.weekdayOpen ||
        current.weekdayClose !== settings.weekdayClose
    ) {
        changes.push(`Monday–Friday: ${current.weekdayOpen}–${current.weekdayClose} to ${settings.weekdayOpen}–${settings.weekdayClose}`);
    }

    if (
        current.saturdayOpen !== settings.saturdayOpen ||
        current.saturdayClose !== settings.saturdayClose
    ) {
        changes.push(`Saturday: ${current.saturdayOpen}–${current.saturdayClose} to ${settings.saturdayOpen}–${settings.saturdayClose}`);
    }

    if (!changes.length) return changes;

    const versions = readVersions();

    versions.push({
        effectiveAt: new Date().toISOString(),
        settings: { ...settings }
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(versions));

    return changes;
}