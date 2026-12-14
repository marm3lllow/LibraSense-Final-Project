import { sampleUsers } from '../data/users';
import { recordMemberVisit } from './member-activity.service';
import type { User, DemoUser } from '../types/user';

const STORAGE_KEY = 'librasense-demo-users';

type StoredUser = DemoUser & {
    privacyAcceptedAt?: string;
    personnelHistory?: PersonnelAuditEntry[];
};

interface RegistrationData {
    idNumber: string;
    fullName: string;
    email: string;
    password: string;
    role: 'student' | 'faculty' | 'staff';
    acceptedPrivacy: boolean;
}

// Account storage
function getAccounts(): StoredUser[] {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) as StoredUser[] : [...sampleUsers];
}

function saveAccounts(accounts: StoredUser[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

// Remove private account information
function toUser(account: StoredUser): User {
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

// Login
export function login(idNumber: string, password: string): User | null {
    const account = getAccounts().find((user) =>
        user.idNumber.toLowerCase() === idNumber.trim().toLowerCase() &&
        user.password === password
    );

    if (!account || account.status !== 'active') return null;

    // Record successful Level 1 online visits
    if (account.accessLevel === 1) {
        recordMemberVisit(account.userId);
    }

    return toUser(account);
}

// Registration
export function register(data: RegistrationData): string | null {
    const idNumber = data.idNumber.trim();
    const fullName = data.fullName.trim();
    const email = data.email.trim().toLowerCase();

    if (!idNumber || !fullName || !email || !data.password) {
        return 'Please complete all required fields.';
    }

    if (!['student', 'faculty', 'staff'].includes(data.role)) {
        return 'Invalid registration role.';
    }

    if (data.role === 'student' && !/^\d{7}$/.test(idNumber)) {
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

    if (accounts.some((user) =>
        user.idNumber.toLowerCase() === idNumber.toLowerCase()
    )) {
        return 'This ID number is already registered.';
    }

    if (accounts.some((user) => user.email.toLowerCase() === email)) {
        return 'This email address is already registered.';
    }

    const newUser: StoredUser = {
        userId: Math.max(0, ...accounts.map((user) => user.userId)) + 1,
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

// Librarian-only authorization for specialized actions
export function isAuthorizedLibrarian(actorId: number): boolean {
    return getAccounts().some((user) =>
        user.userId === actorId &&
        user.role === 'librarian' &&
        user.accessLevel === 2 &&
        user.status === 'active'
    );
}

// Shared Level 2 authorization: Librarian and Library Staff
export function isAuthorizedLibraryOperator(actorId: number): boolean {
    return getAccounts().some((user) =>
        user.userId === actorId &&
        (user.role === 'librarian' || user.role === 'library_staff') &&
        user.accessLevel === 2 &&
        user.status === 'active'
    );
}

// Retrieve pending Level 1 accounts
export function getPendingAccounts(actorId: number): User[] {
    if (!isAuthorizedLibraryOperator(actorId)) return [];

    return getAccounts()
        .filter((user) => user.accessLevel === 1 && user.status === 'pending')
        .map(toUser);
}

// Approve or reject pending accounts
export function reviewAccount(
    actorId: number,
    userId: number,
    decision: 'active' | 'rejected'
): string | null {
    if (!isAuthorizedLibraryOperator(actorId)) return 'Unauthorized action.';

    if (decision !== 'active' && decision !== 'rejected') {
        return 'Invalid account decision.';
    }

    const accounts = getAccounts();
    const account = accounts.find((user) => user.userId === userId);

    if (!account) return 'Account not found.';

    if (account.accessLevel !== 1 || account.status !== 'pending') {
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

// Password reset
interface PasswordResetRequest {
    userId: number;
    expiresAt: number;
    used: boolean;
}

const RESET_EXPIRATION = 30 * 60 * 1000;
const resetRequests = new Map<string, PasswordResetRequest>();

export function requestPasswordReset(email: string): string | null {
    const account = getAccounts().find((user) =>
        user.email.toLowerCase() === email.trim().toLowerCase() &&
        user.status === 'active'
    );

    if (!account) return null;

    // Invalidate previous reset requests
    for (const request of resetRequests.values()) {
        if (request.userId === account.userId) request.used = true;
    }

    const token = crypto.randomUUID();

    resetRequests.set(token, {
        userId: account.userId,
        expiresAt: Date.now() + RESET_EXPIRATION,
        used: false
    });

    return token;
}

export function resetPassword(token: string, newPassword: string): string | null {
    const request = resetRequests.get(token);

    if (!request || request.used) {
        return 'Invalid or already used reset link.';
    }

    if (Date.now() >= request.expiresAt) {
        return 'Reset link has expired. Please request a new one.';
    }

    if (newPassword.length < 8) {
        return 'Password must contain at least 8 characters.';
    }

    const accounts = getAccounts();
    const account = accounts.find((user) =>
        user.userId === request.userId && user.status === 'active'
    );

    if (!account) return 'Unable to reset this account password.';

    account.password = newPassword;

    try {
        saveAccounts(accounts);
    } catch {
        return 'Unable to save the new password.';
    }

    request.used = true;
    return null;
}

// Level 2 personnel management
interface PersonnelAuditEntry {
    actorId: number;
    action: 'created' | 'updated' | 'activated' | 'deactivated';
    loggedAt: string;
}

interface PersonnelData {
    idNumber: string;
    fullName: string;
    email: string;
    role: 'librarian' | 'library_staff';
    password?: string;
}

// Head Librarian authorization
function isAuthorizedHeadLibrarian(actorId: number): boolean {
    return getAccounts().some((user) =>
        user.userId === actorId &&
        user.role === 'head_librarian' &&
        user.accessLevel === 3 &&
        user.status === 'active'
    );
}

// Retrieve Level 2 personnel
export function getLevelTwoAccounts(actorId: number): User[] {
    if (!isAuthorizedHeadLibrarian(actorId)) return [];

    return getAccounts()
        .filter((user) => user.accessLevel === 2)
        .map(toUser);
}

// Personnel audit history
function savePersonnelChange(
    accounts: StoredUser[],
    account: StoredUser,
    actorId: number,
    action: PersonnelAuditEntry['action']
): string | null {
    account.personnelHistory = [
        ...(account.personnelHistory ?? []),
        { actorId, action, loggedAt: new Date().toISOString() }
    ];

    try {
        saveAccounts(accounts);
    } catch {
        return 'Unable to save account changes.';
    }

    return null;
}

// Create or update Level 2 accounts
export function saveLevelTwoAccount(
    actorId: number,
    data: PersonnelData,
    userId?: number
): string | null {
    if (!isAuthorizedHeadLibrarian(actorId)) return 'Unauthorized action.';

    const accounts = getAccounts();
    const idNumber = data.idNumber.trim();
    const fullName = data.fullName.trim();
    const email = data.email.trim().toLowerCase();

    if (!idNumber || !fullName || !email) {
        return 'Please complete all required fields.';
    }

    if (data.role !== 'librarian' && data.role !== 'library_staff') {
        return 'Invalid personnel role.';
    }

    const account = accounts.find((user) =>
        user.userId === userId && user.accessLevel === 2
    );

    if (userId !== undefined && !account) return 'Account not found.';

    if (
        email !== account?.email.toLowerCase() &&
        !/^[^\s@]+@mycampus\.com$/i.test(email)
    ) {
        return 'Email must end with @myCampus.com.';
    }

    if (accounts.some((user) =>
        user.userId !== userId &&
        user.idNumber.toLowerCase() === idNumber.toLowerCase()
    )) {
        return 'This ID number is already registered.';
    }

    if (accounts.some((user) =>
        user.userId !== userId && user.email.toLowerCase() === email
    )) {
        return 'This email address is already registered.';
    }

    // Update existing personnel
    if (account) {
        account.idNumber = idNumber;
        account.fullName = fullName;
        account.email = email;

        return savePersonnelChange(accounts, account, actorId, 'updated');
    }

    // Create new personnel
    if (!data.password || data.password.length < 8) {
        return 'Password must contain at least 8 characters.';
    }

    const newAccount: StoredUser = {
        userId: Math.max(0, ...accounts.map((user) => user.userId)) + 1,
        idNumber,
        fullName,
        email,
        password: data.password,
        role: data.role,
        accessLevel: 2,
        status: 'active'
    };

    accounts.push(newAccount);

    return savePersonnelChange(accounts, newAccount, actorId, 'created');
}

// Activate or deactivate Level 2 accounts
export function setLevelTwoAccountStatus(
    actorId: number,
    userId: number,
    status: 'active' | 'deactivated'
): string | null {
    if (!isAuthorizedHeadLibrarian(actorId)) return 'Unauthorized action.';

    if (status !== 'active' && status !== 'deactivated') {
        return 'Invalid account status.';
    }

    const accounts = getAccounts();
    const account = accounts.find((user) =>
        user.userId === userId && user.accessLevel === 2
    );

    if (!account) return 'Account not found.';

    if (account.status !== 'active' && account.status !== 'deactivated') {
        return 'Invalid account state.';
    }

    account.status = status;

    return savePersonnelChange(
        accounts, account, actorId,
        status === 'active' ? 'activated' : 'deactivated'
    );
}

// Retrieve Level 1 members: Shared Level 2 access
export function getLevelOneAccounts(actorId: number): User[] {
    if (!isAuthorizedLibraryOperator(actorId)) return [];

    return getAccounts()
        .filter((user) => user.accessLevel === 1)
        .map(toUser);
}

// Update Level 1 accounts: Shared Level 2 access
export function updateLevelOneAccount(
    actorId: number,
    userId: number,
    data: { idNumber: string; fullName: string; email: string }
): string | null {
    if (!isAuthorizedLibraryOperator(actorId)) return 'Unauthorized action.';

    const accounts = getAccounts();
    const account = accounts.find((user) =>
        user.userId === userId && user.accessLevel === 1
    );

    if (!account) return 'Account not found.';

    const idNumber = data.idNumber.trim();
    const fullName = data.fullName.trim();
    const email = data.email.trim().toLowerCase();

    if (!idNumber || !fullName || !email) {
        return 'Please complete all required fields.';
    }

    if (account.role === 'student' && !/^\d{7}$/.test(idNumber)) {
        return 'Student ID must contain exactly 7 digits.';
    }

    if (
        email !== account.email.toLowerCase() &&
        !/^[^\s@]+@mycampus\.com$/i.test(email)
    ) {
        return 'Email must end with @myCampus.com.';
    }

    if (accounts.some((user) =>
        user.userId !== userId &&
        user.idNumber.toLowerCase() === idNumber.toLowerCase()
    )) {
        return 'This ID number is already registered.';
    }

    if (accounts.some((user) =>
        user.userId !== userId && user.email.toLowerCase() === email
    )) {
        return 'This email address is already registered.';
    }

    account.idNumber = idNumber;
    account.fullName = fullName;
    account.email = email;

    try {
        saveAccounts(accounts);
    } catch {
        return 'Unable to save account changes.';
    }

    return null;
}

// Activate or deactivate Level 1 accounts: Shared Level 2 access
export function setLevelOneAccountStatus(
    actorId: number,
    userId: number,
    status: 'active' | 'deactivated'
): string | null {
    if (!isAuthorizedLibraryOperator(actorId)) return 'Unauthorized action.';

    const accounts = getAccounts();
    const account = accounts.find((user) =>
        user.userId === userId && user.accessLevel === 1
    );

    if (!account) return 'Account not found.';

    if (status !== 'active' && status !== 'deactivated') {
        return 'Invalid account status.';
    }

    if (account.status !== 'active' && account.status !== 'deactivated') {
        return 'This account requires a separate review.';
    }

    account.status = status;

    try {
        saveAccounts(accounts);
    } catch {
        return 'Unable to update account status.';
    }

    return null;
}

// Retrieve active account information
export function getActiveUser(userId: number): User | null {
    const account = getAccounts().find((user) =>
        user.userId === userId && user.status === 'active'
    );

    return account ? toUser(account) : null;
}