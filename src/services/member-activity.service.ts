const STORAGE_KEY = 'librasense:member-activity';

export interface MemberActivity {
    visits: number;
    lastVisit: string;
}

export type MemberActivityRecords = Record<string, MemberActivity>;

// Validate stored activity
function isValidActivity(value: unknown): value is MemberActivity {
    if (typeof value !== 'object' || value === null) return false;

    const activity = value as Partial<MemberActivity>;

    return (
        typeof activity.visits === 'number' &&
        Number.isSafeInteger(activity.visits) &&
        activity.visits >= 0 &&
        typeof activity.lastVisit === 'string' &&
        Number.isFinite(Date.parse(activity.lastVisit))
    );
}

// Retrieve member activity records
export function getMemberActivity(): MemberActivityRecords | null {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);

        if (!stored) return {};

        const records: unknown = JSON.parse(stored);

        if (
            typeof records !== 'object' ||
            records === null ||
            Array.isArray(records) ||
            !Object.values(records).every(isValidActivity)
        ) {
            return null;
        }

        return records as MemberActivityRecords;

    } catch {
        return null;
    }
}

// Record a successful online library visit
export function recordMemberVisit(userId: number): boolean {
    try {
        if (!Number.isSafeInteger(userId) || userId <= 0) return false;

        const records = getMemberActivity();

        if (records === null) return false;

        const key = String(userId);
        const previous = records[key];

        records[key] = {
            visits: (previous?.visits ?? 0) + 1,
            lastVisit: new Date().toISOString()
        };

        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));

        return true;

    } catch {
        return false;
    }
}