import {
    getArchivedBooks,
    getCatalogSnapshot
} from '../data/books';

import { getEBookById } from '../data/ebooks';
import { getLevelOneAccounts } from './auth.service';
import type { User } from '../types/user';

/* ========================================
   E-RESOURCES AND ACCOUNT OVERSIGHT
======================================== */

export type OversightStatus =
    | 'Published'
    | 'Unpublished'
    | 'Active'
    | 'Pending'
    | 'Inactive'
    | 'Rejected';

export interface OversightRecord {
    id: string;
    item: string;
    category: string;
    access: string;
    status: OversightStatus;
}

const accountRoles: Record<User['role'], string> = {
    student: 'Student',
    faculty: 'Faculty',
    staff: 'Staff',
    librarian: 'Librarian',
    library_staff: 'Library Staff',
    head_librarian: 'Head Librarian'
};

const accountStatuses: Record<User['status'], OversightStatus> = {
    active: 'Active',
    pending: 'Pending',
    deactivated: 'Inactive',
    rejected: 'Rejected'
};

export interface EResourcesOverview {
    resources: OversightRecord[];
    accounts: OversightRecord[];
    published: number;
    unpublished: number;
    pending: number;
}

/* ========================================
   READ-ONLY OVERSIGHT DATA
======================================== */

export function getEResourcesOverview(
    user: User,
    catalog = getCatalogSnapshot()
): EResourcesOverview {

    if (
        user.role !== 'head_librarian' ||
        user.accessLevel !== 3 ||
        user.status !== 'active'
    ) {
        throw new Error('Unauthorized access to resource oversight.');
    }

    const archived = getArchivedBooks()
        .filter((record) => record.book.format === 'E-book');

    const archivedIds = new Set(
        archived.map((record) => record.bookId)
    );

    const resources: OversightRecord[] = catalog
        .filter((book) =>
            book.format === 'E-book' &&
            !archivedIds.has(book.id)
        )
        .map((book) => {
            const ebook = getEBookById(book.id);
            const published = Boolean(ebook?.pages.length);

            return {
                id: book.id,
                item: book.title,
                category: book.category,
                access: published ? 'Online Only' : 'Unavailable',
                status: published ? 'Published' : 'Unpublished'
            };
        });

    for (const record of archived) {
        resources.push({
            id: record.bookId,
            item: record.book.title,
            category: record.book.category,
            access: 'Unavailable',
            status: 'Unpublished'
        });
    }

    const accounts: OversightRecord[] = getLevelOneAccounts(user.userId)
        .map((account) => ({
            id: account.idNumber,
            item: account.fullName,
            category: accountRoles[account.role],
            access: account.status === 'active'
                ? 'Online Access'
                : account.status === 'pending'
                    ? 'Pending Review'
                    : 'Unavailable',
            status: accountStatuses[account.status]
        }));

    resources.sort((first, second) => first.item.localeCompare(second.item));
    accounts.sort((first, second) => first.item.localeCompare(second.item));

    return {
        resources,
        accounts,
        published: resources.filter((item) => item.status === 'Published').length,
        unpublished: resources.filter((item) => item.status === 'Unpublished').length,
        pending: accounts.filter((item) => item.status === 'Pending').length
    };
}