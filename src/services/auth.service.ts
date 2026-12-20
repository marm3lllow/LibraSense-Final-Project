import { sampleUsers } from '../data/users';
import { campusUsers, campusLibraryPersonnel } from '../data/campus-users';
import { recordMemberVisit } from './member-activity.service';
import type { User, DemoUser } from '../types/user';

const STORAGE_KEY = 'librasense-demo-users';

type StoredUser = DemoUser & {
    privacyAcceptedAt?: string;
    personnelHistory?: PersonnelAuditEntry[];
};

export type RegistrationRole = Exclude<User['role'], 'head_librarian'>;

export interface RegistrationData {
    idNumber: string;
    fullName: string;
    email: string;
    password: string;
    role: RegistrationRole;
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

const LIBRARY_REQUESTS_KEY = 'librasense-demo-library-registration-requests';

export interface LibraryRegistrationRequest {
    id: string;
    idNumber: string;
    fullName: string;
    email: string;
    role: 'librarian' | 'library_staff';
    status: 'pending' | 'approved' | 'rejected';
    requestedAt: string;
    reviewedAt?: string;
    reviewedBy?: string;
    reviewNote?: string;
    matchesDemoRoster: boolean;
}

type StoredLibraryRegistrationRequest = Omit<LibraryRegistrationRequest, 'matchesDemoRoster'> & {
    /** Fictional demo password only. Removed after review. */
    password?: string;
};

function getStoredLibraryRequests(): StoredLibraryRegistrationRequest[] {
    const raw: unknown = JSON.parse(localStorage.getItem(LIBRARY_REQUESTS_KEY) ?? '[]');
    if (!Array.isArray(raw)) throw new Error('Unable to load personnel registration requests.');
    return raw as StoredLibraryRegistrationRequest[];
}

function saveLibraryRequests(requests: StoredLibraryRegistrationRequest[]) {
    localStorage.setItem(LIBRARY_REQUESTS_KEY, JSON.stringify(requests));
}

function isLibraryRegistration(role: RegistrationRole): role is 'librarian' | 'library_staff' {
    return role === 'librarian' || role === 'library_staff';
}

function normalizeRegistration(data: RegistrationData): RegistrationData {
    return {
        ...data,
        idNumber: data.idNumber.trim(),
        fullName: data.fullName.trim().replace(/\s+/g, ' '),
        email: data.email.trim().toLowerCase()
    };
}

function validateRegistration(data: RegistrationData): string | null {
    if (!data.idNumber || !data.fullName || !data.email || !data.password) {
        return 'Please complete all required fields.';
    }
    if (!['student', 'faculty', 'staff', 'librarian', 'library_staff'].includes(data.role)) {
        return 'Invalid registration role.';
    }
    if (!/^[^\s@]+@mycampus\.com$/i.test(data.email)) {
        return 'Enter a fictional institutional email ending in @mycampus.com.';
    }
    if (data.password.length < 8) return 'Password must contain at least 8 characters.';
    if (!data.acceptedPrivacy) return 'Please accept the privacy notice.';

    if (!isLibraryRegistration(data.role)) {
        const member = campusUsers.find(item =>
            normalizeIdentity(item.idNumber) === normalizeIdentity(data.idNumber)
        );
        if (!member) return 'ID not found in the simulated campus records. Contact the library for verification.';
        if (!member.eligible) return 'This campus record is not currently eligible for registration.';
        if (member.role !== data.role) {
            return 'Account type mismatch. Your selected category does not match your campus record.';
        }
        if (!verifyCampusEligibility(data)) {
            return 'Your name or institutional email does not match the simulated campus record.';
        }
        if (data.role === 'student' && !/^\d{7}$/.test(data.idNumber)) {
            return 'Student ID must contain exactly 7 digits.';
        }
    }
    return null;
}

/* Browser-only email confirmation simulation. No email is actually sent. */
let registrationChallenge: {
    identity: string;
    code: string;
    expiresAt: number;
    attempts: number;
} | null = null;

function registrationIdentity(data: RegistrationData): string {
    return JSON.stringify([
        normalizeIdentity(data.idNumber), normalizeIdentity(data.fullName),
        normalizeIdentity(data.email), data.role
    ]);
}

function registrationConflict(data: RegistrationData, accounts: StoredUser[]): string | null {
    const account = accounts.find(user =>
        normalizeIdentity(user.idNumber) === normalizeIdentity(data.idNumber)
    );
    if (isLibraryRegistration(data.role)) {
        // An applicant may request verification, but cannot create or overwrite any account.
        if (accounts.some(user => user.accessLevel >= 2 &&
            (normalizeIdentity(user.idNumber) === normalizeIdentity(data.idNumber) ||
             normalizeIdentity(user.email) === normalizeIdentity(data.email)))) {
            return 'A library personnel account already uses this ID or email.';
        }
        if (getStoredLibraryRequests().some(request => request.status === 'pending' &&
            (normalizeIdentity(request.idNumber) === normalizeIdentity(data.idNumber) ||
             normalizeIdentity(request.email) === normalizeIdentity(data.email)))) {
            return 'A personnel verification request for this ID or email is already pending.';
        }
        return null;
    }
    if (accounts.some(user => user.userId !== account?.userId &&
        normalizeIdentity(user.email) === normalizeIdentity(data.email))) {
        return 'This email address is already registered.';
    }
    if (account) {
        if (account.accessLevel !== 1 || account.status !== 'pending') {
            return 'This ID number is already registered.';
        }
        if (account.role !== data.role) return 'The account type does not match your existing account.';
        if (account.password !== data.password) return 'Please enter your original account password to complete registration.';
    }
    return null;
}

export function beginRegistrationVerification(input: RegistrationData):
    { success: true; code: string } | { success: false; message: string } {
    registrationChallenge = null;
    const data = normalizeRegistration(input);
    const validation = validateRegistration(data);
    if (validation) return { success: false, message: validation };
    try {
        const conflict = registrationConflict(data, getAccounts());
        if (conflict) return { success: false, message: conflict };
        const random = crypto.getRandomValues(new Uint32Array(1))[0];
        const code = String(100000 + random % 900000);
        registrationChallenge = {
            identity: registrationIdentity(data),
            code,
            expiresAt: Date.now() + 5 * 60 * 1000,
            attempts: 0
        };
        return { success: true, code };
    } catch {
        return { success: false, message: 'Unable to prepare registration in this browser.' };
    }
}

export function cancelRegistrationVerification(): void {
    registrationChallenge = null;
}

export function register(input: RegistrationData, verificationCode: string): string | null {
    const data = normalizeRegistration(input);
    const error = validateRegistration(data);
    if (error) return error;

    if (!registrationChallenge || registrationChallenge.expiresAt <= Date.now() ||
        registrationChallenge.identity !== registrationIdentity(data)) {
        registrationChallenge = null;
        return 'Verification has expired or your details changed. Go back and request a new demo code.';
    }
    if (registrationChallenge.code !== verificationCode.trim()) {
        registrationChallenge.attempts++;
        if (registrationChallenge.attempts >= 5) {
            registrationChallenge = null;
            return 'Too many incorrect codes. Go back and request a new demo code.';
        }
        return 'Incorrect verification code. Check the demo code and try again.';
    }

    try {
        const accounts = getAccounts();
        const conflict = registrationConflict(data, accounts);
        if (conflict) return conflict;
        const now = new Date().toISOString();

        if (isLibraryRegistration(data.role)) {
            // A request is separate from an account. No Level 2 access exists before review.
            const requests = getStoredLibraryRequests();
            requests.push({
                id: crypto.randomUUID(),
                idNumber: data.idNumber,
                fullName: data.fullName,
                email: data.email,
                role: data.role,
                password: data.password,
                requestedAt: now,
                status: 'pending'
            });
            saveLibraryRequests(requests);
            registrationChallenge = null;
            return null;
        }

        // Only a matching, eligible Level 1 campus record can reach this branch.
        const existing = accounts.find(user =>
            normalizeIdentity(user.idNumber) === normalizeIdentity(data.idNumber)
        );
        if (existing) {
            existing.idNumber = data.idNumber;
            existing.fullName = data.fullName;
            existing.email = data.email;
            existing.status = 'active';
            existing.privacyAcceptedAt = now;
        } else {
            accounts.push({
                userId: Math.max(0, ...accounts.map(user => user.userId)) + 1,
                idNumber: data.idNumber,
                fullName: data.fullName,
                email: data.email,
                password: data.password,
                role: data.role,
                accessLevel: 1,
                status: 'active',
                privacyAcceptedAt: now
            });
        }
        saveAccounts(accounts);
        registrationChallenge = null;
        return null;
    } catch {
        return 'Unable to save registration in this browser.';
    }
}

function matchesLibraryRoster(request: StoredLibraryRegistrationRequest): boolean {
    return campusLibraryPersonnel.some(member =>
        member.eligible && member.role === request.role &&
        normalizeIdentity(member.idNumber) === normalizeIdentity(request.idNumber) &&
        normalizeIdentity(member.fullName) === normalizeIdentity(request.fullName) &&
        normalizeIdentity(member.email) === normalizeIdentity(request.email)
    );
}

export function getLibraryRegistrationRequests(actorId: number): LibraryRegistrationRequest[] {
    if (!isAuthorizedHeadLibrarian(actorId)) throw new Error('Unauthorized personnel request access.');
    // Return only approved public fields. Never return the demo password.
    return getStoredLibraryRequests().map((request): LibraryRegistrationRequest => ({
        id: request.id,
        idNumber: request.idNumber,
        fullName: request.fullName,
        email: request.email,
        role: request.role,
        status: request.status,
        requestedAt: request.requestedAt,
        reviewedAt: request.reviewedAt,
        reviewedBy: request.reviewedBy,
        reviewNote: request.reviewNote,
        matchesDemoRoster: matchesLibraryRoster(request)
    })).sort((a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt));
}

export function reviewLibraryRegistration(
    actorId: number,
    requestId: string,
    decision: 'approved' | 'rejected',
    note: string
): string | null {
    if (!isAuthorizedHeadLibrarian(actorId)) return 'Unauthorized action.';
    if (decision !== 'approved' && decision !== 'rejected') return 'Invalid decision.';
    if (!note.trim()) return 'Enter a verification note or reason for rejection.';

    try {
        const requests = getStoredLibraryRequests();
        const request = requests.find(item => item.id === requestId);
        if (!request || request.status !== 'pending') return 'This request has already been reviewed or is unavailable.';
        const accounts = getAccounts();
        const actor = accounts.find(account => account.userId === actorId);
        const now = new Date().toISOString();
        if (decision === 'approved') {
            if (!matchesLibraryRoster(request)) return 'The applicant does not match an eligible simulated library personnel record.';
            if (!request.password || request.password.length < 8) return 'Applicant credentials are unavailable. Reject this request and ask the applicant to submit a new one.';
            if (accounts.some(account =>
                normalizeIdentity(account.idNumber) === normalizeIdentity(request.idNumber) ||
                normalizeIdentity(account.email) === normalizeIdentity(request.email))) {
                return 'An account already uses this ID or email. Resolve the conflict before approving.';
            }
        }

        const { password, ...publicRequest } = request;
        const next = requests.map(item => item.id === requestId ? {
            ...publicRequest, status: decision, reviewedAt: now,
            reviewedBy: actor?.fullName ?? 'Head Librarian', reviewNote: note.trim()
        } : item);

        // Commit the review first; if creating the demo account fails, restore pending status.
        saveLibraryRequests(next);
        if (decision === 'approved') {
            try {
                accounts.push({
                    userId: Math.max(0, ...accounts.map(account => account.userId)) + 1,
                    idNumber: request.idNumber,
                    fullName: request.fullName,
                    email: request.email,
                    password: password!,
                    role: request.role,
                    accessLevel: 2,
                    status: 'active',
                    privacyAcceptedAt: request.requestedAt,
                    personnelHistory: [{ actorId, action: 'created', loggedAt: now }]
                });
                saveAccounts(accounts);
            } catch {
                saveLibraryRequests(requests);
                return 'Unable to create the personnel account. The request remains pending.';
            }
        }
        return null;
    } catch {
        return 'Unable to save the personnel review in this browser.';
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
