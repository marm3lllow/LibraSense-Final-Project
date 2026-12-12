export interface NavigationItem {
    id: string;
    label: string;
    icon: string;
}

export const libraryUserNavigation: NavigationItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: '▦' },
    { id: 'search', label: 'Search Books', icon: '⌕' },
    { id: 'categories', label: 'Book Categories', icon: '▤' },
    { id: 'reader', label: 'Online Reader', icon: '▣' },
    { id: 'reservation', label: 'Book Reservation', icon: '▣' },
    { id: 'library', label: 'My Library', icon: '▥' },
    { id: 'favorites', label: 'Favorites', icon: '♡' },
    { id: 'history', label: 'My History', icon: '◷' },
    { id: 'notifications', label: 'Notifications', icon: '♧' }
];

export const librarianNavigation: NavigationItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: '▦' },
    { id: 'books', label: 'Books', icon: '▤' },
    { id: 'circulation', label: 'Books Circulation', icon: '⇄' },
    { id: 'reservation', label: 'Books Reservation', icon: '▣' },
    { id: 'members', label: 'Members', icon: '♙' },
    { id: 'cataloging', label: 'Cataloging', icon: '▧' },
    { id: 'archiving', label: 'Archiving', icon: '▱' },
    { id: 'penalties', label: 'Penalties', icon: '₱' }
];

export const headLibrarianNavigation: NavigationItem[] = [
    { id: 'dashboard', label: 'Executive Dashboard', icon: '▦' },
    { id: 'collection', label: 'Collection Oversight', icon: '▤' },
    { id: 'inventory', label: 'Inventory', icon: '▧' },
    { id: 'circulation', label: 'Circulation Oversight', icon: '⇄' },
    { id: 'analytics', label: 'Analytics', icon: '▥' },
    { id: 'reports', label: 'Reports', icon: '▣' },
    { id: 'archiving', label: 'Archive Review', icon: '▱' },
    { id: 'personnel', label: 'Staff & Users', icon: '♙' },
    { id: 'eresources', label: 'E-Resources & Accounts', icon: '▣' },
    { id: 'audit', label: 'Audit History', icon: '☷' },
    { id: 'policy', label: 'Policy Settings', icon: '⚙' },
    { id: 'notifications', label: 'Notifications', icon: '♧' }
];