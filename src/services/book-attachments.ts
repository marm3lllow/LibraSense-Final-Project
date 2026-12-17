// Browser-local storage for files; avoids filling localStorage with large base64 strings.
export interface BookAttachments {
    bookId: string;
    document?: File;
    cover?: File;
}

function openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('librasense-book-files', 1);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains('attachments')) {
                request.result.createObjectStore('attachments', { keyPath: 'bookId' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function changeAttachments(
    change: (store: IDBObjectStore) => void
): Promise<void> {
    const db = await openDatabase();
    try {
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction('attachments', 'readwrite');
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(tx.error ?? new Error('File storage failed.'));
            tx.onerror = () => reject(tx.error ?? new Error('File storage failed.'));
            change(tx.objectStore('attachments'));
        });
    } finally {
        db.close();
    }
}

export function saveBookAttachments(attachments: BookAttachments): Promise<void> {
    return changeAttachments((store) => { store.put(attachments); });
}

export function deleteBookAttachments(bookId: string): Promise<void> {
    return changeAttachments((store) => { store.delete(bookId); });
}

export async function getBookAttachments(bookId: string): Promise<BookAttachments | undefined> {
    const db = await openDatabase();
    try {
        return await new Promise((resolve, reject) => {
            const request = db.transaction('attachments', 'readonly')
                .objectStore('attachments').get(bookId);
            request.onsuccess = () => resolve(request.result as BookAttachments | undefined);
            request.onerror = () => reject(request.error);
        });
    } finally {
        db.close();
    }
}
