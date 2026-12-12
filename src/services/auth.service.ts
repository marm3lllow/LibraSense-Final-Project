import { sampleUsers } from '../data/users';
import type { User, DemoUser } from '../types/user';

const STORAGE_KEY = 'librasense-demo-users';

type StoredUser = DemoUser & {
    privacyAcceptedAt?: string;
};

interface RegistrationData {
    idNumber: string;
    fullName: string;
    email: string;
    password: string;
    role: 'student' | 'faculty' | 'staff';
    acceptedPrivacy: boolean;
}

function getAccounts(): StoredUser[] {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
        return JSON.parse(saved) as StoredUser[];
    }

    return [...sampleUsers];
}

function saveAccounts(accounts: StoredUser[]) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(accounts)
    );
}

export function login(
    idNumber: string,
    password: string
): User | null {
    const account = getAccounts().find(
        (user) =>
            user.idNumber.toLowerCase() ===
                idNumber.trim().toLowerCase() &&
            user.password === password
    );

    if (!account || account.status !== 'active') {
        return null;
    }

    return {
        userId: account.userId,
        idNumber: account.idNumber,
        fullName: account.fullName,
        email: account.email,
        role: account.role,
        accessLevel: account.accessLevel,
        status: account.status
    };
}

export function register(
    data: RegistrationData
): string | null {
    const idNumber = data.idNumber.trim();
    const fullName = data.fullName.trim();
    const email = data.email.trim().toLowerCase();

    if (!idNumber || !fullName || !email || !data.password) {
        return 'Please complete all required fields.';
    }

    if (!['student', 'faculty', 'staff'].includes(data.role)) {
        return 'Invalid registration role.';
    }

    if (
        data.role === 'student' &&
        !/^\d{7}$/.test(idNumber)
    ) {
        return 'Student ID must contain exactly 7 digits.';
    }

    if (!/^[^\s@]+@mycampus\.com$/i.test(email)) {
    return 'Email must end with @myCampus.com.';
    }

    if (data.password.length < 8) {
        return 'Password must contain at least 8 characters.';
    }

    if (!data.acceptedPrivacy) {
        return 'Please accept the privacy notice.';
    }

    const accounts = getAccounts();

    const duplicateId = accounts.some(
        (user) =>
            user.idNumber.toLowerCase() ===
            idNumber.toLowerCase()
    );

    if (duplicateId) {
        return 'This ID number is already registered.';
    }

    const duplicateEmail = accounts.some(
        (user) => user.email.toLowerCase() === email
    );

    if (duplicateEmail) {
        return 'This email address is already registered.';
    }

    const newUser: StoredUser = {
        userId: Math.max(
            0,
            ...accounts.map((user) => user.userId)
        ) + 1,
        idNumber,
        fullName,
        email,
        password: data.password,
        role: data.role,
        accessLevel: 1,
        status: 'pending',
        privacyAcceptedAt: new Date().toISOString()
    };

    try {
        saveAccounts([...accounts, newUser]);
    } catch {
        return 'Unable to save the account in this browser.';
    }

    return null;
}

// Check librarian permissions
function isAuthorizedLibrarian(actorId: number): boolean {
    return getAccounts().some(
        (user) =>
            user.userId === actorId &&
            user.role === 'librarian' &&
            user.accessLevel === 2 &&
            user.status === 'active'
    );
}

// Retrieve pending Level 1 accounts
export function getPendingAccounts(actorId: number): User[] {
    if (!isAuthorizedLibrarian(actorId)) {
        return [];
    }

    return getAccounts()
        .filter(
            (user) =>
                user.accessLevel === 1 &&
                user.status === 'pending'
        )
        .map((user) => ({
            userId: user.userId,
            idNumber: user.idNumber,
            fullName: user.fullName,
            email: user.email,
            role: user.role,
            accessLevel: user.accessLevel,
            status: user.status
        }));
}

// Approve or reject a pending account
export function reviewAccount(
    actorId: number,
    userId: number,
    decision: 'active' | 'rejected'
): string | null {
    if (!isAuthorizedLibrarian(actorId)) {
        return 'Unauthorized action.';
    }

    if (decision !== 'active' && decision !== 'rejected') {
        return 'Invalid account decision.';
    }

    const accounts = getAccounts();

    const account = accounts.find(
        (user) => user.userId === userId
    );

    if (!account) {
        return 'Account not found.';
    }

    if (
        account.accessLevel !== 1 ||
        account.status !== 'pending'
    ) {
        return 'This account cannot be reviewed.';
    }

    account.status = decision;

    try {
        saveAccounts(accounts);
    } catch {
        return 'Unable to save the account decision.';
    }

    return null;
}