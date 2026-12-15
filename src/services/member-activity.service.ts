const STORAGE_KEY = 'librasense:member-activity';

export interface MemberActivity {
    visits: number;
    lastVisit: string;
    dailyVisits?: Record<string, number>;
}

export type MemberActivityRecords = Record<string, MemberActivity>;

// Philippine calendar date
export function getLibraryDateKey(date: Date): string {
    return new Date(
        date.getTime() + 8 * 60 * 60 * 1000
    ).toISOString().slice(0, 10);
}

// Validate saved activity
function isValidActivity(value: unknown): value is MemberActivity {
    if (typeof value !== 'object' || value === null) return false;

    const activity = value as Partial<MemberActivity>;

    const validDailyVisits =
        activity.dailyVisits === undefined ||
        (
            typeof activity.dailyVisits === 'object' &&
            activity.dailyVisits !== null &&
            !Array.isArray(activity.dailyVisits) &&
            Object.entries(activity.dailyVisits).every(([key, count]) =>
                /^\d{4}-\d{2}-\d{2}$/.test(key) &&
                Number.isSafeInteger(count) &&
                count >= 0
            )
        );

    return (
        typeof activity.visits === 'number' &&
        Number.isSafeInteger(activity.visits) &&
        activity.visits >= 0 &&
        typeof activity.lastVisit === 'string' &&
        Number.isFinite(Date.parse(activity.lastVisit)) &&
        validDailyVisits
    );
}

// Retrieve recorded member activity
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

// Record successful online library login
export function recordMemberVisit(userId: number): boolean {
    try {
        if (!Number.isSafeInteger(userId) || userId <= 0) return false;

        const records = getMemberActivity();

        if (records === null) return false;

        const key = String(userId);
        const previous = records[key];

        const now = new Date();
        const dateKey = getLibraryDateKey(now);

        const dailyVisits = {
            ...(previous?.dailyVisits ?? {})
        };

        dailyVisits[dateKey] = (dailyVisits[dateKey] ?? 0) + 1;

        records[key] = {
            visits: (previous?.visits ?? 0) + 1,
            lastVisit: now.toISOString(),
            dailyVisits
        };

        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));

        return true;

    } catch {
        return false;
    }
}