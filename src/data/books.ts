
/* ========================================
   LIBRASENSE SHARED BOOK CATALOG
======================================== */

export type BookStatus =
    | 'Available'
    | 'Reserved'
    | 'Borrowed'
    | 'In Use'
    | 'Online';

export type BookFormat =
    | 'Physical Book'
    | 'E-book';

export interface CatalogVerification {
    signature: string;
    verifiedBy: number;
    verifiedAt: string;
}

export interface Book {
    id: string;
    title: string;
    author: string;
    category: string;
    year: number | null;
    format: BookFormat;
    status: BookStatus;
    callNumber: string;
    shelfLocation: string;
    color: 'blue' | 'green' | 'orange';

    publisher?: string;
    edition?: string;
    isbn?: string;
    catalogVerification?: CatalogVerification | null;
}

/* ========================================
   EDITABLE BOOK INFORMATION
======================================== */

export type BookMetadata = Pick<
    Book,
    'title' | 'author' | 'category' | 'year' |
    'callNumber' | 'shelfLocation' | 'publisher' |
    'edition' | 'isbn' | 'catalogVerification'
>;

interface StoredBookEdit extends BookMetadata {
    id: string;
}

export interface CatalogResult {
    success: boolean;
    message: string;
    book?: Book;
}

export const archiveReasons = [
    'Damaged',
    'Lost',
    'Outdated'
] as const;

export type ArchiveReason =
    (typeof archiveReasons)[number];

export interface ArchivedBookRecord {
    bookId: string;
    archivedAt: string;
    reason?: ArchiveReason;
}

const CATALOG_STORAGE_KEY =
    'librasense:catalog-edits:v1';

const ARCHIVE_STORAGE_KEY =
    'librasense:catalog-archives:v1';

/* ========================================
   BOOK CATEGORIES
======================================== */

export const bookCategories = [
    'BSED – English',
    'BSED – Mathematics',
    'BSED – Filipino',
    'BSED – Science',
    'Marine Science and Biology',
    'Environmental Science',
    'Aquaculture',
    'Fish Processing',
    'Forestry',
    'Animal Science',
    'BSIT (Information Technology)',
    'Marketing',
    'Human Resource Management',
    'Hospitality Management',
    'Fictional Books',
    'Research'
];

/* ========================================
   SAMPLE BOOK HELPER
======================================== */

function physicalBook(
    id: string,
    title: string,
    category: string,
    status: BookStatus = 'Available'
): Book {
    return {
        id,
        title,
        author: 'Not specified',
        category,
        year: null,
        format: 'Physical Book',
        status,
        callNumber: 'Not assigned',
        shelfLocation: 'Not assigned',
        color: 'blue'
    };
}

/* ========================================
   ORIGINAL BOOK RECORDS
======================================== */

const initialBookCatalog: Book[] = [
    {
        id: 'BOOK-001',
        title: 'Introduction to IT',
        author: 'Ana Reyes',
        category: 'BSIT (Information Technology)',
        year: 2023,
        format: 'E-book',
        status: 'Online',
        callNumber: 'QA76.5',
        shelfLocation: 'E-resource',
        color: 'blue'
    },
    {
        id: 'BOOK-002',
        title: 'Research Methods',
        author: 'Maria Santos',
        category: 'Research',
        year: 2024,
        format: 'Physical Book',
        status: 'Available',
        callNumber: 'LB1028.3',
        shelfLocation: 'Section B, Shelf 2',
        color: 'green'
    },
    {
        id: 'BOOK-003',
        title: 'Basic Statistics',
        author: 'R. Mendoza',
        category: 'BSED – Mathematics',
        year: 2021,
        format: 'Physical Book',
        status: 'Reserved',
        callNumber: 'QA276',
        shelfLocation: 'Section C, Shelf 5',
        color: 'orange'
    },

    physicalBook(
        'BOOK-004',
        'Introduction to Programming',
        'BSIT (Information Technology)'
    ),

    physicalBook(
        'BOOK-005',
        'General Biology',
        'BSED – Science'
    ),

    physicalBook(
        'BOOK-006',
        'Academic Writing in English',
        'BSED – English'
    ),

    physicalBook(
        'BOOK-007',
        'English Grammar and Composition',
        'BSED – English',
        'Borrowed'
    ),

    physicalBook(
        'BOOK-008',
        'Introduction to English Literature',
        'BSED – English'
    ),

    physicalBook(
        'BOOK-009',
        'College Algebra',
        'BSED – Mathematics',
        'In Use'
    ),

    physicalBook(
        'BOOK-010',
        'Panitikan ng Pilipinas',
        'BSED – Filipino'
    ),

    physicalBook(
        'BOOK-011',
        'Marine Ecology',
        'Marine Science and Biology'
    ),

    physicalBook(
        'BOOK-012',
        'Ecology and Conservation',
        'Environmental Science',
        'Reserved'
    ),

    physicalBook(
        'BOOK-013',
        'Principles of Aquaculture',
        'Aquaculture'
    ),

    physicalBook(
        'BOOK-014',
        'Fish Processing Technology',
        'Fish Processing'
    ),

    physicalBook(
        'BOOK-015',
        'Introduction to Forestry',
        'Forestry',
        'Borrowed'
    ),

    physicalBook(
        'BOOK-016',
        'Introduction to Animal Science',
        'Animal Science'
    ),

    physicalBook(
        'BOOK-017',
        'Principles of Marketing',
        'Marketing'
    ),

    physicalBook(
        'BOOK-018',
        'Human Resource Development',
        'Human Resource Management'
    ),

    physicalBook(
        'BOOK-019',
        'Introduction to Hospitality',
        'Hospitality Management'
    ),

    physicalBook(
        'BOOK-020',
        'Classic Tales',
        'Fictional Books'
    )
];

/* ========================================
   VALIDATE STORED BOOK INFORMATION
======================================== */

function isValidStoredEdit(
    value: unknown
): value is StoredBookEdit {

    if (
        typeof value !== 'object' ||
        value === null
    ) {
        return false;
    }

    const record =
        value as Partial<StoredBookEdit>;

    return (

        typeof record.id === 'string' &&

        initialBookCatalog.some(
            (book) => book.id === record.id
        ) &&

        typeof record.title === 'string' &&
        record.title.trim().length > 0 &&

        typeof record.author === 'string' &&
        record.author.trim().length > 0 &&

        typeof record.category === 'string' &&
        bookCategories.includes(record.category) &&

        (
            record.year === null ||

            (
                typeof record.year === 'number' &&
                Number.isInteger(record.year) &&
                record.year >= 1 &&
                record.year <= 9999
            )
        ) &&

        typeof record.callNumber === 'string' &&

        typeof record.shelfLocation === 'string' &&

        (record.publisher === undefined || typeof record.publisher === 'string') &&
        (record.edition === undefined || typeof record.edition === 'string') &&
        (record.isbn === undefined || typeof record.isbn === 'string') &&

        (
            record.catalogVerification === undefined ||
            record.catalogVerification === null ||
            (
                typeof record.catalogVerification === 'object' &&
                typeof record.catalogVerification.signature === 'string' &&
                Number.isInteger(record.catalogVerification.verifiedBy) &&
                typeof record.catalogVerification.verifiedAt === 'string' &&
                Number.isFinite(Date.parse(record.catalogVerification.verifiedAt))
            )
        )
    );
}

/* ========================================
   READ SAVED BOOK CHANGES
======================================== */

function readStoredEdits(): StoredBookEdit[] {

    if (typeof window === 'undefined') {
        return [];
    }

    const stored = window.localStorage.getItem(
        CATALOG_STORAGE_KEY
    );

    if (!stored) {
        return [];
    }

    const parsed: unknown = JSON.parse(stored);

    if (
        !Array.isArray(parsed) ||
        !parsed.every(isValidStoredEdit)
    ) {

        throw new Error(
            'Invalid saved catalog records.'
        );
    }

    return parsed;
}

/* ========================================
   APPLY SAVED CHANGES TO ORIGINAL BOOKS
======================================== */

function createCatalog(edits: StoredBookEdit[]): Book[] {
    const editsById = new Map(edits.map((edit) => [edit.id, edit]));

    return initialBookCatalog.map((book) => {
        const edit = editsById.get(book.id);

        if (!edit) return { ...book };

        return {
            ...book,
            title: edit.title,
            author: edit.author,
            category: edit.category,
            year: edit.year,
            callNumber: edit.callNumber,
            shelfLocation: edit.shelfLocation,
            publisher: edit.publisher ?? book.publisher ?? '',
            edition: edit.edition ?? book.edition ?? '',
            isbn: edit.isbn ?? book.isbn ?? '',
            catalogVerification: edit.catalogVerification
        };
    });
}

/* ========================================
   LOAD SHARED CATALOG
======================================== */

function loadInitialCatalog(): Book[] {

    try {

        return createCatalog(
            readStoredEdits()
        );

    } catch {

        return createCatalog([]);
    }
}


/* ========================================
   ARCHIVE STORAGE
======================================== */

function isValidArchivedRecord(
    value: unknown
): value is ArchivedBookRecord {

    if (
        typeof value !== 'object' ||
        value === null
    ) {
        return false;
    }

    const record =
        value as Partial<ArchivedBookRecord>;

    return (

        typeof record.bookId === 'string' &&

        initialBookCatalog.some(
            (book) => book.id === record.bookId
        ) &&

        typeof record.archivedAt === 'string' &&

        Number.isFinite(
            Date.parse(record.archivedAt)
        ) &&

        (
            record.reason === undefined ||

            archiveReasons.includes(record.reason)
        )

    );
}

function readArchivedRecords(): ArchivedBookRecord[] {

    if (typeof window === 'undefined') {
        return [];
    }

    const stored = window.localStorage.getItem(
        ARCHIVE_STORAGE_KEY
    );

    if (!stored) {
        return [];
    }

    const parsed: unknown = JSON.parse(stored);

    if (
        !Array.isArray(parsed) ||
        !parsed.every(isValidArchivedRecord)
    ) {

        throw new Error(
            'Invalid archived book records.'
        );
    }

    return parsed;
}

function loadInitialArchives(): ArchivedBookRecord[] {

    try {

        return readArchivedRecords();

    } catch {

        return [];
    }
}

/* ========================================
   COMPLETE AND ACTIVE CATALOG
======================================== */

let archivedRecords =
    loadInitialArchives();

let allCatalogBooks: Book[] =
    loadInitialCatalog();

export function isBookArchived(
    bookId: string
): boolean {

    return archivedRecords.some(
        (record) => record.bookId === bookId
    );
}

export let bookCatalog: Book[] =
    allCatalogBooks.filter(
        (book) => !isBookArchived(book.id)
    );

/* ========================================
   GET ARCHIVED BOOKS
======================================== */

export function getArchivedBooks() {

    return archivedRecords.flatMap((record) => {

        const book = allCatalogBooks.find(
            (item) => item.id === record.bookId
        );

        return book
            ? [{ ...record, book }]
            : [];

    });
}

/* ========================================
   RECOMMENDED BOOKS
======================================== */

const recommendedBookIds = [
    'BOOK-001',
    'BOOK-002',
    'BOOK-003'
];

export let recommendedBooks =
    bookCatalog.filter(
        (book) =>
            recommendedBookIds.includes(book.id)
    );

/* ========================================
   CATALOG SUBSCRIPTIONS
======================================== */

const catalogListeners =
    new Set<() => void>();

export function subscribeCatalog(
    listener: () => void
): () => void {

    catalogListeners.add(listener);

    return () => {

        catalogListeners.delete(listener);

    };
}

export function getCatalogSnapshot(): Book[] {

    return bookCatalog;
}

/* ========================================
   NOTIFY CATALOG CONSUMERS
======================================== */

function publishCatalog(

    updatedCatalog: Book[],

    updatedArchives:
        ArchivedBookRecord[] = archivedRecords

): void {

    allCatalogBooks = updatedCatalog;

    archivedRecords = updatedArchives;

    bookCatalog = allCatalogBooks.filter(
        (book) => !isBookArchived(book.id)
    );

    recommendedBooks = bookCatalog.filter(
        (book) =>
            recommendedBookIds.includes(book.id)
    );

    catalogListeners.forEach(
        (listener) => listener()
    );
}

/* ========================================
   UPDATE EXISTING BOOK INFORMATION
======================================== */

export function updateBookMetadata(
    bookId: string,
    metadata: BookMetadata
): CatalogResult {
    const originalBook = initialBookCatalog.find((book) => book.id === bookId);

    if (!originalBook) {
        return { success: false, message: 'Book record not found.' };
    }

    try {
        const existingEdits = readStoredEdits();
        const latestCatalog = createCatalog(existingEdits);
        const currentBook = latestCatalog.find((book) => book.id === bookId) ?? originalBook;

        const updatedEdit: StoredBookEdit = {
            id: bookId,
            title: metadata.title.trim(),
            author: metadata.author.trim() || 'Not specified',
            category: metadata.category,
            year: metadata.year,
            callNumber: metadata.callNumber.trim() || 'Not assigned',
            shelfLocation: metadata.shelfLocation.trim() ||
                (originalBook.format === 'E-book' ? 'E-resource' : 'Not assigned'),

            publisher: (metadata.publisher ?? currentBook.publisher ?? '').trim(),
            edition: (metadata.edition ?? currentBook.edition ?? '').trim(),
            isbn: (metadata.isbn ?? currentBook.isbn ?? '').trim(),

            catalogVerification: metadata.catalogVerification === undefined
                ? currentBook.catalogVerification
                : metadata.catalogVerification
        };

        if (!isValidStoredEdit(updatedEdit)) {
            return {
                success: false,
                message: 'Please provide valid book information.'
            };
        }

        // Reject duplicate call numbers assigned to different titles.
        const normalize = (value: string) =>
            value.trim().replace(/\s+/g, ' ').toLowerCase();

        const callNumber = normalize(updatedEdit.callNumber);

        if (callNumber && callNumber !== 'not assigned') {
            const duplicate = latestCatalog.find((book) =>
                book.id !== bookId &&
                normalize(book.callNumber) === callNumber &&
                normalize(book.title) !== normalize(updatedEdit.title)
            );

            if (duplicate) {
                return {
                    success: false,
                    message: `This call number is already assigned to "${duplicate.title}".`
                };
            }
        }

        const updatedEdits = [
            ...existingEdits.filter((edit) => edit.id !== bookId),
            updatedEdit
        ];

        const updatedCatalog = createCatalog(updatedEdits);

        window.localStorage.setItem(
            CATALOG_STORAGE_KEY, JSON.stringify(updatedEdits)
        );

        publishCatalog(updatedCatalog);

        return {
            success: true,
            message: 'Book information updated successfully.',
            book: getBookById(bookId)
        };

    } catch {
        return {
            success: false,
            message: 'Unable to save catalog changes. Please try again.'
        };
    }
}

/* ========================================
   CATALOG FUNCTIONS
======================================== */

export function getBookById(
    id: string
): Book | undefined {

    return allCatalogBooks.find(
        (book) => book.id === id
    );
}

export function getBooksByCategory(
    category: string
): Book[] {

    return bookCatalog.filter(
        (book) => book.category === category
    );
}

export function getAvailableBooks(): Book[] {

    return bookCatalog.filter(
        (book) =>
            book.format === 'Physical Book' &&
            book.status === 'Available'
    );
}

export function getOnlineBooks(): Book[] {

    return bookCatalog.filter(
        (book) =>
            book.format === 'E-book' &&
            book.status === 'Online'
    );
}

/* ========================================
   DYNAMIC BOOK AVAILABILITY
======================================== */

export function getEffectiveBookStatus(

    book: Book,

    reservedBookIds: readonly string[],

    borrowedBookIds: readonly string[] = []

): BookStatus {

    /* Electronic resources */

    if (book.format === 'E-book') {
        return book.status;
    }

    /* Active borrowing takes priority */

    if (borrowedBookIds.includes(book.id)) {
        return 'Borrowed';
    }

    /* Active reservation */

    if (
        book.status === 'Available' &&
        reservedBookIds.includes(book.id)
    ) {
        return 'Reserved';
    }

    /* Original catalog availability */

    return book.status;
}

/* ========================================
   SYNCHRONIZE CATALOG AVAILABILITY
======================================== */

export function applyReservationAvailability(

    books: readonly Book[],

    reservedBookIds: readonly string[],

    borrowedBookIds: readonly string[] = []

): Book[] {

    return books.map((book) => ({

        ...book,

        status: getEffectiveBookStatus(

            book,

            reservedBookIds,

            borrowedBookIds

        )

    }));
}


/* ========================================
   ARCHIVE BOOK AVAILABILITY CHECK
======================================== */

interface ArchiveAvailability {
    reservedBookIds: readonly string[];
    borrowedBookIds: readonly string[];
    loadError: boolean;
}

/* ========================================
   ARCHIVE SINGLE OR MULTIPLE BOOKS
======================================== */

export function archiveBooks(

    bookIds: readonly string[],

    availability: ArchiveAvailability,

    reason: ArchiveReason

): CatalogResult {

    if (!archiveReasons.includes(reason)) {

        return {
            success: false,
            message:
                'Please select a valid reason for archiving.'
        };
    }

    /* Prevent archiving when transaction data
       could not be loaded. */

    if (availability.loadError) {

        return {

            success: false,

            message:
                'Unable to verify active library transactions.'

        };
    }

    const uniqueIds = [...new Set(bookIds)];

    if (uniqueIds.length === 0) {

        return {

            success: false,

            message:
                'Please select at least one book.'

        };
    }

    try {

        const existingArchives =
            readArchivedRecords();

        const latestCatalog =
            createCatalog(readStoredEdits());

        /* Validate every selected book before
           saving any archive records. */

        for (const bookId of uniqueIds) {

            const book = latestCatalog.find(
                (item) => item.id === bookId
            );

            if (!book) {

                return {

                    success: false,

                    message:
                        `Book ${bookId} was not found.`

                };
            }

            if (

                existingArchives.some(
                    (record) =>
                        record.bookId === bookId
                )

            ) {

                return {

                    success: false,

                    message:
                        `"${book.title}" is already archived.`

                };
            }

            const status = getEffectiveBookStatus(

                book,

                availability.reservedBookIds,

                availability.borrowedBookIds

            );

            const hasReservation =
                availability.reservedBookIds
                    .includes(bookId);

            const hasLoan =
                availability.borrowedBookIds
                    .includes(bookId);

            if (

                hasReservation ||
                hasLoan ||
                status !== 'Available'

            ) {

                return {

                    success: false,

                    message:
                        `"${book.title}" cannot be archived while unavailable or connected to an active transaction.`

                };
            }
        }

        /* All selected books are eligible */

        const archivedAt =
            new Date().toISOString();

        const newRecords: ArchivedBookRecord[] =

            uniqueIds.map((bookId) => ({

                bookId,

                archivedAt,

                reason

            }));

        const updatedArchives = [

            ...existingArchives,

            ...newRecords

        ];

        /* Save archive records first */

        window.localStorage.setItem(

            ARCHIVE_STORAGE_KEY,

            JSON.stringify(updatedArchives)

        );

        /* Refresh the shared catalog */

        publishCatalog(
            latestCatalog,
            updatedArchives
        );

        return {

            success: true,

            message:

                uniqueIds.length === 1

                    ? 'Book archived successfully.'

                    : `${uniqueIds.length} books archived successfully.`

        };

    } catch {

        return {

            success: false,

            message:
                'Unable to archive the selected books. Please try again.'

        };
    }
}


/* ========================================
   RESTORE ARCHIVED BOOK
======================================== */

export function restoreBook(
    bookId: string
): CatalogResult {

    try {

        const existingArchives =
            readArchivedRecords();

        const latestCatalog =
            createCatalog(readStoredEdits());

        const book = latestCatalog.find(
            (item) => item.id === bookId
        );

        if (!book) {
            return {
                success: false,
                message: 'Book record not found.'
            };
        }

        const archived = existingArchives.some(
            (record) => record.bookId === bookId
        );

        if (!archived) {
            return {
                success: false,
                message: 'This book is not archived.'
            };
        }

        const updatedArchives =
            existingArchives.filter(
                (record) => record.bookId !== bookId
            );

        /* Save updated archive records */

        window.localStorage.setItem(
            ARCHIVE_STORAGE_KEY,
            JSON.stringify(updatedArchives)
        );

        /* Restore the shared active catalog */

        publishCatalog(
            latestCatalog,
            updatedArchives
        );

        return {
            success: true,
            message:
                `"${book.title}" restored successfully.`,
            book: getBookById(bookId)
        };

    } catch {

        return {
            success: false,
            message:
                'Unable to restore the book. Please try again.'
        };
    }
}
