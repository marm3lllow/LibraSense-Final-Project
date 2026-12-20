import type { DemoUser } from '../types/user';
import type { Reservation, ReservationStatus } from '../types/reservation';
import type { Loan } from '../types/loan';
import type { ReadingProgress, ManualReadingRecord } from '../types/reading';
import { getEBookById } from '../data/ebooks';
import { getReadingHistory } from './reading.service';
import { sampleUsers } from '../data/users';
import { bookCatalog, getBookSubjects, isBookArchived } from '../data/books';
import { isAuthorizedLibraryOperator } from './auth.service';
import { getAllReservations, isActiveReservation } from './reservation.service';
import { getAllLoans, isActiveLoan, getOutstandingFine } from './loan.service';
import { calculateDueDate } from './circulation.service';

const accountsKey = 'librasense-demo-users';
const reservationsKey = 'librasense:reservations';
const loansKey = 'librasense:loans';
const demoKey = 'librasense:reservation-demo:v1';
const day = 86400000;

const students = [
    ['Maria Santos', 'Pending', 'Research Methods'],
    ['John Reyes', 'Confirmed', 'College Algebra'],
    ['Angela Cruz', 'Collected', 'Basic Statistics'],
    ['Mark Garcia', 'Rejected', 'English Grammar and Composition'],
    ['Sofia Flores', 'Expired', 'Academic Writing in English'],
    ['Daniel Ramos', 'Collected', 'Ecology and Conservation'],
    ['Andrea Lopez', 'Collected', 'Fish Processing Technology'],
    ['James Mendoza', 'Cancelled', 'College Geometry']
] as const;

export function canUseDemoRecords(): boolean {
    return import.meta.env.DEV &&
        ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
}

type DemoManifest = { version: 1; librarySeeded?: boolean; manualReadingSeeded?: boolean; members: { userId: number; idNumber: string; email: string }[] };
type DemoResult = { success: boolean; message: string };

function readAccounts(): DemoUser[] {
    const raw = localStorage.getItem(accountsKey);
    if (raw === null) return sampleUsers.map(user => ({ ...user }));
    const accounts: unknown = JSON.parse(raw);
    if (!Array.isArray(accounts) || !accounts.every(account =>
        account && typeof account.userId === 'number' &&
        typeof account.idNumber === 'string' && typeof account.email === 'string'
    )) throw new Error('Existing account records could not be read safely.');
    return accounts as DemoUser[];
}

function readManifest(): DemoManifest | null {
    const raw = localStorage.getItem(demoKey);
    if (raw === null) return null;
    const manifest = JSON.parse(raw) as DemoManifest;
    if (manifest.version !== 1 || !Array.isArray(manifest.members) ||
        !manifest.members.every(member =>
            typeof member.userId === 'number' &&
            /^99001(0[1-8])$/.test(member.idNumber) &&
            member.email === `reservation-demo-${member.idNumber}@example.invalid`
        )) throw new Error('Demo record marker is invalid. No records were removed.');
    return manifest;
}

// Roll back our writes if a storage operation fails.
function writeTogether(entries: [string, string | null][]) {
    const previous = entries.map(([key]) => [key, localStorage.getItem(key)] as const);
    try {
        for (const [key, value] of entries) {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        }
    } catch (error) {
        for (const [key, value] of previous) {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        }
        throw error;
    }
}

const localDate = (date: Date) =>
    new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10);

// Prepare reading, favorites, and on-time historical loans for demo accounts
// only. Use real catalog titles and e-books accepted by the reader.
function buildDemoLibraryActivity(members: DemoManifest['members'], loans: Loan[]) {
    const entries: [string, string | null][] = [];
    const previousLoans: Loan[] = [];
    const usableBooks = [...new Map(bookCatalog.filter(book => !isBookArchived(book.id))
        .map(book => [book.id, book])).values()];
    const readable = usableBooks.flatMap(book => {
        const ebook = getEBookById(book.id);
        return ebook && ebook.pages.length > 0 ? [{ book, ebook }] : [];
    });
    const restricted = ['Filipiniana', 'Fiction and Novels', 'Fictional Books', 'Reference Materials', 'E-Book'];
    const physical = usableBooks.filter(book => book.format === 'Physical Book' &&
        !getBookSubjects(book).some(subject => restricted.includes(subject)));
    const now = Date.now();

    for (const [index, member] of members.entries()) {
        const userId = member.idNumber;
        const readingKey = 'librasense:reading-progress:' + encodeURIComponent(userId);
        const favoritesKey = 'librasense:favorites:' + userId;
        // Never replace existing reading or favorite storage, even if empty.
        if (localStorage.getItem(readingKey) === null && readable.length) {
            const ordered = [...readable.slice(index % readable.length), ...readable.slice(0, index % readable.length)];
            const readings: ReadingProgress[] = ordered.slice(0, 3).map(({ book, ebook }, i) => ({
                userId, bookId: book.id,
                lastPage: Math.max(1, Math.ceil(ebook.pages.length * (0.65 - i * 0.15))),
                totalPages: ebook.pages.length,
                startedAt: new Date(now - (6 + i * 3) * day).toISOString(),
                lastReadAt: new Date(now - (4 + i * 3) * day).toISOString(),
                completed: ebook.pages.length === 1
            }));
            entries.push([readingKey, JSON.stringify(readings)]);
        }
        if (localStorage.getItem(favoritesKey) === null && usableBooks.length) {
            const offset = index % usableBooks.length;
            const ordered = [...usableBooks.slice(offset), ...usableBooks.slice(0, offset)];
            entries.push([favoritesKey, JSON.stringify(ordered.slice(0, 3).map(book => book.id))]);
        }

        // Add up to two earlier, on-time returns to make the demonstration
        // history meaningful without creating new active loans or penalties.
        const memberLoans = loans.filter(loan => loan.userId === userId);
        const used = new Set(memberLoans.map(loan => loan.bookId));
        const ordered = physical.length ? [...physical.slice(index % physical.length), ...physical.slice(0, index % physical.length)] : [];
        const historicCount = memberLoans.filter(loan => loan.returnedAt !== null).length;
        const books = ordered.filter(book => !used.has(book.id)).slice(0, Math.max(0, 2 - historicCount));
        books.forEach((book, i) => {
            const date = localDate(new Date(now - (10 + i * 7) * day));
            const borrowedAt = new Date(`${date}T10:00:00+08:00`);
            previousLoans.push({
                id: `LOAN-DEMO-HISTORY-${crypto.randomUUID()}`, userId, bookId: book.id,
                borrowedAt: borrowedAt.toISOString(), dueAt: calculateDueDate(borrowedAt),
                returnedAt: new Date(borrowedAt.getTime() + 4 * 3600000).toISOString(), paidFine: 0
            });
        });
    }
    return { entries, previousLoans };
}

function buildDemoManualReading(members: DemoManifest['members']): [string, string | null][] {
    const eligible = [...new Map(bookCatalog.filter(book =>
        book.format === 'Physical Book' && !isBookArchived(book.id)
    ).map(book => [book.id, book])).values()];
    const entries: [string, string | null][] = [];
    if (!eligible.length) return entries;
    const now = Date.now();
    for (const [index, member] of members.entries()) {
        const key = 'librasense:manual-reading:' + encodeURIComponent(member.idNumber);
        if (localStorage.getItem(key) !== null) continue;
        // Only fill an otherwise empty reading history for the fictional accounts.
        if (getReadingHistory(member.idNumber).length > 0) continue;
        const offset = index % eligible.length;
        const books = [...eligible.slice(offset), ...eligible.slice(0, offset)].slice(0, 3);
        const records: ManualReadingRecord[] = books.map((book, i) => ({
            source: 'manual', userId: member.idNumber, bookId: book.id,
            lastReadAt: new Date(now - (4 + i * 3) * day).toISOString()
        }));
        entries.push([key, JSON.stringify(records)]);
    }
    return entries;
}

function seedExistingDemoLibrary(manifest: DemoManifest, actorId: number): DemoResult {
    if (manifest.librarySeeded && manifest.manualReadingSeeded) {
        return { success: true, message: 'Demo library activity is already prepared.' };
    }
    const accounts = readAccounts();
    if (!manifest.members.every(member => accounts.some(account =>
        account.userId === member.userId && account.idNumber === member.idNumber && account.email === member.email
    ))) {
        return { success: false, message: 'A demo identity has changed. No reading history was added.' };
    }
    if (!isAuthorizedLibraryOperator(actorId)) {
        return { success: false, message: 'Unauthorized demo action.' };
    }
    const loans = getAllLoans();
    const activity = manifest.librarySeeded ? { entries: [], previousLoans: [] } : buildDemoLibraryActivity(manifest.members, loans);
    const manualEntries = manifest.manualReadingSeeded ? [] : buildDemoManualReading(manifest.members)
        .filter(([key]) => !activity.entries.some(([writing]) =>
            writing === key.replace('librasense:manual-reading:', 'librasense:reading-progress:')));
    writeTogether([
        ...activity.entries,
        ...manualEntries,
        [loansKey, JSON.stringify([...loans, ...activity.previousLoans])],
        [demoKey, JSON.stringify({ ...manifest, librarySeeded: true, manualReadingSeeded: true })]
    ]);
    return { success: true, message: 'Demo reading history, favorites and past returns are ready.' };
}

export function addReservationDemoRecords(actorId: number): DemoResult {
    try {
        if (!canUseDemoRecords() || !isAuthorizedLibraryOperator(actorId)) {
            return { success: false, message: 'Demo data can only be added by a librarian on localhost.' };
        }
        const existingManifest = readManifest();
        if (existingManifest) return seedExistingDemoLibrary(existingManifest, actorId);

        const accounts = readAccounts();
        const reservations = getAllReservations(actorId);
        const loans = getAllLoans();
        const unavailable = new Set([
            ...reservations.filter(isActiveReservation).map(item => item.bookId),
            ...loans.filter(isActiveLoan).map(item => item.bookId)
        ]);

        const restricted = ['Filipiniana', 'Fiction and Novels', 'Fictional Books', 'Reference Materials', 'E-Book'];
        const eligible = bookCatalog.filter(book =>
            book.format === 'Physical Book' &&
            book.status === 'Available' &&
            !isBookArchived(book.id) &&
            !unavailable.has(book.id) &&
            !getBookSubjects(book).some(subject => restricted.includes(subject))
        );
        const unique = [...new Map(eligible.map(book => [book.id, book])).values()];
        if (unique.length < students.length) {
            return { success: false, message: 'Eight available, borrowable physical books are needed. No demo records were added.' };
        }

        const now = new Date();
        const today = localDate(now);
        const nextPickup = now.getTime() < Date.parse(`${today}T16:00:00+08:00`)
            ? today : localDate(new Date(now.getTime() + day));
        const yesterday = localDate(new Date(now.getTime() - day));

        const newAccounts: DemoUser[] = [];
        const newReservations: Reservation[] = [];
        const newLoans: Loan[] = [];
        let userId = Math.max(0, ...accounts.map(account => account.userId));
        let demoFine = 0;

        for (const [index, [fullName, exampleStatus, preferredTitle]] of students.entries()) {
            const idNumber = String(9900101 + index);
            const email = `reservation-demo-${idNumber}@example.invalid`;
            if (accounts.some(account => account.idNumber.toLowerCase() === idNumber ||
                account.email.toLowerCase() === email) ||
                reservations.some(record => record.userId === idNumber) ||
                loans.some(record => record.userId === idNumber)) {
                return { success: false, message: 'A demo account ID is already in use. No demo records were added.' };
            }

            // Prefer familiar titles, but use only genuinely available catalog books.
            const wanted = unique.findIndex(book => book.title === preferredTitle);
            const book = unique.splice(wanted >= 0 ? wanted : 0, 1)[0];
            const account: DemoUser = {
                userId: ++userId, idNumber, email, fullName,
                password: 'LibraDemo-2026!', role: 'student', accessLevel: 1, status: 'active'
            };
            newAccounts.push(account);

            let pickupDate = nextPickup;
            let status: ReservationStatus = exampleStatus;
            let createdAt = new Date(now.getTime() - day * 3).toISOString();
            let updatedAt = now.toISOString();
            let loanId: string | undefined;

            if (exampleStatus === 'Expired') {
                // Store as a past confirmed reservation; the actual expiration
                // service will transition it to Expired when records are read.
                status = 'Confirmed';
                pickupDate = yesterday;
                updatedAt = new Date(now.getTime() - day * 2).toISOString();
            }

            if (exampleStatus === 'Collected') {
                const borrowedAt = index === 5
                    ? new Date(now.getTime() - 3 * day)
                    : index === 6
                        ? new Date(now.getTime() - 2 * day)
                        : new Date(now.getTime() - 5 * 60000);
                const dueAt = index === 5
                    ? new Date(now.getTime() - 1.5 * day).toISOString()
                    : index === 6
                        ? new Date(now.getTime() - 6 * 3600000).toISOString()
                        : calculateDueDate(borrowedAt);
                // The two-day overdue sample uses an intentional historical
                // due date, not today's normal issuance policy.
                const loan: Loan = {
                    id: `LOAN-DEMO-${crypto.randomUUID()}`, userId: idNumber,
                    bookId: book.id, borrowedAt: borrowedAt.toISOString(), dueAt,
                    returnedAt: index === 6 ? new Date(now.getTime() - 12 * 3600000).toISOString() : null,
                    paidFine: 0
                };
                newLoans.push(loan);
                loanId = loan.id;
                pickupDate = localDate(borrowedAt);
                createdAt = new Date(borrowedAt.getTime() - day).toISOString();
                updatedAt = borrowedAt.toISOString();
                if (index === 5) demoFine = getOutstandingFine(loan, now);
            }

            newReservations.push({
                id: `RES-DEMO-${crypto.randomUUID()}`, userId: idNumber,
                bookId: book.id, pickupDate, remarks: 'Fictional local demonstration record',
                status, createdAt, updatedAt, ...(loanId ? { loanId } : {})
            });
        }

        const manifest: DemoManifest = {
            version: 1,
            librarySeeded: true,
            manualReadingSeeded: true,
            members: newAccounts.map(({ userId, idNumber, email }) => ({ userId, idNumber, email }))
        };
        const activity = buildDemoLibraryActivity(manifest.members, [...loans, ...newLoans]);
        const manualEntries = buildDemoManualReading(manifest.members).filter(([key]) =>
            !activity.entries.some(([writing]) =>
                writing === key.replace('librasense:manual-reading:', 'librasense:reading-progress:')));
        writeTogether([
            ...activity.entries,
            ...manualEntries,
            [accountsKey, JSON.stringify([...accounts, ...newAccounts])],
            [reservationsKey, JSON.stringify([...reservations, ...newReservations])],
            [loansKey, JSON.stringify([...loans, ...newLoans, ...activity.previousLoans])],
            [demoKey, JSON.stringify(manifest)]
        ]);

        return {
            success: true,
            message: `Eight fictional reservation records added. The overdue loan has 2 overdue days and ₱${demoFine.toFixed(2)} outstanding under the saved policy.`
        };
    } catch (error) {
        return { success: false, message: error instanceof Error ? error.message : 'Unable to add demo records.' };
    }
}

export function removeReservationDemoRecords(actorId: number): DemoResult {
    try {
        if (!canUseDemoRecords() || !isAuthorizedLibraryOperator(actorId)) throw new Error('Unauthorized demo action.');
        const manifest = readManifest();
        if (!manifest) return { success: true, message: 'There are no local reservation demo records to remove.' };
        const accounts = readAccounts();
        // Do not delete anything if a test account's identity has changed.
        for (const member of manifest.members) {
            const matches = accounts.filter(account => account.userId === member.userId ||
                account.idNumber === member.idNumber || account.email === member.email);
            if (matches.length !== 1 || matches[0].userId !== member.userId ||
                matches[0].idNumber !== member.idNumber || matches[0].email !== member.email) {
                throw new Error('A demo account identity has changed. Nothing was removed.');
            }
        }
        const ids = new Set(manifest.members.map(member => member.idNumber));
        const accountIds = new Set(manifest.members.map(member => member.userId));
        const activityKeys: [string, null][] = manifest.members.flatMap(member => [
            ['librasense:reading-progress:' + encodeURIComponent(member.idNumber), null] as [string, null],
            ['librasense:favorites:' + member.idNumber, null] as [string, null],
            ['librasense:manual-reading:' + encodeURIComponent(member.idNumber), null] as [string, null]
        ]);
        writeTogether([
            ...activityKeys,
            [accountsKey, JSON.stringify(accounts.filter(account => !accountIds.has(account.userId)))],
            [reservationsKey, JSON.stringify(getAllReservations(actorId).filter(record => !ids.has(record.userId)))],
            [loansKey, JSON.stringify(getAllLoans().filter(record => !ids.has(record.userId)))],
            [demoKey, null]
        ]);
        return { success: true, message: 'Demo accounts, reservations, loans, reading history and favorites were removed. Other records were kept.' };
    } catch (error) {
        return { success: false, message: error instanceof Error ? error.message : 'Unable to remove demo records.' };
    }
}
