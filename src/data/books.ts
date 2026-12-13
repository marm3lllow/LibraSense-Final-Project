
/* ========================================
   LIBRASENSE SHARED MOCK BOOK CATALOG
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
}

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
   BOOK RECORDS
======================================== */

export const bookCatalog: Book[] = [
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
   RECOMMENDED BOOKS
======================================== */

const recommendedBookIds = [
    'BOOK-001',
    'BOOK-002',
    'BOOK-003'
];

export const recommendedBooks = bookCatalog.filter(
    (book) => recommendedBookIds.includes(book.id)
);

/* ========================================
   CATALOG FUNCTIONS
======================================== */

export function getBookById(
    id: string
): Book | undefined {
    return bookCatalog.find(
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
