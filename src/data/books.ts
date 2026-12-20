import { getUnavailableCopyCount } from '../services/loan.service';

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
    additionalSubjects?: string[];
    year: number | null;
    format: BookFormat;
    status: BookStatus;
    callNumber: string;
    shelfLocation: string;
    color: 'blue' | 'green' | 'orange';

    publisher?: string;
    edition?: string;
    isbn?: string;
    totalCopies?: number;
    catalogVerification?: CatalogVerification | null;
    description?: string;
    fileName?: string;
    coverFileName?: string;
    views?: number;
    uploadDate?: string;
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
   'Filipiniana',
    'Fiction and Novels',
    'E-Book',
    'Reference Materials'
];

// Additional academic subjects are independent of the primary circulation category.
export const additionalSubjectCategories: string[] = bookCategories.filter(
    (category) => !['E-Book', 'Filipiniana', 'Fiction and Novels', 'Reference Materials'].includes(category)
);

export function getBookSubjects(book: Pick<Book, 'category' | 'additionalSubjects'>): string[] {
    return [...new Set([
        book.category,
        ...(book.additionalSubjects ?? []).filter(
            (subject) => additionalSubjectCategories.includes(subject)
        )
    ])];
}

export function bookMatchesCategory(book: Pick<Book, 'category' | 'additionalSubjects'>, category: string): boolean {
    return getBookSubjects(book).includes(category);
}


/* ========================================
   ORIGINAL BOOK RECORDS
======================================== */

const initialBookCatalog: Book[] = [
        // FILIPINIANA
    {
        id: 'BOOK-FIL-001',
        title: 'Noli Me Tangere',
        author: 'Jose Rizal',
        publisher: 'Berliner Buchdruckerei-Actien-Gesellschaft',
        edition: 'First Edition',
        isbn: 'Not applicable',
        category: 'Filipiniana',
        year: 1887,
        format: 'Physical Book',
        totalCopies: 4,
        status: 'Available',
        callNumber: 'FIL-001',
        shelfLocation: 'Filipiniana Section',
        color: 'blue'
    },
    {
        id: 'BOOK-FIL-002',
        title: 'El Filibusterismo',
        author: 'Jose Rizal',
        publisher: 'F. Meyer-Van Loo',
        edition: 'First Edition',
        isbn: 'Not applicable',
        category: 'Filipiniana',
        year: 1891,
        format: 'Physical Book',
        totalCopies: 3,
        status: 'Available',
        callNumber: 'FIL-002',
        shelfLocation: 'Filipiniana Section',
        color: 'green'
    },
    {
        id: 'BOOK-FIL-003',
        title: 'The Philippines a Century Hence',
        author: 'Jose Rizal',
        publisher: 'Not verified',
        edition: 'Not verified',
        isbn: 'Not applicable',
        category: 'Filipiniana',
        year: 1912,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'FIL-003',
        shelfLocation: 'Filipiniana Section',
        color: 'orange'
    },

    // FICTION AND NOVELS
    {
        id: 'BOOK-FIC-001',
        title: 'Pride and Prejudice',
        author: 'Jane Austen',
        publisher: 'T. Egerton',
        edition: 'First Edition',
        isbn: 'Not applicable',
        category: 'Fiction and Novels',
        year: 1813,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Available',
        callNumber: 'FIC-001',
        shelfLocation: 'Fiction Section',
        color: 'blue'
    },
    {
        id: 'BOOK-FIC-002',
        title: 'The Little Prince',
        author: 'Antoine de Saint-Exupery',
        publisher: 'Reynal & Hitchcock',
        edition: 'First Edition',
        isbn: 'Not applicable',
        category: 'Fiction and Novels',
        year: 1943,
        format: 'Physical Book',
        totalCopies: 3,
        status: 'Available',
        callNumber: 'FIC-002',
        shelfLocation: 'Fiction Section',
        color: 'orange'
    },
    {
        id: 'BOOK-FIC-003',
        title: 'Little Women',
        author: 'Louisa May Alcott',
        publisher: 'Roberts Brothers',
        edition: 'First Edition',
        isbn: 'Not applicable',
        category: 'Fiction and Novels',
        year: 1868,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Available',
        callNumber: 'FIC-003',
        shelfLocation: 'Fiction Section',
        color: 'green'
    },

    // E-BOOKS
    {
        id: 'BOOK-EB-001',
        title: "Alice's Adventures in Wonderland",
        author: 'Lewis Carroll',
        publisher: 'Not verified',
        edition: 'Digital edition (unverified)',
        isbn: 'Not verified',
        category: 'E-Book',
        year: 1865,
        format: 'E-book',
        status: 'Online',
        callNumber: 'EB-001',
        shelfLocation: 'E-resource',
        color: 'blue'
    },
    {
        id: 'BOOK-EB-002',
        title: 'The Time Machine',
        author: 'H. G. Wells',
        publisher: 'Not verified',
        edition: 'Digital edition (unverified)',
        isbn: 'Not verified',
        category: 'E-Book',
        year: 1895,
        format: 'E-book',
        status: 'Online',
        callNumber: 'EB-002',
        shelfLocation: 'E-resource',
        color: 'green'
    },
    {
        id: 'BOOK-EB-003',
        title: 'The Adventures of Sherlock Holmes',
        author: 'Arthur Conan Doyle',
        publisher: 'Not verified',
        edition: 'Digital edition (unverified)',
        isbn: 'Not verified',
        category: 'E-Book',
        year: 1892,
        format: 'E-book',
        status: 'Online',
        callNumber: 'EB-003',
        shelfLocation: 'E-resource',
        color: 'orange'
    },

    // REFERENCE MATERIALS
    {
        id: 'BOOK-REF-001',
        title: 'Oxford English Dictionary',
        author: 'Oxford University Press',
        publisher: 'Oxford University Press',
        edition: 'Second Edition (1989; verify copy)',
        isbn: 'Not verified',
        category: 'Reference Materials',
        year: 1989,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'REF-001',
        shelfLocation: 'Reference Section',
        color: 'blue'
    },
    {
        id: 'BOOK-REF-002',
        title: 'Encyclopaedia Britannica',
        author: 'Encyclopaedia Britannica',
        publisher: 'Encyclopaedia Britannica, Inc.',
        edition: 'Not verified',
        isbn: 'Not verified',
        category: 'Reference Materials',
        year: 2010,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'REF-002',
        shelfLocation: 'Reference Section',
        color: 'green'
    },
    {
        id: 'BOOK-REF-003',
        title: 'World Atlas',
        author: 'National Geographic',
        publisher: 'National Geographic (unverified)',
        edition: 'Not verified',
        isbn: 'Not verified',
        category: 'Reference Materials',
        year: 2023,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Available',
        callNumber: 'REF-003',
        shelfLocation: 'Reference Section',
        color: 'orange'
    },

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
        color: 'blue',
        publisher: 'Rex Book Store',
        edition: '2nd Edition',
        isbn: '978-971-23-9001-1'
    },
    {
        id: 'BOOK-002',
        title: 'Research Methods',
        author: 'Maria Santos',
        category: 'Research',
        year: 2024,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'LB1028.3',
        shelfLocation: 'Section B, Shelf 2',
        color: 'green',
        publisher: 'C&E Publishing',
        edition: '3rd Edition',
        isbn: '978-971-98-1102-2'
    },
    {
        id: 'BOOK-003',
        title: 'Basic Statistics',
        author: 'R. Mendoza',
        category: 'BSED – Mathematics',
        year: 2021,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Reserved',
        callNumber: 'QA276',
        shelfLocation: 'Section C, Shelf 5',
        color: 'orange',
        publisher: 'Phoenix Publishing House',
        edition: '4th Edition',
        isbn: '978-971-06-4103-3'
    },
    {
        id: 'BOOK-004',
        title: 'Introduction to Programming',
        author: 'Juan Dela Cruz',
        category: 'BSIT (Information Technology)',
        year: 2024,
        format: 'Physical Book',
        totalCopies: 3,
        status: 'Available',
        callNumber: 'QA76.6',
        shelfLocation: 'Section A, Shelf 1',
        color: 'blue',
        publisher: 'Rex Book Store',
        edition: '3rd Edition',
        isbn: '978-971-23-9876-5'
    },
    {
        id: 'BOOK-005',
        title: 'General Biology',
        author: 'Dr. Elena Navarro',
        category: 'BSED – Science',
        year: 2023,
        format: 'Physical Book',
        totalCopies: 5,
        status: 'Available',
        callNumber: 'QH308.2',
        shelfLocation: 'Section B, Shelf 3',
        color: 'green',
        publisher: 'C&E Publishing',
        edition: '2nd Edition',
        isbn: '978-971-98-1234-0'
    },
    {
        id: 'BOOK-006',
        title: 'Academic Writing in English',
        author: 'Clarissa Bautista',
        category: 'BSED – English',
        year: 2022,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'PE1408',
        shelfLocation: 'Section B, Shelf 1',
        color: 'blue',
        publisher: 'Lorimar Publishing',
        edition: '1st Edition',
        isbn: '978-621-8035-11-2'
    },
    {
        id: 'BOOK-007',
        title: 'English Grammar and Composition',
        author: 'Prof. Ramon Villanueva',
        category: 'BSED – English',
        year: 2021,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Borrowed',
        callNumber: 'PE1112',
        shelfLocation: 'Section B, Shelf 1',
        color: 'orange',
        publisher: 'Phoenix Publishing House',
        edition: '4th Edition',
        isbn: '978-971-06-4421-8'
    },
    {
        id: 'BOOK-008',
        title: 'Introduction to English Literature',
        author: 'Teresa Magbanua',
        category: 'BSED – English',
        year: 2023,
        format: 'Physical Book',
        totalCopies: 3,
        status: 'Available',
        callNumber: 'PR85',
        shelfLocation: 'Section B, Shelf 2',
        color: 'green',
        publisher: 'Anvil Publishing',
        edition: '2nd Edition',
        isbn: '978-971-27-3519-4'
    },
    {
        id: 'BOOK-009',
        title: 'College Algebra',
        author: 'Engr. Mark Anthony Lim',
        category: 'BSED – Mathematics',
        year: 2022,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'In Use',
        callNumber: 'QA154.3',
        shelfLocation: 'Section C, Shelf 4',
        color: 'orange',
        publisher: 'C&E Publishing',
        edition: '5th Edition',
        isbn: '978-971-98-1890-8'
    },
    {
        id: 'BOOK-010',
        title: 'Panitikan ng Pilipinas',
        author: 'Dr. Josefa Mercado',
        category: 'BSED – Filipino',
        year: 2023,
        format: 'Physical Book',
        totalCopies: 4,
        status: 'Available',
        callNumber: 'PL6058',
        shelfLocation: 'Section B, Shelf 4',
        color: 'blue',
        publisher: 'Rex Book Store',
        edition: '3rd Edition',
        isbn: '978-971-23-8812-4'
    },
    {
        id: 'BOOK-011',
        title: 'Marine Ecology',
        author: 'Dr. Roberto Alcantara',
        category: 'Marine Science and Biology',
        year: 2024,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Available',
        callNumber: 'QH541.5.S3',
        shelfLocation: 'Section D, Shelf 1',
        color: 'green',
        publisher: 'UP Press',
        edition: '2nd Edition',
        isbn: '978-971-542-910-3'
    },
    {
        id: 'BOOK-012',
        title: 'Ecology and Conservation',
        author: 'Lourdes Pangilinan',
        category: 'Environmental Science',
        year: 2022,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Reserved',
        callNumber: 'QH541',
        shelfLocation: 'Section D, Shelf 2',
        color: 'orange',
        publisher: 'C&E Publishing',
        edition: '1st Edition',
        isbn: '978-971-98-1655-3'
    },
    {
        id: 'BOOK-013',
        title: 'Principles of Aquaculture',
        author: 'Dr. Danilo Soriano',
        category: 'Aquaculture',
        year: 2023,
        format: 'Physical Book',
        totalCopies: 3,
        status: 'Available',
        callNumber: 'SH135',
        shelfLocation: 'Section D, Shelf 3',
        color: 'blue',
        publisher: 'SEAFDEC / AQD',
        edition: '3rd Edition',
        isbn: '978-971-8511-94-7'
    },
    {
        id: 'BOOK-014',
        title: 'Fish Processing Technology',
        author: 'Marisol Evangelista',
        category: 'Fish Processing',
        year: 2021,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'SH335',
        shelfLocation: 'Section D, Shelf 4',
        color: 'green',
        publisher: 'Rex Book Store',
        edition: '2nd Edition',
        isbn: '978-971-23-7741-8'
    },
    {
        id: 'BOOK-015',
        title: 'Introduction to Forestry',
        author: 'For. Gregorio Dizon',
        category: 'Forestry',
        year: 2020,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Borrowed',
        callNumber: 'SD373',
        shelfLocation: 'Section E, Shelf 1',
        color: 'orange',
        publisher: 'UPLB Forestry Press',
        edition: '2nd Edition',
        isbn: '978-971-547-312-9'
    },
    {
        id: 'BOOK-016',
        title: 'Introduction to Animal Science',
        author: 'Dr. Hector Macaraeg',
        category: 'Animal Science',
        year: 2023,
        format: 'Physical Book',
        totalCopies: 4,
        status: 'Available',
        callNumber: 'SF61',
        shelfLocation: 'Section E, Shelf 2',
        color: 'blue',
        publisher: 'C&E Publishing',
        edition: '4th Edition',
        isbn: '978-971-98-2011-6'
    },
    {
        id: 'BOOK-017',
        title: 'Principles of Marketing',
        author: 'Camille Go-Tan',
        category: 'Marketing',
        year: 2024,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'HF5415',
        shelfLocation: 'Section F, Shelf 1',
        color: 'green',
        publisher: 'Pearson Education',
        edition: '18th Edition',
        isbn: '978-0-13-576659-0'
    },
    {
        id: 'BOOK-018',
        title: 'Human Resource Development',
        author: 'Patricia Tolentino',
        category: 'Human Resource Management',
        year: 2022,
        format: 'Physical Book',
        totalCopies: 3,
        status: 'Available',
        callNumber: 'HF5549',
        shelfLocation: 'Section F, Shelf 2',
        color: 'blue',
        publisher: 'McGraw-Hill',
        edition: '3rd Edition',
        isbn: '978-1-26-057012-4'
    },
    {
        id: 'BOOK-019',
        title: 'Introduction to Hospitality',
        author: 'Chef Rafael Ocampo',
        category: 'Hospitality Management',
        year: 2023,
        format: 'Physical Book',
        totalCopies: 2,
        status: 'Available',
        callNumber: 'TX911',
        shelfLocation: 'Section F, Shelf 3',
        color: 'green',
        publisher: 'Rex Book Store',
        edition: '2nd Edition',
        isbn: '978-971-23-9102-5'
    },
    {
        id: 'BOOK-020',
        title: 'Classic Tales',
        author: 'Nick Joaquin',
        category: 'Fictional Books',
        year: 2019,
        format: 'Physical Book',
        totalCopies: 1,
        status: 'Available',
        callNumber: 'PR9550.9',
        shelfLocation: 'Section G, Shelf 1',
        color: 'blue',
        publisher: 'Anvil Publishing',
        edition: '1st Edition',
        isbn: '978-971-27-2844-8'
    }
];

/* ========================================
   VALIDATE STORED BOOK INFORMATION
======================================== */

// Newly added records are stored separately from edits to the original catalog.
const ADDED_BOOKS_KEY = 'librasense:catalog-added:v1';

function isAddedBook(value: unknown): value is Book {
    if (typeof value !== 'object' || value === null) return false;
    const book = value as Partial<Book>;
    return typeof book.id === 'string' && book.id.startsWith('BOOK-NEW-') &&
        typeof book.title === 'string' && !!book.title.trim() &&
        typeof book.author === 'string' && !!book.author.trim() &&
        typeof book.category === 'string' && !!book.category &&
        (book.additionalSubjects === undefined ||
            (Array.isArray(book.additionalSubjects) &&
                book.additionalSubjects.every((subject) =>
                    typeof subject === 'string' &&
                    additionalSubjectCategories.includes(subject)
                ) &&
                new Set(book.additionalSubjects).size === book.additionalSubjects.length
            )) &&
        (book.year === null || (typeof book.year === 'number' &&
            Number.isInteger(book.year) && book.year >= 1 &&
            book.year <= 9999)) &&
        (book.format === 'Physical Book' || book.format === 'E-book') &&
        (book.status === 'Available' || book.status === 'Online') &&
        typeof book.callNumber === 'string' &&
        typeof book.shelfLocation === 'string' &&
        (book.color === 'blue' || book.color === 'green' || book.color === 'orange') &&
        [book.publisher, book.edition, book.isbn, book.description,
            book.fileName, book.coverFileName, book.uploadDate].every(
            (field) => field === undefined || typeof field === 'string') &&
        (book.views === undefined || (typeof book.views === 'number' &&
            Number.isFinite(book.views) && book.views >= 0));
}

function readAddedBooks(): Book[] {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(ADDED_BOOKS_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data) || !data.every(isAddedBook) ||
        new Set(data.map((book) => book.id)).size !== data.length) {
        throw new Error('Invalid saved added books.');
    }
    return data;
}

function loadAddedBooks(): Book[] {
    try { return readAddedBooks(); } catch { return []; }
}

let addedBooks = loadAddedBooks();

function getBaseCatalog(): Book[] {
    return [...initialBookCatalog, ...addedBooks];
}

export function addCatalogBook(book: Book): CatalogResult {
    try {
        const saved = readAddedBooks();
        const existingEdits = readStoredEdits();
        const existing = createCatalog(existingEdits, [...initialBookCatalog, ...saved]);

        if (!isAddedBook(book) || !bookCategories.includes(book.category) ||
            (book.format === 'E-book' && (book.status !== 'Online' || !book.fileName)) ||
            (book.format === 'Physical Book' && book.status !== 'Available')) {
            return { success: false, message: 'Please provide valid book details.' };
        }

        if (existing.some((item) => item.id === book.id)) {
            return { success: false, message: 'This Book ID already exists.' };
        }

        const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
        const call = normalize(book.callNumber);
        if (call && call !== 'not assigned' && existing.some((item) =>
            normalize(item.callNumber) === call &&
            normalize(item.title) !== normalize(book.title))) {
            return { success: false, message: 'This call number is already assigned to another title.' };
        }

        const next = [...saved, book];
        const updated = createCatalog(existingEdits, [...initialBookCatalog, ...next]);
        window.localStorage.setItem(ADDED_BOOKS_KEY, JSON.stringify(next));
        addedBooks = next;
        publishCatalog(updated);
        return { success: true, message: 'Book added successfully.', book };
    } catch {
        return { success: false, message: 'Unable to save the book. Check browser storage and try again.' };
    }
}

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

        getBaseCatalog().some(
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

function createCatalog(edits: StoredBookEdit[], base: Book[] = getBaseCatalog()): Book[] {
    const editsById = new Map(edits.map((edit) => [edit.id, edit]));

    return base.map((book) => {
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

        getBaseCatalog().some(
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
    const originalBook = getBaseCatalog().find((book) => book.id === bookId);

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
        (book) => bookMatchesCategory(book, category)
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

export function getUsableCopyCount(book: Pick<Book, 'id' | 'format' | 'totalCopies'>): number {
    if (book.format !== 'Physical Book') return 0;
    const total = Number.isInteger(book.totalCopies) && (book.totalCopies ?? 0) > 0
        ? book.totalCopies! : 1;
    try {
        return Math.max(0, total - getUnavailableCopyCount(book.id));
    } catch {
        // Unreadable condition records must not make a copy appear available.
        return 0;
    }
}

export function getEffectiveBookStatus(

    book: Book,

    reservedBookIds: readonly string[],

    borrowedBookIds: readonly string[] = []

): BookStatus {

    if (book.format === 'E-book') {
        return book.status;
    }

    if (getUsableCopyCount(book) === 0) return 'In Use';

    if (borrowedBookIds.includes(book.id)) {
        return 'Borrowed';
    }

    if (
        book.status === 'Available' &&
        reservedBookIds.includes(book.id)
    ) {
        return 'Reserved';
    }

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
                (status !== 'Available' && !(book.format === 'E-book' && status === 'Online'))

            ) {

                return {

                    success: false,

                    message:
                        `"${book.title}" cannot be archived while unavailable or connected to an active transaction.`

                };
            }
        }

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

        window.localStorage.setItem(

            ARCHIVE_STORAGE_KEY,

            JSON.stringify(updatedArchives)

        );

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

export interface ArchiveRequest {
    id: string;
    bookIds: string[];
    bookTitles: string[];
    reason: ArchiveReason;
    requestedBy: string;
    requestedAt: string;
    status: 'Pending' | 'Approved' | 'Rejected';
    reviewedAt?: string;
}

export interface StaffNotificationRecord {
    id: string;
    recipientRole: 'librarian' | 'head_librarian';
    title: string;
    message: string;
    createdAt: string;
    bookId?: string;
    relatedPage?: string;
}

const ARCHIVE_REQUESTS_KEY =
    'librasense:archive-requests:v1';

const STAFF_NOTIFICATIONS_KEY =
    'librasense:staff-notifications:v1';

export function getArchiveRequests(): ArchiveRequest[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(ARCHIVE_REQUESTS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function getPendingArchiveRequests(): ArchiveRequest[] {
    return getArchiveRequests().filter((req) => req.status === 'Pending');
}

export function isBookPendingArchive(bookId: string): boolean {
    return getPendingArchiveRequests().some((req) =>
        req.bookIds.includes(bookId)
    );
}

export function getStaffNotifications(
    role?: 'librarian' | 'head_librarian'
): StaffNotificationRecord[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(STAFF_NOTIFICATIONS_KEY);
        if (!raw) return [];
        const parsed: StaffNotificationRecord[] = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return role
            ? parsed.filter((item) => item.recipientRole === role)
            : parsed;
    } catch {
        return [];
    }
}

function pushStaffNotification(
    entry: Omit<StaffNotificationRecord, 'id' | 'createdAt'>
): void {
    if (typeof window === 'undefined') return;
    const existing = getStaffNotifications();
    const newItem: StaffNotificationRecord = {
        ...entry,
        id: `staff-notif:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString()
    };
    window.localStorage.setItem(
        STAFF_NOTIFICATIONS_KEY,
        JSON.stringify([newItem, ...existing])
    );
}

export function requestArchiveBooks(
    bookIds: readonly string[],
    availability: ArchiveAvailability,
    reason: ArchiveReason,
    requestedBy = 'Librarian'
): CatalogResult {
    if (!archiveReasons.includes(reason)) {
        return {
            success: false,
            message: 'Please select a valid reason for archiving.'
        };
    }

    if (availability.loadError) {
        return {
            success: false,
            message: 'Unable to verify active library transactions.'
        };
    }

    const uniqueIds = [...new Set(bookIds)];

    if (uniqueIds.length === 0) {
        return {
            success: false,
            message: 'Please select at least one book.'
        };
    }

    const existingArchives = readArchivedRecords();
    const pendingRequests = getPendingArchiveRequests();
    const latestCatalog = createCatalog(readStoredEdits());
    const titles: string[] = [];

    for (const bookId of uniqueIds) {
        const book = latestCatalog.find((item) => item.id === bookId);

        if (!book) {
            return {
                success: false,
                message: `Book ${bookId} was not found.`
            };
        }

        if (existingArchives.some((record) => record.bookId === bookId)) {
            return {
                success: false,
                message: `"${book.title}" is already archived.`
            };
        }

        if (pendingRequests.some((req) => req.bookIds.includes(bookId))) {
            return {
                success: false,
                message: `"${book.title}" already has a pending archive request awaiting Head Librarian approval.`
            };
        }

        const status = getEffectiveBookStatus(
            book,
            availability.reservedBookIds,
            availability.borrowedBookIds
        );

        if (
            availability.reservedBookIds.includes(bookId) ||
            availability.borrowedBookIds.includes(bookId) ||
            (status !== 'Available' && !(book.format === 'E-book' && status === 'Online'))
        ) {
            return {
                success: false,
                message: `"${book.title}" cannot be archived while unavailable or connected to an active transaction.`
            };
        }

        titles.push(book.title);
    }

    const newRequest: ArchiveRequest = {
        id: `arch-req:${Date.now()}`,
        bookIds: uniqueIds,
        bookTitles: titles,
        reason,
        requestedBy,
        requestedAt: new Date().toISOString(),
        status: 'Pending'
    };

    const allRequests = getArchiveRequests();
    window.localStorage.setItem(
        ARCHIVE_REQUESTS_KEY,
        JSON.stringify([newRequest, ...allRequests])
    );

    const summaryTitle =
        titles.length === 1
            ? `"${titles[0]}"`
            : `${titles.length} books (${titles.join(', ')})`;

    pushStaffNotification({
        recipientRole: 'head_librarian',
        title: 'Archive Approval Requested',
        message: `${requestedBy} requested to archive ${summaryTitle} (Reason: ${reason}).`,
        bookId: uniqueIds[0],
        relatedPage: 'Staff & Users'
    });

    catalogListeners.forEach((listener) => listener());

    return {
        success: true,
        message:
            uniqueIds.length === 1
                ? `Archive request for "${titles[0]}" sent to the Head Librarian for approval. The book remains active until approved.`
                : `Archive request for ${uniqueIds.length} books sent to the Head Librarian for approval.`
    };
}

export function approveArchiveRequest(
    requestId: string
): CatalogResult {
    const allRequests = getArchiveRequests();
    const target = allRequests.find((req) => req.id === requestId);

    if (!target || target.status !== 'Pending') {
        return {
            success: false,
            message: 'Pending archive request not found.'
        };
    }

    try {
        const existingArchives = readArchivedRecords();
        const latestCatalog = createCatalog(readStoredEdits());
        const archivedAt = new Date().toISOString();

        const newRecords: ArchivedBookRecord[] = target.bookIds
            .filter(
                (bookId) =>
                    !existingArchives.some((rec) => rec.bookId === bookId)
            )
            .map((bookId) => ({
                bookId,
                archivedAt,
                reason: target.reason
            }));

        const updatedArchives = [...existingArchives, ...newRecords];

        window.localStorage.setItem(
            ARCHIVE_STORAGE_KEY,
            JSON.stringify(updatedArchives)
        );

        const updatedRequests = allRequests.map((req) =>
            req.id === requestId
                ? {
                      ...req,
                      status: 'Approved' as const,
                      reviewedAt: archivedAt
                  }
                : req
        );

        window.localStorage.setItem(
            ARCHIVE_REQUESTS_KEY,
            JSON.stringify(updatedRequests)
        );

        const summaryTitle =
            target.bookTitles.length === 1
                ? `"${target.bookTitles[0]}"`
                : `${target.bookTitles.length} books (${target.bookTitles.join(', ')})`;

        pushStaffNotification({
            recipientRole: 'librarian',
            title: 'Archive Request Approved',
            message: `Head Librarian approved your archive request for ${summaryTitle}. The book is now archived.`,
            bookId: target.bookIds[0],
            relatedPage: 'Books'
        });

        publishCatalog(latestCatalog, updatedArchives);

        return {
            success: true,
            message: `Approved archive request for ${summaryTitle}. The Librarian has been notified.`
        };
    } catch {
        return {
            success: false,
            message: 'Unable to approve the archive request. Please try again.'
        };
    }
}

export function rejectArchiveRequest(
    requestId: string
): CatalogResult {
    const allRequests = getArchiveRequests();
    const target = allRequests.find((req) => req.id === requestId);

    if (!target || target.status !== 'Pending') {
        return {
            success: false,
            message: 'Pending archive request not found.'
        };
    }

    const reviewedAt = new Date().toISOString();

    const updatedRequests = allRequests.map((req) =>
        req.id === requestId
            ? {
                  ...req,
                  status: 'Rejected' as const,
                  reviewedAt
              }
            : req
    );

    window.localStorage.setItem(
        ARCHIVE_REQUESTS_KEY,
        JSON.stringify(updatedRequests)
    );

    const summaryTitle =
        target.bookTitles.length === 1
            ? `"${target.bookTitles[0]}"`
            : `${target.bookTitles.length} books (${target.bookTitles.join(', ')})`;

    pushStaffNotification({
        recipientRole: 'librarian',
        title: 'Archive Request Rejected',
        message: `Head Librarian declined your request to archive ${summaryTitle}. The book remains active in the catalog.`,
        bookId: target.bookIds[0],
        relatedPage: 'Books'
    });

    catalogListeners.forEach((listener) => listener());

    return {
        success: true,
        message: `Rejected archive request for ${summaryTitle}. The Librarian has been notified.`
    };
}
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

        window.localStorage.setItem(
            ARCHIVE_STORAGE_KEY,
            JSON.stringify(updatedArchives)
        );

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
