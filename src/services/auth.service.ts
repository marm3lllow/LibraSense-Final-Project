import { sampleUsers } from '../data/users';
import { campusUsers } from '../data/campus-users';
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

/* ========================================
   ACCOUNT STORAGE
======================================== */

function getAccounts(): StoredUser[] {
    const saved = localStorage.getItem(STORAGE_KEY);

    return saved
        ? JSON.parse(saved) as StoredUser[]
        : sampleUsers.map((user) => ({ ...user }));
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

/* ========================================
   AUTOMATIC CAMPUS VERIFICATION
======================================== */

function normalizeIdentity(value: string): string {
    return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function verifyCampusEligibility(data: {
    idNumber: string;
    fullName: string;
    email: string;
    role: User['role'];
}): boolean {

    return campusUsers.some((member) =>
        member.eligible &&
        normalizeIdentity(member.idNumber) ===
            normalizeIdentity(data.idNumber) &&
        normalizeIdentity(member.fullName) ===
            normalizeIdentity(data.fullName) &&
        normalizeIdentity(member.email) ===
            normalizeIdentity(data.email) &&
        member.role === data.role
    );
}

/* ========================================
   LOGIN
======================================== */

export function login(
    idNumber: string,
    password: string
): User | null {

    try {
        const accounts = getAccounts();

        const account = accounts.find((user) =>
            normalizeIdentity(user.idNumber) ===
                normalizeIdentity(idNumber) &&
            user.password === password
        );

        if (!account) return null;

        // Verify previously pending Level 1 accounts
        if (
            account.accessLevel === 1 &&
            account.status === 'pending'
        ) {
            if (!verifyCampusEligibility(account)) {
                return null;
            }

            account.status = 'active';

            saveAccounts(accounts);
        }

        // Block rejected and deactivated accounts
        if (account.status !== 'active') {
            return null;
        }

        // Record successful Level 1 online visits
        if (account.accessLevel === 1) {
            recordMemberVisit(account.userId);
        }

        return toUser(account);

    } catch {
        return null;
    }
}

/* ========================================
   AUTOMATIC ACCOUNT REGISTRATION
======================================== */

export function register(
    data: RegistrationData
): string | null {

    const idNumber = data.idNumber.trim();
    const fullName = data.fullName.trim().replace(/\s+/g, ' ');
    const email = data.email.trim().toLowerCase();

    // Validate required fields
    if (!idNumber || !fullName || !email || !data.password) {
        return 'Please complete all required fields.';
    }

    // Restrict public registration to Level 1
    if (!['student', 'faculty', 'staff'].includes(data.role)) {
        return 'Invalid registration role.';
    }

    // Validate student ID number
    if (
        data.role === 'student' &&
        !/^\d{7}$/.test(idNumber)
    ) {
        return 'Student ID must contain exactly 7 digits.';
    }

    // Validate institutional email
    if (!/^[^\s@]+@mycampus\.com$/i.test(email)) {
        return 'Email must end with @myCampus.com.';
    }

    // Validate password
    if (data.password.length < 8) {
        return 'Password must contain at least 8 characters.';
    }

    // Validate privacy consent
    if (!data.acceptedPrivacy) {
        return 'Please accept the privacy notice.';
    }

    // Verify campus eligibility before creating an account
    if (!verifyCampusEligibility({
        idNumber,
        fullName,
        email,
        role: data.role
    })) {
        return 'Unable to verify your campus eligibility. Please check your registration details.';
    }

    try {
        const accounts = getAccounts();

        const existingAccount = accounts.find((user) =>
            normalizeIdentity(user.idNumber) ===
                normalizeIdentity(idNumber)
        );

        // Prevent duplicate email addresses
        const duplicateEmail = accounts.some((user) =>
            user.userId !== existingAccount?.userId &&
            normalizeIdentity(user.email) ===
                normalizeIdentity(email)
        );

        if (duplicateEmail) {
            return 'This email address is already registered.';
        }

        /* ========================================
           COMPLETE LEGACY PENDING REGISTRATION
        ======================================== */

        if (existingAccount) {

            // Only existing pending Level 1 accounts
            // may complete their registration
            if (
                existingAccount.accessLevel !== 1 ||
                existingAccount.status !== 'pending'
            ) {
                return 'This ID number is already registered.';
            }

            // Preserve the original account role
            if (existingAccount.role !== data.role) {
                return 'The account type does not match your existing account.';
            }

            // Verify the existing account password
            if (existingAccount.password !== data.password) {
                return 'Please enter your original account password to complete registration.';
            }

            // Update verified campus information
            existingAccount.idNumber = idNumber;
            existingAccount.fullName = fullName;
            existingAccount.email = email;
            existingAccount.status = 'active';
            existingAccount.privacyAcceptedAt =
                new Date().toISOString();

            saveAccounts(accounts);

            return null;
        }

        /* ========================================
           CREATE NEW VERIFIED ACCOUNT
        ======================================== */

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
            status: 'active',
            privacyAcceptedAt: new Date().toISOString()
        };

        saveAccounts([...accounts, newUser]);

        return null;

    } catch {
        return 'Unable to save the account in this browser.';
    }
}

/* ========================================
   LIBRARIAN-ONLY AUTHORIZATION
======================================== */

export function isAuthorizedLibrarian(
    actorId: number
): boolean {

    return getAccounts().some((user) =>
        user.userId === actorId &&
        user.role === 'librarian' &&
        user.accessLevel === 2 &&
        user.status === 'active'
    );
}

/* ========================================
   SHARED LEVEL 2 AUTHORIZATION
======================================== */

export function isAuthorizedLibraryOperator(
    actorId: number
): boolean {

    return getAccounts().some((user) =>
        user.userId === actorId &&
        (
            user.role === 'librarian' ||
            user.role === 'library_staff'
        ) &&
        user.accessLevel === 2 &&
        user.status === 'active'
    );
}

/* ========================================
   LEGACY PENDING ACCOUNTS
======================================== */

export function getPendingAccounts(
    actorId: number
): User[] {

    if (!isAuthorizedLibraryOperator(actorId)) {
        return [];
    }

    return getAccounts()
        .filter((user) =>
            user.accessLevel === 1 &&
            user.status === 'pending'
        )
        .map(toUser);
}

/* ========================================
   RETIRED MANUAL REGISTRATION APPROVAL
======================================== */

// Retained for compatibility with existing components.
// Manual registration approval is no longer permitted.

export function reviewAccount(
    actorId: number,
    userId: number,
    decision: 'active' | 'rejected'
): string | null {

    if (!isAuthorizedLibraryOperator(actorId)) {
        return 'Unauthorized action.';
    }

    if (decision !== 'active' && decision !== 'rejected') {
        return 'Invalid account decision.';
    }

    const account = getAccounts().find((user) =>
        user.userId === userId
    );

    if (!account) {
        return 'Account not found.';
    }

    return 'Manual registration review is no longer available. Users must complete automatic campus verification.';
}

/* ========================================
   PASSWORD RESET
======================================== */

interface PasswordResetRequest {
    userId: number;
    expiresAt: number;
    used: boolean;
}

const RESET_EXPIRATION = 30 * 60 * 1000;

const resetRequests =
    new Map<string, PasswordResetRequest>();

export function requestPasswordReset(
    email: string
): string | null {

    const account = getAccounts().find((user) =>
        user.email.toLowerCase() ===
            email.trim().toLowerCase() &&
        user.status === 'active'
    );

    if (!account) return null;

    // Invalidate previous reset requests
    for (const request of resetRequests.values()) {
        if (request.userId === account.userId) {
            request.used = true;
        }
    }

    const token = crypto.randomUUID();

    resetRequests.set(token, {
        userId: account.userId,
        expiresAt: Date.now() + RESET_EXPIRATION,
        used: false
    });

    return token;
}

export function resetPassword(
    token: string,
    newPassword: string
): string | null {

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
        user.userId === request.userId &&
        user.status === 'active'
    );

    if (!account) {
        return 'Unable to reset this account password.';
    }

    account.password = newPassword;

    try {
        saveAccounts(accounts);

    } catch {
        return 'Unable to save the new password.';
    }

    request.used = true;

    return null;
}

/* ========================================
   LEVEL 2 PERSONNEL MANAGEMENT
======================================== */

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

/* ========================================
   HEAD LIBRARIAN AUTHORIZATION
======================================== */

function isAuthorizedHeadLibrarian(
    actorId: number
): boolean {

    return getAccounts().some((user) =>
        user.userId === actorId &&
        user.role === 'head_librarian' &&
        user.accessLevel === 3 &&
        user.status === 'active'
    );
}

/* ========================================
   RETRIEVE LEVEL 2 PERSONNEL
======================================== */

export function getLevelTwoAccounts(
    actorId: number
): User[] {

    if (!isAuthorizedHeadLibrarian(actorId)) {
        return [];
    }

    return getAccounts()
        .filter((user) => user.accessLevel === 2)
        .map(toUser);
}

/* ========================================
   PERSONNEL AUDIT HISTORY
======================================== */

function savePersonnelChange(
    accounts: StoredUser[],
    account: StoredUser,
    actorId: number,
    action: PersonnelAuditEntry['action']
): string | null {

    account.personnelHistory = [
        ...(account.personnelHistory ?? []),
        {
            actorId,
            action,
            loggedAt: new Date().toISOString()
        }
    ];

    try {
        saveAccounts(accounts);

    } catch {
        return 'Unable to save account changes.';
    }

    return null;
}

/* ========================================
   CREATE OR UPDATE LEVEL 2 ACCOUNTS
======================================== */

export function saveLevelTwoAccount(
    actorId: number,
    data: PersonnelData,
    userId?: number
): string | null {

    if (!isAuthorizedHeadLibrarian(actorId)) {
        return 'Unauthorized action.';
    }

    const accounts = getAccounts();

    const idNumber = data.idNumber.trim();
    const fullName = data.fullName.trim();
    const email = data.email.trim().toLowerCase();

    if (!idNumber || !fullName || !email) {
        return 'Please complete all required fields.';
    }

    if (
        data.role !== 'librarian' &&
        data.role !== 'library_staff'
    ) {
        return 'Invalid personnel role.';
    }

    const account = accounts.find((user) =>
        user.userId === userId &&
        user.accessLevel === 2
    );

    if (userId !== undefined && !account) {
        return 'Account not found.';
    }

    // Validate institutional email
    if (
        email !== account?.email.toLowerCase() &&
        !/^[^\s@]+@mycampus\.com$/i.test(email)
    ) {
        return 'Email must end with @myCampus.com.';
    }

    // Prevent duplicate ID numbers
    if (accounts.some((user) =>
        user.userId !== userId &&
        user.idNumber.toLowerCase() === idNumber.toLowerCase()
    )) {
        return 'This ID number is already registered.';
    }

    // Prevent duplicate email addresses
    if (accounts.some((user) =>
        user.userId !== userId &&
        user.email.toLowerCase() === email
    )) {
        return 'This email address is already registered.';
    }

    // Update existing personnel
    if (account) {

        account.idNumber = idNumber;
        account.fullName = fullName;
        account.email = email;

        return savePersonnelChange(
            accounts,
            account,
            actorId,
            'updated'
        );
    }

    // Create new personnel
    if (!data.password || data.password.length < 8) {
        return 'Password must contain at least 8 characters.';
    }

    const newAccount: StoredUser = {
        userId: Math.max(
            0,
            ...accounts.map((user) => user.userId)
        ) + 1,

        idNumber,
        fullName,
        email,
        password: data.password,
        role: data.role,
        accessLevel: 2,
        status: 'active'
    };

    accounts.push(newAccount);

    return savePersonnelChange(
        accounts,
        newAccount,
        actorId,
        'created'
    );
}

/* ========================================
   ACTIVATE OR DEACTIVATE LEVEL 2 ACCOUNTS
======================================== */

export function setLevelTwoAccountStatus(
    actorId: number,
    userId: number,
    status: 'active' | 'deactivated'
): string | null {

    if (!isAuthorizedHeadLibrarian(actorId)) {
        return 'Unauthorized action.';
    }

    if (status !== 'active' && status !== 'deactivated') {
        return 'Invalid account status.';
    }

    const accounts = getAccounts();

    const account = accounts.find((user) =>
        user.userId === userId &&
        user.accessLevel === 2
    );

    if (!account) {
        return 'Account not found.';
    }

    if (
        account.status !== 'active' &&
        account.status !== 'deactivated'
    ) {
        return 'Invalid account state.';
    }

    account.status = status;

    return savePersonnelChange(
        accounts,
        account,
        actorId,
        status === 'active'
            ? 'activated'
            : 'deactivated'
    );
}

/* ========================================
   RETRIEVE LEVEL 1 MEMBERS
======================================== */

export function getLevelOneAccounts(
    actorId: number
): User[] {

    if ( !isAuthorizedLibraryOperator(actorId) && !isAuthorizedHeadLibrarian(actorId) ) {
        return [];
    }

    return getAccounts()
        .filter((user) => user.accessLevel === 1)
        .map(toUser);
}

/* ========================================
   UPDATE LEVEL 1 ACCOUNTS
======================================== */

export function updateLevelOneAccount(
    actorId: number,
    userId: number,
    data: {
        idNumber: string;
        fullName: string;
        email: string;
    }
): string | null {

    if (!isAuthorizedLibraryOperator(actorId)) {
        return 'Unauthorized action.';
    }

    const accounts = getAccounts();

    const account = accounts.find((user) =>
        user.userId === userId &&
        user.accessLevel === 1
    );

    if (!account) {
        return 'Account not found.';
    }

    const idNumber = data.idNumber.trim();
    const fullName = data.fullName.trim();
    const email = data.email.trim().toLowerCase();

    if (!idNumber || !fullName || !email) {
        return 'Please complete all required fields.';
    }

    if (
        account.role === 'student' &&
        !/^\d{7}$/.test(idNumber)
    ) {
        return 'Student ID must contain exactly 7 digits.';
    }

    if (
        email !== account.email.toLowerCase() &&
        !/^[^\s@]+@mycampus\.com$/i.test(email)
    ) {
        return 'Email must end with @myCampus.com.';
    }

    // Prevent duplicate ID numbers
    if (accounts.some((user) =>
        user.userId !== userId &&
        user.idNumber.toLowerCase() === idNumber.toLowerCase()
    )) {
        return 'This ID number is already registered.';
    }

    // Prevent duplicate email addresses
    if (accounts.some((user) =>
        user.userId !== userId &&
        user.email.toLowerCase() === email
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

/* ========================================
   ACTIVATE OR DEACTIVATE LEVEL 1 ACCOUNTS
======================================== */

export function setLevelOneAccountStatus(
    actorId: number,
    userId: number,
    status: 'active' | 'deactivated'
): string | null {

    if (!isAuthorizedLibraryOperator(actorId)) {
        return 'Unauthorized action.';
    }

    const accounts = getAccounts();

    const account = accounts.find((user) =>
        user.userId === userId &&
        user.accessLevel === 1
    );

    if (!account) {
        return 'Account not found.';
    }

    if (status !== 'active' && status !== 'deactivated') {
        return 'Invalid account status.';
    }

    // Pending accounts require automatic campus verification
    if (account.status === 'pending') {
        return 'This account must complete automatic campus verification.';
    }

    // Do not bypass rejected accounts
    if (
        account.status !== 'active' &&
        account.status !== 'deactivated'
    ) {
        return 'Invalid account state.';
    }

    account.status = status;

    try {
        saveAccounts(accounts);

    } catch {
        return 'Unable to update account status.';
    }

    return null;
}

/* ========================================
   RETRIEVE ACTIVE ACCOUNT INFORMATION
======================================== */

export function getActiveUser(
    userId: number
): User | null {

    const account = getAccounts().find((user) =>
        user.userId === userId &&
        user.status === 'active'
    );

    return account ? toUser(account) : null;
}

/* ========================================
   READ ADMINISTRATIVE ACCOUNT HISTORY
======================================== */

export function getAccountAuditHistory(
    actorId: number
) {

    if (!isAuthorizedHeadLibrarian(actorId)) {

        throw new Error(
            'Unauthorized account history request.'
        );

    }

    const accounts = getAccounts();

    return accounts.flatMap(account =>
        (account.personnelHistory ?? []).map(
            (entry, index) => {

                if (
                    !Number.isFinite(
                        Date.parse(entry.loggedAt)
                    )
                ) {
                    throw new Error(
                        'Invalid account history date.'
                    );
                }

                return {

                    id: `${account.userId}:${index}:${entry.loggedAt}`,

                    accountId: account.idNumber,

                    actor: accounts.find(
                        user => user.userId === entry.actorId
                    )?.fullName ?? 'Unknown staff',

                    action: entry.action,

                    loggedAt: entry.loggedAt

                };

            }
        )
    );

}
/* ========================================
   UPDATE PERSONAL PROFILE
======================================== */

export function updatePersonalProfile(
    userId: number,
    fullName: string,
    email: string,
    currentPassword: string
): string | null {

    try {
        const accounts = getAccounts();

        const account = accounts.find(
            (user) =>
                user.userId === userId &&
                user.status === 'active'
        );

        if (!account) {
            return 'Account not found.';
        }

        if (account.password !== currentPassword) {
            return 'Incorrect current password.';
        }

        fullName = fullName.trim();
        email = email.trim().toLowerCase();

        if (!fullName || !email) {
            return 'Please complete all required fields.';
        }

        if (
            email !== account.email.toLowerCase() &&
            !/^[^\s@]+@mycampus\.com$/i.test(email)
        ) {
            return 'Email must end with @mycampus.com.';
        }

        const duplicateEmail = accounts.some(
            (user) =>
                user.userId !== userId &&
                user.email.toLowerCase() === email
        );

        if (duplicateEmail) {
            return 'This email is already registered.';
        }

        account.fullName = fullName;
        account.email = email;

        saveAccounts(accounts);

        return null;

    } catch {
        return 'Unable to save profile changes.';
    }
}


/* ========================================
   CHANGE PERSONAL PASSWORD
======================================== */

export function changePersonalPassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
): string | null {

    try {
        const accounts = getAccounts();

        const account = accounts.find(
            (user) =>
                user.userId === userId &&
                user.status === 'active'
        );

        if (!account) {
            return 'Account not found.';
        }

        if (account.password !== currentPassword) {
            return 'Current password is incorrect.';
        }

        if (newPassword.length < 8) {
            return 'Password must contain at least 8 characters.';
        }

        if (newPassword !== confirmPassword) {
            return 'New passwords do not match.';
        }

        if (currentPassword === newPassword) {
            return 'Please choose a different password.';
        }

        account.password = newPassword;

        saveAccounts(accounts);

        for (const request of resetRequests.values()) {
            if (request.userId === userId) {
                request.used = true;
            }
        }

        return null;

    } catch {
        return 'Unable to update password.';
    }
}