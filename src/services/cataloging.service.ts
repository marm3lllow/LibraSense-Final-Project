import {
    bookCatalog, bookCategories, getBookById,
    isBookArchived, updateBookMetadata
} from '../data/books';

import type {
    Book, BookMetadata, CatalogResult
} from '../data/books';

import {
    isAuthorizedLibrarian,
    isAuthorizedLibraryOperator
} from './auth.service';

export type CatalogStatus =
    'Cataloged' | 'Needs Review' | 'Uncataloged';

export interface CatalogDraft {
    title: string;
    author: string;
    publisher: string;
    edition: string;
    isbn: string;
    category: string;
    year: string;
    callNumber: string;
    shelfLocation: string;
}

// Normalize metadata
function normalizeText(value: string): string {
    return value.trim().replace(/\s+/g, ' ');
}

function normalizeISBN(value: string): string {
    return value.replace(/[\s-]/g, '').toUpperCase();
}

function isMissing(value?: string): boolean {
    return !value?.trim() ||
        ['not specified', 'not assigned', 'unknown', 'n/a', '—']
            .includes(value.trim().toLowerCase());
}

function cleanField(value?: string): string {
    return isMissing(value) ? '' : value ?? '';
}

// Validate ISBN-10 and ISBN-13
export function isValidISBN(value: string): boolean {
    const isbn = normalizeISBN(value);

    if (!isbn) return true;

    if (/^\d{9}[\dX]$/.test(isbn)) {
        const total = isbn.split('').reduce((sum, digit, index) =>
            sum + (digit === 'X' ? 10 : Number(digit)) * (10 - index), 0
        );

        return total % 11 === 0;
    }

    if (/^\d{13}$/.test(isbn)) {
        const total = isbn.split('').reduce((sum, digit, index) =>
            sum + Number(digit) * (index % 2 === 0 ? 1 : 3), 0
        );

        return total % 10 === 0;
    }

    return false;
}

// Convert a shared book record into an editable form
export function getCatalogDraft(book: Book): CatalogDraft {
    return {
        title: book.title,
        author: cleanField(book.author),
        publisher: cleanField(book.publisher),
        edition: cleanField(book.edition),
        isbn: cleanField(book.isbn),
        category: book.category,
        year: book.year === null ? '' : String(book.year),
        callNumber: cleanField(book.callNumber),
        shelfLocation: cleanField(book.shelfLocation)
    };
}

// Generate a metadata signature for verification
function getMetadataSignature(metadata: BookMetadata): string {
    return JSON.stringify([
        normalizeText(metadata.title),
        normalizeText(metadata.author),
        normalizeText(metadata.publisher ?? ''),
        normalizeText(metadata.edition ?? ''),
        normalizeISBN(metadata.isbn ?? ''),
        metadata.category,
        metadata.year,
        normalizeText(metadata.callNumber),
        normalizeText(metadata.shelfLocation)
    ]);
}

// Identify incomplete required metadata
function getMissingFields(metadata: BookMetadata): string[] {
    const missing: string[] = [];

    if (isMissing(metadata.title)) missing.push('Title');
    if (isMissing(metadata.author)) missing.push('Author');
    if (isMissing(metadata.publisher)) missing.push('Publisher');
    if (!bookCategories.includes(metadata.category)) missing.push('Subject');
    if (metadata.year === null) missing.push('Publication Year');
    if (isMissing(metadata.callNumber)) missing.push('Call Number');
    if (isMissing(metadata.shelfLocation)) missing.push('Shelf Location');

    return missing;
}

// Determine dynamic catalog status
export function getCatalogStatus(book: Book): CatalogStatus {
    const hasMetadata =
        !isMissing(book.author) ||
        !isMissing(book.publisher) ||
        !isMissing(book.edition) ||
        !isMissing(book.isbn) ||
        !isMissing(book.callNumber) ||
        book.year !== null;

    if (!hasMetadata) return 'Uncataloged';

    const verification = book.catalogVerification;

    if (
        verification &&
        getMissingFields(book).length === 0 &&
        isValidISBN(book.isbn ?? '') &&
        verification.signature === getMetadataSignature(book)
    ) {
        return 'Cataloged';
    }

    return 'Needs Review';
}

// Rule-based smart metadata assistance
export function suggestCatalogMetadata(
    bookId: string,
    draft: CatalogDraft
): { draft: CatalogDraft; message: string } {
    const suggested: CatalogDraft = {
        title: normalizeText(draft.title),
        author: normalizeText(draft.author),
        publisher: normalizeText(draft.publisher),
        edition: normalizeText(draft.edition),
        isbn: normalizeISBN(draft.isbn),
        category: draft.category,
        year: draft.year.trim(),
        callNumber: normalizeText(draft.callNumber),
        shelfLocation: normalizeText(draft.shelfLocation)
    };

    if (suggested.isbn && !isValidISBN(suggested.isbn)) {
        return {
            draft: suggested,
            message: 'The ISBN is invalid. Please check the original book.'
        };
    }

    // Reuse verified metadata from an existing matching ISBN.
    const matchingBook = suggested.isbn
        ? bookCatalog.find((book) =>
            book.id !== bookId &&
            normalizeISBN(book.isbn ?? '') === suggested.isbn &&
            getCatalogStatus(book) === 'Cataloged'
        )
        : undefined;

    if (matchingBook) {
        suggested.title ||= matchingBook.title;
        suggested.author ||= cleanField(matchingBook.author);
        suggested.publisher ||= cleanField(matchingBook.publisher);
        suggested.edition ||= cleanField(matchingBook.edition);
        suggested.year ||= matchingBook.year?.toString() ?? '';

        return {
            draft: suggested,
            message: 'Matching verified metadata found. Review the suggestions before saving.'
        };
    }

    const missing = [
        ['Author', suggested.author],
        ['Publisher', suggested.publisher],
        ['Publication Year', suggested.year],
        ['Call Number', suggested.callNumber],
        ['Shelf Location', suggested.shelfLocation]
    ].filter(([, value]) => isMissing(value)).map(([label]) => label);

    return {
        draft: suggested,
        message: missing.length
            ? `Metadata normalized. Please complete: ${missing.join(', ')}.`
            : 'Metadata normalized. Review the information before verification.'
    };
}

// Save or verify catalog metadata
export function saveCatalogMetadata(
    actorId: number,
    bookId: string,
    draft: CatalogDraft,
    verify = false
): CatalogResult {
    try {
        if (!isAuthorizedLibraryOperator(actorId)) {
            return { success: false, message: 'Unauthorized cataloging action.' };
        }

        if (verify && !isAuthorizedLibrarian(actorId)) {
            return {
                success: false,
                message: 'Only the Librarian can verify catalog records.'
            };
        }

        const book = getBookById(bookId);

        if (!book || isBookArchived(bookId)) {
            return {
                success: false,
                message: 'Active book record not found.'
            };
        }

        const year = draft.year.trim() === '' ? null : Number(draft.year);

        if (year !== null && (
            !Number.isInteger(year) || year < 1 || year > 9999
        )) {
            return {
                success: false,
                message: 'Please enter a valid publication year.'
            };
        }

        const metadata: BookMetadata = {
            title: normalizeText(draft.title),
            author: normalizeText(draft.author) || 'Not specified',
            publisher: normalizeText(draft.publisher),
            edition: normalizeText(draft.edition),
            isbn: normalizeISBN(draft.isbn),
            category: draft.category,
            year,
            callNumber: normalizeText(draft.callNumber) || 'Not assigned',
            shelfLocation: normalizeText(draft.shelfLocation) ||
                (book.format === 'E-book' ? 'E-resource' : 'Not assigned'),
            catalogVerification: null
        };

        if (isMissing(metadata.title)) {
            return { success: false, message: 'Book title is required.' };
        }

        if (!bookCategories.includes(metadata.category)) {
            return { success: false, message: 'Please select a valid subject.' };
        }

        if (!isValidISBN(metadata.isbn ?? '')) {
            return {
                success: false,
                message: 'Please enter a valid ISBN-10 or ISBN-13.'
            };
        }

        if (verify) {
            const missing = getMissingFields(metadata);

            if (missing.length > 0) {
                return {
                    success: false,
                    message: `Complete the required fields: ${missing.join(', ')}.`
                };
            }

            metadata.catalogVerification = {
                signature: getMetadataSignature(metadata),
                verifiedBy: actorId,
                verifiedAt: new Date().toISOString()
            };
        }

        const result = updateBookMetadata(bookId, metadata);

        if (!result.success) return result;

        return {
            ...result,
            message: verify
                ? 'Catalog record verified successfully.'
                : 'Catalog metadata saved successfully.'
        };

    } catch {
        return {
            success: false,
            message: 'Unable to save the catalog record.'
        };
    }
}