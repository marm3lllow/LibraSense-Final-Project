
/* ========================================
   LIBRASENSE READING TYPES
======================================== */

export interface EBookPage {
    title: string;
    paragraphs: string[];
}

export interface EBook {
    bookId: string;
    pages: EBookPage[];
}

/* ========================================
   USER READING PROGRESS
======================================== */

export interface ReadingProgress {
    userId: string;
    bookId: string;

    lastPage: number;
    totalPages: number;

    startedAt: string;
    lastReadAt: string;

    completed: boolean;
}
