
/* ========================================
   LIBRASENSE FAVORITES SERVICE
======================================== */

const STORAGE_PREFIX = 'librasense:favorites:';

/* ========================================
   USER-SPECIFIC STORAGE KEY
======================================== */

function getStorageKey(userId: string): string {
    return `${STORAGE_PREFIX}${userId}`;
}

/* ========================================
   RETRIEVE FAVORITE BOOKS
======================================== */

export function getFavoriteBookIds(
    userId: string
): string[] {

    try {

        const storedFavorites = localStorage.getItem(
            getStorageKey(userId)
        );

        if (!storedFavorites) {
            return [];
        }

        const parsed: unknown =
            JSON.parse(storedFavorites);

        if (!Array.isArray(parsed)) {
            return [];
        }

        return [...new Set(
            parsed.filter(
                (id): id is string =>
                    typeof id === 'string'
            )
        )];

    } catch {

        return [];

    }
}

/* ========================================
   SAVE FAVORITE BOOKS
======================================== */

export function saveFavoriteBookIds(
    userId: string,
    bookIds: string[]
): boolean {

    try {

        const uniqueBookIds =
            [...new Set(bookIds)];

        localStorage.setItem(
            getStorageKey(userId),
            JSON.stringify(uniqueBookIds)
        );

        return true;

    } catch {

        return false;

    }
}
