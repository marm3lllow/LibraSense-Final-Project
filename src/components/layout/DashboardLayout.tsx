import {
    lazy,
    Suspense,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore
} from 'react';

import {
    updatePersonalProfile,
    changePersonalPassword
} from '../../services/auth.service';

import {
    subscribeCatalog, getCatalogSnapshot, bookCategories
} from '../../data/books';

import {
  LayoutDashboard, Search, LibraryBig, BookOpen, CalendarCheck,
  Library, Heart, History, Bell, Book, ArrowLeftRight, Users,
  ClipboardList, Archive, Receipt, Package, ChartNoAxesCombined,
  FileText, ShieldCheck, Settings, PanelLeftClose, ArrowLeft,
  ChevronDown, Download, LoaderCircle, CircleUserRound, CircleHelp, LogOut
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Loan } from '../../types/loan';
import type {
    Reservation, CreateReservationInput, ReservationResult
} from '../../types/reservation';

import {
    getUserReservations, getReservedBookIds,
    createReservation, cancelReservation, isActiveReservation
} from '../../services/reservation.service';

import {
    getUserLoans, getActiveLoanCount,
    getOutstandingFine, getBorrowedBookIds
} from '../../services/loan.service';

import {
    getFavoriteBookIds, saveFavoriteBookIds
} from '../../services/favorites.service';

import {
    getUserNotifications, getLibraryOperatorNotifications, getUnreadNotificationCount,
    markNotificationAsRead, markAllNotificationsAsRead
} from '../../services/notification.service';

import {
    getHeadNotificationData
} from '../../services/head-notifications.service';

import {
    subscribeArchiveDecisions
} from '../../services/archive-review.service';

import { saveSearchHistory, getSearchHistory, clearSearchHistory, removeSearchHistory, type SearchHistoryRecord } from '../../services/search-history.service';
import type { LibraryNotification } from '../../types/notification';
import { getEBookById } from '../../data/ebooks';

/* Shared styles are available even while a lazy page is loading. */
import '../../styles/library-user.css';
import '../../styles/head-librarian-dashboard.css';
import '../../styles/dashboard.css';

/* ========================================
   LAZY-LOADED DASHBOARD PAGES
======================================== */
// Level 1 — Library Users

const LibraryUserDashboard = lazy(
    () => import('../../pages/library-user/LibraryUserDashboard')
);

const SearchBooksPage = lazy(
    () => import('../../pages/library-user/SearchBooksPage')
);

const BookCategoriesPage = lazy(
    () => import('../../pages/library-user/BookCategoriesPage')
);

const BookDetailsPage = lazy(
    () => import('../../pages/library-user/BookDetailsPage')
);

const FavoritesPage = lazy(
    () => import('../../pages/library-user/FavoritesPage')
);

const BookReservationPage = lazy(
    () => import('../../pages/library-user/BookReservationPage')
);

const MyLibraryPage = lazy(
    () => import('../../pages/library-user/MyLibraryPage')
);

const OnlineReaderPage = lazy(
    () => import('../../pages/library-user/OnlineReaderPage')
);

const MyHistoryPage = lazy(
    () => import('../../pages/library-user/MyHistoryPage')
);

const NotificationsPage = lazy(
    () => import('../../pages/library-user/NotificationsPage')
);

// Level 2 — Librarian and Library Staff

const MemberManagementPage = lazy(
    () => import('../../pages/librarian/MemberManagementPage')
);

const LibrarianDashboard = lazy(
    () => import('../../pages/librarian/LibrarianDashboard')
);

const BooksManagementPage = lazy(
    () => import('../../pages/librarian/BooksManagementPage')
);

const ArchivingPage = lazy(
    () => import('../../pages/librarian/ArchivingPage')
);

const BooksCirculationPage = lazy(
    () => import('../../pages/librarian/BooksCirculationPage')
);

const BooksReservationPage = lazy(
    () => import('../../pages/librarian/BooksReservationPage')
);

const PenaltiesPage = lazy(
    () => import('../../pages/librarian/PenaltiesPage')
);

const ReportsAnalyticsPage = lazy(
    () => 
        import('../../pages/librarian/ReportsAnalyticsPage')
);

const CatalogingPage = lazy(
    () => import('../../pages/librarian/CatalogingPage')
);

// Level 3 — Head Librarian

const PersonnelManagementPage = lazy(
    () => import('../../pages/head-librarian/PersonnelManagementPage')
);

const PolicySettingsPage = lazy(
    () => import('../../pages/head-librarian/PolicySettingsPage')
);

const HeadLibrarianDashboard = lazy(
    () => import('../../pages/head-librarian/HeadLibrarianDashboard')
);

const CollectionOversightPage = lazy(
    () => import('../../pages/head-librarian/CollectionOversightPage')
);

const InventoryPage = lazy(
    () => import('../../pages/head-librarian/InventoryPage')
);

const CirculationOversightPage = lazy(
    () => import('../../pages/head-librarian/CirculationOversightPage')
);

const AnalyticsPage = lazy(
    () => import('../../pages/head-librarian/AnalyticsPage')
);

const ReportsPage = lazy(
    () => import('../../pages/head-librarian/ReportsPage')
);

const ArchiveReviewPage = lazy(
    () => import('../../pages/head-librarian/ArchiveReviewPage')
);

const EResourcesAccountsPage = lazy(
    () => import('../../pages/head-librarian/EResourcesAccountsPage')
);

const AuditHistoryPage = lazy(
    () => import('../../pages/head-librarian/AuditHistoryPage')
);

const HeadNotificationsPage = lazy(
    () => import('../../pages/head-librarian/HeadNotificationsPage')
);

/* ========================================
   PAGE LOADING STATE
======================================== */

function PageLoading() {
    return (
        <div
            className="ls-page-loading"
            role="status"
            aria-live="polite"
        >
            <LoaderCircle
                className="ls-page-loading-icon"
                size={28}
                strokeWidth={1.8}
                aria-hidden="true"
            />
            <span>Loading page...</span>
        </div>
    );
}

interface DashboardLayoutProps {
    user: User;
    onLogout: () => void;
}

// Level 1 navigation
const libraryUserNavigation = [
    'Dashboard',
    'Search Books',
    'Book Categories',
    'Online Reader',
    'Book Reservation',
    'My Library',
    'Notifications'
];

const librarianNavigation = [
    'Dashboard',
    'Books',
    'Books Circulation',
    'Books Reservation',
    'Members',
    'Penalties',
    'Reports & Analytics',
    'Notifications'
];
// Level 3 navigation
const headLibrarianNavigation = [
    'Executive Dashboard', 'Collection Oversight', 'Inventory',
    'Circulation Oversight', 'Analytics', 'Reports', 'Archive Review',
    'Staff & Users', 'E-Resources & Accounts', 'Audit History',
    'Policy Settings', 'Notifications'
];

// Navigation icons
const navigationIcons: Record<string, typeof LayoutDashboard> = {
    'Dashboard': LayoutDashboard,
    'Search Books': Search,
    'Book Categories': LibraryBig,
    'Online Reader': BookOpen,
    'Book Reservation': CalendarCheck,
    'My Library': Library,
    'Favorites': Heart,
    'My History': History,
    'Notifications': Bell,
    'Books': Book,
    'Books Circulation': ArrowLeftRight,
    'Books Reservation': CalendarCheck,
    'Members': Users,
    'Cataloging': ClipboardList,
    'Archiving': Archive,
    'Penalties': Receipt,
    'Reports & Analytics': ChartNoAxesCombined,
    'Executive Dashboard': LayoutDashboard,
    'Collection Oversight': LibraryBig,
    'Inventory': Package,
    'Circulation Oversight': ArrowLeftRight,
    'Analytics': ChartNoAxesCombined,
    'Reports': FileText,
    'Archive Review': Archive,
    'Staff & Users': Users,
    'E-Resources & Accounts': BookOpen,
    'Audit History': ShieldCheck,
    'Policy Settings': Settings
};

// Reservation data
function loadReservationData(userId: string): {
    reservations: Reservation[];
    reservedBookIds: string[];
    loadError: boolean;
} {
    try {
        return {
            reservations: getUserReservations(userId),
            reservedBookIds: getReservedBookIds(),
            loadError: false
        };
    } catch {
        return { reservations: [], reservedBookIds: [], loadError: true };
    }
}

// Loan data
function loadLoanData(userId: string): {
    loans: Loan[];
    borrowedBookIds: string[];
    loadError: boolean;
} {
    try {
        return {
            loans: getUserLoans(userId),
            borrowedBookIds: getBorrowedBookIds(),
            loadError: false
        };
    } catch {
        return { loans: [], borrowedBookIds: [], loadError: true };
    }
}

export default function DashboardLayout(props: DashboardLayoutProps) {
    return <DashboardLayoutContent key={props.user.idNumber} {...props} />;
}

function DashboardLayoutContent({ user, onLogout }: DashboardLayoutProps) {

    useSyncExternalStore(subscribeCatalog, getCatalogSnapshot);

    // Role-based authorization
    const isLibraryOperator =
        (user.role === 'librarian' || user.role === 'library_staff') &&
        user.accessLevel === 2;

    const isHeadLibrarian =
        user.role === 'head_librarian' && user.accessLevel === 3;

    const navigation = isHeadLibrarian
        ? headLibrarianNavigation
        : isLibraryOperator ? librarianNavigation
        : user.accessLevel === 1 ? libraryUserNavigation
        : ['Dashboard'];

    const homePage = isHeadLibrarian ? 'Executive Dashboard' : 'Dashboard';

    // Dashboard states
    const [activePage, setActivePage] = useState(homePage);
    // Head Librarian overview pages use their own filters, not the global book search.
    const hideHeadGlobalSearch = isHeadLibrarian && [
        'Collection Oversight',
        'Inventory',
        'Circulation Oversight',
        'Analytics',
        'Reports',
        'Archive Review',
        'Staff & Users',
        'E-Resources & Accounts',
        'Audit History',
        'Policy Settings'
    ].includes(activePage);
    const [headView, setHeadView] = useState("");
    const [staffReservationFilter, setStaffReservationFilter] = useState<'All' | 'Active'>('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [recentSearches, setRecentSearches] = useState<SearchHistoryRecord[]>([]);
    const [searchHistoryOpen, setSearchHistoryOpen] = useState(false);

    function refreshRecentSearches() {
        try { setRecentSearches(getSearchHistory(user.idNumber)); }
        catch { setRecentSearches([]); }
    }

    function runRecentSearch(query: string) {
        cancelPendingSearch();
        setSearchQuery(query);
        saveSearchHistory(user.idNumber, query);
        setSearchHistoryOpen(false);
        setSearchCategory('');
        setSearchRequestId((current) => current + 1);
        navigateTo('Search Books');
    }

    const [historyActionContainer, setHistoryActionContainer] =
        useState<HTMLDivElement | null>(null);

    const pendingSearchRef = useRef<{
        query: string;
        timer: number;
    } | null>(null);

    useEffect(() => {
        return () => {
            if (pendingSearchRef.current) {
                window.clearTimeout(pendingSearchRef.current.timer);
                pendingSearchRef.current = null;
            }
        };
    }, []);

    const [categoriesOpen, setCategoriesOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedBookId, setSelectedBookId] = useState<string | null>(null);

    const [favoriteBookIds, setFavoriteBookIds] = useState<string[]>(
        () => getFavoriteBookIds(user.idNumber)
    );

    const [searchCategory, setSearchCategory] = useState('');
    const [searchRequestId, setSearchRequestId] = useState(0);
    const [profileOpen, setProfileOpen] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Reservation states
    const [reservationData, setReservationData] = useState(
        () => loadReservationData(user.idNumber)
    );

    const [reservationBookId, setReservationBookId] = useState('');
    const [reservationRequestId, setReservationRequestId] = useState(0);

    // Online reader states
    const [readerBookId, setReaderBookId] = useState('');
    const [readerRequestId, setReaderRequestId] = useState(0);

    // Loan states
    const [loanData, setLoanData] = useState(
        () => loadLoanData(user.idNumber)
    );

    const [loanClock, setLoanClock] = useState(() => new Date());

    useEffect(() => {
        function refreshLibraryActivity() {
            setReservationData(loadReservationData(user.idNumber));
            setLoanData(loadLoanData(user.idNumber));
            setLoanClock(new Date());
        }

        function handleStorage(event: StorageEvent) {
            // Read-state, reservation, loan and account changes in another tab.
            if (event.key === null || event.key.startsWith('librasense:') || event.key.startsWith('librasense-')) {
                refreshLibraryActivity();
            }
        }

        const timer = window.setInterval(refreshLibraryActivity, 60000);
        window.addEventListener('storage', handleStorage);
        window.addEventListener('focus', refreshLibraryActivity);

        return () => {
            window.clearInterval(timer);
            window.removeEventListener('storage', handleStorage);
            window.removeEventListener('focus', refreshLibraryActivity);
        };
    }, [user.idNumber]);

    /* ========================================
       REFRESH HEAD LIBRARIAN RECORDS
    ======================================== */

    useEffect(() => {
        if (!isHeadLibrarian) return;

        function refreshHeadRecords() {
            setLoanData(loadLoanData(user.idNumber));
            setReservationData(loadReservationData(user.idNumber));
            setLoanClock(new Date());
        }

        // Includes same-tab archive decisions, cross-tab decisions and focus.
        const unsubscribe = subscribeArchiveDecisions(refreshHeadRecords);

        return () => {
            unsubscribe();
        };
    }, [isHeadLibrarian, user.idNumber]);

    // Dynamic statistics
    const unpaidFines = loanData.loadError ? null : loanData.loans.reduce(
        (total, loan) => total + getOutstandingFine(loan, loanClock), 0
    );

    const reservationCount = reservationData.reservations
        .filter(isActiveReservation).length;

    const roleName = user.role.replace(/_/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());

    const initials = user.fullName.split(' ').filter(Boolean).slice(0, 2)
        .map((name) => name.charAt(0)).join('').toUpperCase();

    // Search history management
    function cancelPendingSearch() {
        if (pendingSearchRef.current) {
            window.clearTimeout(pendingSearchRef.current.timer);
            pendingSearchRef.current = null;
        }
    }

    function flushPendingSearch() {
        const pending = pendingSearchRef.current;
        if (!pending) return;

        cancelPendingSearch();

        if (user.accessLevel === 1 && pending.query.trim()) {
            saveSearchHistory(user.idNumber, pending.query);
        }
    }

    function handleCatalogSearchChange(query: string) {
        setSearchQuery(query);
        cancelPendingSearch();

        const normalizedQuery = query.trim();

        if (user.accessLevel !== 1 || !normalizedQuery) return;

        const timer = window.setTimeout(() => {
            pendingSearchRef.current = null;
            saveSearchHistory(user.idNumber, normalizedQuery);
        }, 800);

        pendingSearchRef.current = { query: normalizedQuery, timer };
    }

    // Role-based navigation
    function navigateTo(page: string, category = '') {
        if (
            !navigation.includes(page) &&
            page !== 'My Profile' &&
            page !== 'Help & Support' &&
            !(user.accessLevel === 1 && (page === 'My History' || page === 'Favorites'))
        ) {
            window.alert('This page is not available for your role.');
            return;
        }

        flushPendingSearch();
        setSelectedBookId(null);
        setActivePage(page);
        if (isHeadLibrarian) setSearchQuery('');
        setHeadView("");
        setStaffReservationFilter('All');
        setSearchHistoryOpen(false);
        setProfileOpen(false);
        setSidebarOpen(false);

        if (page === 'Book Categories') {
            setSelectedCategory(category);
            setCategoriesOpen(true);
        }

        if (page === 'Book Reservation') {
            setReservationBookId('');
            setReservationRequestId((current) => current + 1);
        }

        if (page === 'Online Reader') {
            setReaderBookId('');
            setReaderRequestId((current) => current + 1);
        }
    }

    function navigateHeadTo(page: string, view = '') {
        if (!isHeadLibrarian || !navigation.includes(page)) return;
        navigateTo(page);
        setHeadView(view);
        setSearchQuery('');
    }

    function selectCategory(category: string) {
        navigateTo('Book Categories', category);
    }

    function viewBook(bookId: string) {
        if (user.accessLevel !== 1) return;

        flushPendingSearch();
        setSelectedBookId(bookId);
        setSidebarOpen(false);
        setProfileOpen(false);
        window.scrollTo(0, 0);
    }

    function closeBookDetails() {
        setSelectedBookId(null);
    }

    // Favorites
    function toggleFavorite(bookId: string) {
        if (user.accessLevel !== 1) return;

        const updatedFavorites = favoriteBookIds.includes(bookId)
            ? favoriteBookIds.filter((id) => id !== bookId)
            : [...favoriteBookIds, bookId];

        const saved = saveFavoriteBookIds(user.idNumber, updatedFavorites);

        if (!saved) {
            window.alert('Unable to update Favorites. Please try again.');
            return;
        }

        setFavoriteBookIds(updatedFavorites);
    }

    // Reservation management
    function openReservation(bookId: string) {
        if (user.accessLevel !== 1) return;

        navigateTo('Book Reservation');
        setReservationBookId(bookId);
        window.scrollTo(0, 0);
    }

    function refreshReservationData() {
        setReservationData(loadReservationData(user.idNumber));
    }

    function refreshTransactions() {
        setLoanData(loadLoanData(user.idNumber));
        setReservationData(loadReservationData(user.idNumber));
        setLoanClock(new Date());
    }

    // Online reader
    function openOnlineReader(bookId: string) {
        if (user.accessLevel !== 1) return;

        const ebook = getEBookById(bookId);
        if (!ebook || ebook.pages.length === 0) return;

        navigateTo('Online Reader');
        setReaderBookId(bookId);
        window.scrollTo(0, 0);
    }

    function handleCreateReservation(input: CreateReservationInput): ReservationResult {
        try {
            const activeLoanCount = getActiveLoanCount(user.idNumber);
            const borrowedBookIds = getBorrowedBookIds();

            if (borrowedBookIds.includes(input.bookId)) {
                return {
                    success: false,
                    message: 'This book is currently borrowed and cannot be reserved.'
                };
            }

            const result = createReservation(user, input, activeLoanCount);

            if (result.success) refreshReservationData();

            return result;

        } catch {
            return {
                success: false,
                message: 'Unable to verify your borrowing eligibility. Please try again.'
            };
        }
    }

    function handleCancelReservation(reservationId: string): ReservationResult {
        const result = cancelReservation(user.idNumber, reservationId);

        if (result.success) refreshReservationData();

        return result;
    }

    // Notification management
    function loadNotificationData(): {
        notifications: LibraryNotification[];
        loadError: boolean;
    } {
        if (user.accessLevel !== 1 && !isLibraryOperator) {
            return { notifications: [], loadError: false };
        }

        try {
            if (isLibraryOperator) {
                return {
                    notifications: getLibraryOperatorNotifications(user, loanClock),
                    loadError: false
                };
            }
            return {
                notifications: getUserNotifications(
                    user.idNumber, reservationData.reservations,
                    loanData.loans, loanClock
                ),
                loadError: reservationData.loadError || loanData.loadError
            };
        } catch {
            return { notifications: [], loadError: true };
        }
    }

    const notificationData = loadNotificationData();
    const unreadNotificationCount = getUnreadNotificationCount(
        notificationData.notifications
    );

    /* HEAD LIBRARIAN NOTIFICATIONS */

    const headNotificationData = isHeadLibrarian
        ? getHeadNotificationData(user, loanClock)
        : null;

    const headUnreadCount =
        headNotificationData?.readStateAvailable
            ? headNotificationData.notifications.filter(
                (notification) => !notification.read
            ).length
            : 0;

    const sidebarUnreadCount = isHeadLibrarian
        ? headUnreadCount
        : unreadNotificationCount;

    function handleMarkNotificationRead(notificationId: string): boolean {
        if (user.accessLevel !== 1 && !isLibraryOperator) return false;

        const exists = notificationData.notifications.some(
            (notification) => notification.id === notificationId
        );

        if (!exists) return false;

        const success = markNotificationAsRead(user.idNumber, notificationId);

        if (success) setLoanClock(new Date());

        return success;
    }

    function handleMarkAllNotificationsRead(): boolean {
        if (user.accessLevel !== 1 && !isLibraryOperator) return false;

        const success = markAllNotificationsAsRead(
            user.idNumber, notificationData.notifications
        );

        if (success) setLoanClock(new Date());

        return success;
    }

    // Page content rendering
    function renderPage() {

        /* LEVEL 3 — NOTIFICATIONS */

        if (
            activePage === 'Notifications' &&
            isHeadLibrarian &&
            headNotificationData
        ) {

            return (

                <HeadNotificationsPage
                    user={user}
                    data={headNotificationData}
                    searchQuery={searchQuery}

                    onRefresh={() =>
                        setLoanClock(new Date())
                    }

                    onNavigate={(page) => {
                        setSearchQuery('');
                        navigateTo(page);
                    }}
                />

            );

        }

        /* LEVEL 3 — POLICY SETTINGS */

        if (
            activePage === 'Policy Settings' && isHeadLibrarian
        ) {
            return (
                <PolicySettingsPage user={user} />
            );
        }

        /* LEVEL 3 — AUDIT HISTORY */

        if (
            activePage === 'Audit History' &&
            isHeadLibrarian
        ) {

            return (

                <AuditHistoryPage
                    user={user}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                />

            );

        }

        /* LEVEL 3 — E-RESOURCES & ACCOUNTS */

        if (
            activePage === 'E-Resources & Accounts' &&
            isHeadLibrarian
        ) {

            return (

                <EResourcesAccountsPage
                    user={user}
                    searchQuery={searchQuery}
                />

            );

        }

        /* LEVEL 3 — ARCHIVE REVIEW */

        if (
            activePage === 'Archive Review' &&
            isHeadLibrarian
        ) {

            return (

                <ArchiveReviewPage
                    onViewArchived={() => navigateHeadTo("Inventory", "Archived Titles")}

                    user={user}

                    searchQuery={searchQuery}

                />

            );

        }

        /* LEVEL 3 — REPORTS */

        if (
            activePage === 'Reports' &&
            isHeadLibrarian
        ) {
            return <ReportsPage user={user} />;
        }

        /* LEVEL 3 — ANALYTICS */

        if (
            activePage === 'Analytics' && isHeadLibrarian
        ) {

            return (
                <AnalyticsPage user={user} />
            );

        }

        /* LEVEL 3 — CIRCULATION OVERSIGHT */

        if (
            activePage === 'Circulation Oversight' &&
            isHeadLibrarian
        ) {

            return (

                <CirculationOversightPage
                    key={headView}
                    initialView={headView}

                    user={user}

                    searchQuery={searchQuery}

                />

            );

        }

        /* LEVEL 3 — INVENTORY */

        if (
            activePage === 'Inventory' &&
            isHeadLibrarian
        ) {

            return (

                <InventoryPage
                    key={headView}
                    initialView={headView}

                    user={user}

                    searchQuery={searchQuery}

                    onSearchChange={setSearchQuery}

                    reservedBookIds={
                        reservationData.reservedBookIds
                    }

                    borrowedBookIds={
                        loanData.borrowedBookIds
                    }

                    reservationLoadError={
                        reservationData.loadError
                    }

                    loanLoadError={
                        loanData.loadError
                    }

                />

            );

        }

        /* LEVEL 3 — COLLECTION OVERSIGHT */

        if (
            activePage === 'Collection Oversight' &&
            isHeadLibrarian
        ) {

            return (

                <CollectionOversightPage
                    key={headView}
                    initialView={headView}

                    searchQuery={searchQuery}

                    reservedBookIds={
                        reservationData.reservedBookIds
                    }

                    borrowedBookIds={
                        loanData.borrowedBookIds
                    }

                    reservationLoadError={
                        reservationData.loadError
                    }

                    loanLoadError={
                        loanData.loadError
                    }

                />

            );

        }

        /* LEVEL 3 — EXECUTIVE DASHBOARD */

        if (
            activePage === 'Executive Dashboard' &&
            isHeadLibrarian
        ) {

            return (

                <HeadLibrarianDashboard

                    pendingArchiveCount={
                        headNotificationData?.counts.archive ?? null
                    }

                    reservedBookIds={
                        reservationData.reservedBookIds
                    }

                    reservationLoadError={
                        reservationData.loadError
                    }

                    onNavigate={navigateHeadTo}

                />

            );

        }

        // Shared Level 2: Smart Cataloging
        if (activePage === 'Cataloging' && isLibraryOperator) {
            return (
                <CatalogingPage
                    user={user}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                />
            );
        }
   // Shared Level 2: Reports & Analytics
if (activePage === 'Reports & Analytics' && isLibraryOperator) {
    return <ReportsAnalyticsPage user={user} now={loanClock} />;
}
        // Shared Level 2: Penalties
        if (activePage === 'Penalties' && isLibraryOperator) {
            return (
                <PenaltiesPage user={user} searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    onTransactionChange={refreshTransactions}
                />
            );
        }

        // Shared Level 2: Reservations
        if (activePage === 'Books Reservation' && isLibraryOperator) {
            return (
                <BooksReservationPage user={user} searchQuery={searchQuery}
                    initialFilter={staffReservationFilter}
                    onSearchChange={setSearchQuery}
                    onTransactionChange={refreshTransactions}
                />
            );
        }

        // Shared Level 2: Circulation
        if (activePage === 'Books Circulation' && isLibraryOperator) {
            return (
                <BooksCirculationPage user={user} searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    reservedBookIds={reservationData.reservedBookIds}
                    reservationLoadError={reservationData.loadError}
                    onOpenReservations={() => {
                        setSearchQuery('');
                        navigateTo('Books Reservation');
                        setStaffReservationFilter('Active');
                        window.scrollTo(0, 0);
                    }}
                    onTransactionChange={refreshTransactions}
                />
            );
        }

        // Shared Level 2: Archiving
        if (activePage === 'Archiving' && isLibraryOperator) {
            return (
                <ArchivingPage searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                />
            );
        }

        // Shared Level 2: Books Management
        if (activePage === 'Books' && isLibraryOperator) {
            return (
               <BooksManagementPage
    user={user}
    searchQuery={searchQuery}
    onSearchChange={setSearchQuery}
    reservedBookIds={reservationData.reservedBookIds}
    borrowedBookIds={loanData.borrowedBookIds}
    loadError={reservationData.loadError || loanData.loadError}
/>
            );
        }

        // Shared Level 2: Dashboard
        if (activePage === 'Dashboard' && isLibraryOperator) {
            return (
                <LibrarianDashboard user={user}
                    reservedBookIds={reservationData.reservedBookIds}
                    borrowedBookIds={loanData.borrowedBookIds}
                    reservationLoadError={reservationData.loadError}
                    loanLoadError={loanData.loadError}
                    onNavigate={navigateTo}
                />
            );
        }

        // Shared Level 2: Members Management
        if (activePage === 'Members' && isLibraryOperator) {
            return (
                <MemberManagementPage
                    user={user}
                    searchQuery={searchQuery}
                />
            );
        }

        // Student and librarian notifications
        if (activePage === 'Notifications' && (user.accessLevel === 1 || isLibraryOperator)) {
            return (
                <NotificationsPage
                    notifications={notificationData.notifications}
                    isStaff={isLibraryOperator}
                    loadError={notificationData.loadError}
                    onMarkRead={handleMarkNotificationRead}
                    onMarkAllRead={handleMarkAllNotificationsRead}
                    onNavigate={(page) => {
                        if (isLibraryOperator) setSearchQuery('');
                        navigateTo(page);
                    }}
                />
            );
        }

        if (activePage === 'My History' && user.accessLevel === 1) {
            return (
                <MyHistoryPage
                    user={user}
                    onNavigate={navigateTo}
                    onReadOnline={openOnlineReader}
                    onViewBook={viewBook}
                    actionContainer={historyActionContainer}
                />
            );
        }

        if (activePage === 'Online Reader' && user.accessLevel === 1) {
            return (
                <OnlineReaderPage key={readerRequestId} user={user}
                    initialBookId={readerBookId} onNavigate={navigateTo}
                />
            );
        }

        /* LEVEL 3 — STAFF & USERS */

        if (
            activePage === 'Staff & Users' &&
            isHeadLibrarian
        ) {
            return (
                <PersonnelManagementPage
                    user={user}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                />
            );
        }

        // My Profile
     if (activePage === 'My Profile') {
    return (
        <div className="account-settings-grid">

            {/* PERSONAL INFORMATION */}

            <section className="ls-card account-settings-card">

                <h2>Personal Information</h2>

                <form
                    className="account-settings-form"
                    onSubmit={(e) => {
                        e.preventDefault();

                        const data = new FormData(e.currentTarget);

                        const error = updatePersonalProfile(
                            user.userId,
                            String(data.get('fullName') || ''),
                            String(data.get('email') || ''),
                            String(data.get('profilePassword') || '')
                        );

                        if (error) {
                            window.alert(error);
                            return;
                        }

                        window.alert(
                            'Profile updated successfully. Please log in again.'
                        );

                        onLogout();
                    }}
                >

                    <label>Full Name</label>

                    <input
                        name="fullName"
                        defaultValue={user.fullName}
                        required
                    />

                    <label>Email Address</label>

                    <input
                        type="email"
                        name="email"
                        defaultValue={user.email}
                        required
                    />

                    <label>ID Number</label>

                    <input
                        value={user.idNumber}
                        readOnly
                    />

                    <label>Role</label>

                    <input
                        value={roleName}
                        readOnly
                    />

                    <label>Access Level</label>

                    <input
                        value={user.accessLevel}
                        readOnly
                    />

                    <label>Account Status</label>

                    <input
                        value={user.status}
                        readOnly
                    />

                    <label>Confirm Current Password</label>

                    <input
                        type="password"
                        name="profilePassword"
                        placeholder="Enter your current password"
                        autoComplete="current-password"
                        required
                    />

                    <button
                        type="submit"
                        className="lu-primary-button"
                    >
                        Save Changes
                    </button>

                </form>

            </section>


            {/* CHANGE PASSWORD */}

            <section className="ls-card account-settings-card">

                <h2>Change Password</h2>

                <form
                    className="account-settings-form"
                    onSubmit={(e) => {
                        e.preventDefault();

                        const form = e.currentTarget;
                        const data = new FormData(form);

                        const error = changePersonalPassword(
                            user.userId,
                            String(data.get('currentPassword') || ''),
                            String(data.get('newPassword') || ''),
                            String(data.get('confirmPassword') || '')
                        );

                        if (error) {
                            window.alert(error);
                            return;
                        }

                        form.reset();

                        window.alert(
                            'Password updated successfully.'
                        );
                    }}
                >

                    <label>Current Password</label>

                    <input
                        type="password"
                        name="currentPassword"
                        placeholder="Enter current password"
                        autoComplete="current-password"
                        required
                    />

                    <label>New Password</label>

                    <input
                        type="password"
                        name="newPassword"
                        placeholder="Enter new password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />

                    <label>Confirm New Password</label>

                    <input
                        type="password"
                        name="confirmPassword"
                        placeholder="Confirm new password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />

                    <p className="account-password-note">
                        Password must contain at least
                        8 characters.
                    </p>

                    <button
                        type="submit"
                        className="lu-primary-button"
                    >
                        Update Password
                    </button>




                </form>

            </section>

        </div>
    );
}  

       if (activePage === 'Help & Support') {
            return (
                <div style={{ display: 'grid', gap: '1.5rem' }}>
                    {/* Contact & Operating Hours */}
                    <section className="ls-card">
                        <h2>Library Help Desk & Contact Information</h2>
                        <p style={{ marginBottom: '0.75rem', color: '#475569' }}>
                            Need help with book reservations, overdue fines, or e-book access? Reach out to the MSU Naawan University Library team.
                        </p>
                        <div style={{ display: 'grid', gap: '0.4rem', fontSize: '0.95rem' }}>
                            <p><strong>Location:</strong> University Main Library, MSU at Naawan, Misamis Oriental</p>
                            <p><strong>Email:</strong> library.support@msunaawan.edu.ph</p>
                            <p><strong>Service Hours:</strong> Monday – Friday, 8:00 AM – 5:00 PM</p>
                        </div>
                    </section>

                    {/* Interactive Inquiry / Support Ticket Form */}
                    <section className="ls-card">
                        <h2>Send an Inquiry to the Librarian</h2>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                const form = e.currentTarget;
                                const formData = new FormData(form);
                                const subject = String(formData.get('subject') || '').trim();
                                const category = String(formData.get('category') || 'General Inquiry');
                                const message = String(formData.get('message') || '').trim();

                                if (!subject || !message) return;

                                const existing = JSON.parse(
                                    window.localStorage.getItem('librasense:support-tickets') || '[]'
                                );
                                existing.unshift({
                                    id: `TICKET-${Date.now()}`,
                                    userId: user.idNumber,
                                    fullName: user.fullName,
                                    email: user.email,
                                    category,
                                    subject,
                                    message,
                                    status: 'Open',
                                    createdAt: new Date().toLocaleString()
                                });
                                window.localStorage.setItem(
                                    'librasense:support-tickets',
                                    JSON.stringify(existing)
                                );
                                form.reset();
                                window.alert('Your support request has been sent to the library desk!');
                            }}
                            style={{ display: 'grid', gap: '1rem', marginTop: '1rem' }}
                        >
                            <div>
                                <label htmlFor="support-category" style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
                                    Topic
                                </label>
                                <select
                                    id="support-category"
                                    name="category"
                                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                >
                                    <option value="Book Reservation">Book Reservation Issue</option>
                                    <option value="Borrowing & Fines">Borrowing Period & Fines</option>
                                    <option value="Online Reader / E-Books">Online Reader / E-Book Access</option>
                                    <option value="Account Issue">Student Account / Login Issue</option>
                                    <option value="General Inquiry">General Library Inquiry</option>
                                </select>
                            </div>

                            <div>
                                <label htmlFor="support-subject" style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
                                    Subject
                                </label>
                                <input
                                    id="support-subject"
                                    name="subject"
                                    type="text"
                                    required
                                    placeholder="e.g., Unable to reserve Academic Writing in English"
                                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                />
                            </div>

                            <div>
                                <label htmlFor="support-message" style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
                                    Message
                                </label>
                                <textarea
                                    id="support-message"
                                    name="message"
                                    rows={4}
                                    required
                                    placeholder="Describe your concern or question in detail..."
                                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                />
                            </div>

                            <button
                                type="submit"
                                style={{
                                    justifySelf: 'start',
                                    padding: '0.65rem 1.25rem',
                                    backgroundColor: '#2563eb',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Submit Request
                            </button>
                        </form>
                    </section>

                    {/* Frequently Asked Questions */}
                    <section className="ls-card">
                        <h2>Frequently Asked Questions (FAQs)</h2>
                        <div style={{ display: 'grid', gap: '0.9rem', marginTop: '0.75rem' }}>
                            <div>
                                <strong>How many books can a student reserve or borrow at once?</strong>
                                <p style={{ color: '#475569', marginTop: '0.2rem' }}>
                                    Students can hold a maximum of 1 active loan or reservation at a time (Overnight borrowing policy).
                                </p>
                            </div>
                            <div>
                                <strong>Where do I pick up my reserved physical book?</strong>
                                <p style={{ color: '#475569', marginTop: '0.2rem' }}>
                                    Present your Student ID ({user.idNumber}) at the main circulation desk on your scheduled pickup date.
                                </p>
                            </div>
                            <div>
                                <strong>Can I read E-books off-campus?</strong>
                                <p style={{ color: '#475569', marginTop: '0.2rem' }}>
                                    Yes. Any book marked as Online / E-book can be opened directly in the Online Reader tab anytime.
                                </p>
                            </div>
                        </div>
                    </section>
                </div>
            );
        }

        // Level 1 dashboard
        if (activePage === homePage && user.accessLevel === 1) {
            return (
                <LibraryUserDashboard
                    user={user}
                    onNavigate={navigateTo}
                    onViewBook={viewBook}

                    reservedBookIds={
                        reservationData.reservedBookIds
                    }

                    borrowedBookIds={
                        loanData.borrowedBookIds
                    }

                    reservationCount={reservationCount}
                    unpaidFines={unpaidFines}

                    loans={loanData.loans}
                    loanLoadError={loanData.loadError}
                    reservationLoadError={reservationData.loadError}
                    loanClock={loanClock}
                />
            );
        }

        // Search and availability
        if (activePage === 'Search Books' && user.accessLevel === 1) {
            return (
                <SearchBooksPage key={searchRequestId}
                    searchQuery={searchQuery}
                    onSearchChange={handleCatalogSearchChange}
                    initialCategory={searchCategory}
                    onCategoryChange={setSearchCategory}
                    onViewBook={viewBook}
                    reservedBookIds={reservationData.reservedBookIds}
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        if (activePage === 'Book Categories' && user.accessLevel === 1) {
            return (
                <BookCategoriesPage
                    key={selectedCategory}
                    category={selectedCategory}
                    onViewBook={viewBook}
                    reservedBookIds={reservationData.reservedBookIds}
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        if (activePage === 'Book Reservation' && user.accessLevel === 1) {
            if (reservationData.loadError) {
                return (
                    <section className="ls-card" role="alert">
                        <h2>Reservations unavailable</h2>
                        <p>Unable to load reservation records. Please refresh the page and try again.</p>
                    </section>
                );
            }

            return (
                <BookReservationPage key={reservationRequestId} user={user}
                    reservations={reservationData.reservations}
                    reservedBookIds={reservationData.reservedBookIds}
                    initialBookId={reservationBookId}
                    onCreateReservation={handleCreateReservation}
                    onCancelReservation={handleCancelReservation}
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        if (activePage === 'My Library' && user.accessLevel === 1) {
            if (loanData.loadError || reservationData.loadError) {
                return (
                    <section className="ls-card" role="alert">
                        <h2>Library records unavailable</h2>
                        <p>Unable to load your library records. Please refresh the page and try again.</p>
                    </section>
                );
            }

            return (
                <MyLibraryPage
                    user={user}
                    onTransactionChange={refreshTransactions}
                    userId={user.idNumber}
                    loans={loanData.loans}
                    now={loanClock}
                    onNavigate={navigateTo}
                    onViewBook={viewBook}
                    onReadOnline={openOnlineReader}
                    onToggleFavorite={toggleFavorite}
                    favoriteBookIds={favoriteBookIds}
                />
            );
        }

        if (activePage === 'Favorites' && user.accessLevel === 1) {
            return (
                <FavoritesPage favoriteBookIds={favoriteBookIds}
                    onToggleFavorite={toggleFavorite}
                    onViewBook={viewBook} onNavigate={navigateTo}
                    reservedBookIds={reservationData.reservedBookIds}
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        // Other role dashboards
        if (activePage === homePage) {
            return (
                <section className="ls-welcome">
                    <h2>Welcome, {user.fullName}!</h2>
                    <p>Your gateway to campus resources.</p>
                    <span>{roleName} · Access Level {user.accessLevel}</span>
                </section>
            );
        }

        // Modules not yet implemented
        return (
            <section className="ls-card">
                <h2>{activePage}</h2>
                <p>This module is currently under development.</p>
            </section>
        );
    }

    // Dashboard interface
    return (
        <div className="ls-dashboard">

            <button type="button"
                className={`ls-sidebar-overlay ${sidebarOpen ? 'is-visible' : ''}`}
                aria-label="Close navigation" aria-hidden={!sidebarOpen}
                tabIndex={-1} onClick={() => setSidebarOpen(false)}
            />

            {/* Sidebar */}
            <aside id="ls-sidebar-panel"
                className={`ls-sidebar ${sidebarOpen ? 'is-expanded' : ''}`}>

                <div className="ls-sidebar-header">
                    <div className="ls-brand">
                        <div className="ls-brand-icon">
                            <BookOpen size={24} strokeWidth={1.7} aria-hidden="true" />
                        </div>
                        <span>LibraSense</span>
                    </div>

                    <button type="button" className="ls-mobile-toggle"
                        aria-label="Close sidebar" title="Hide sidebar"
                        onClick={() => setSidebarOpen(false)}>
                        <PanelLeftClose size={20} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                </div>

                <nav id="ls-navigation" aria-label="Dashboard navigation"
                    className={`ls-navigation ${sidebarOpen ? 'is-open' : ''}`}>
                {navigation.filter((page) =>
                    page !== 'Notifications' &&
                    !(user.accessLevel === 1 && page === 'Online Reader')
                ).map((page) => {
                        const Icon = navigationIcons[page] || LayoutDashboard;
                        const isCategoryMenu = page === 'Book Categories' && user.accessLevel === 1;

                        return (
                            <div className="ls-nav-group" key={page}>
                                <button type="button"
                                    className={`ls-nav-item ${activePage === page ? 'is-active' : ''}`}
                                    aria-current={activePage === page ? 'page' : undefined}
                                    aria-expanded={isCategoryMenu ? categoriesOpen : undefined}
                                    aria-controls={isCategoryMenu ? 'ls-category-submenu' : undefined}
                            onClick={() => {
    if (isCategoryMenu) {
        setProfileOpen(false);
        setCategoriesOpen((current) => !current);
    } else {
        navigateTo(page);
    }
}}>

                                    <Icon className="ls-nav-icon"
                                        size={19} strokeWidth={1.8} aria-hidden="true" />

                            <span className="ls-nav-label">{page === 'Search Books' ? 'Book Availability' : page}</span>

                                    {isCategoryMenu && (
                                        <ChevronDown size={16}
                                            className={`ls-category-arrow ${categoriesOpen ? 'is-open' : ''}`}
                                            aria-hidden="true"
                                        />
                                    )}
                                </button>

                                {isCategoryMenu && (
                                    <div id="ls-category-submenu" className="ls-category-submenu"
                                        hidden={!categoriesOpen}>

    

                                        {bookCategories.map((category) => (
                                            <button type="button" key={category}
                                                className={`ls-category-item ${
                                                    activePage === 'Book Categories' &&
                                                    selectedCategory === category ? 'is-selected' : ''
                                                }`} onClick={() => selectCategory(category)}>
                                                {category}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>
            </aside>

            {/* Main dashboard */}
            <div className="ls-main">
                <main className="ls-content">
                    <header className="ls-topbar ls-layout-header">
                        {/* Mobile navigation and brand */}
                        <div className="ls-layout-title-group">
                            <button type="button" className="ls-header-menu"
                                aria-label="Open navigation" aria-expanded={sidebarOpen}
                                aria-controls="ls-sidebar-panel"
                                onClick={() => setSidebarOpen(true)}>

                                <svg width="24" height="24" viewBox="0 0 24 24"
                                    fill="none" stroke="currentColor" strokeWidth="2"
                                    strokeLinecap="round" aria-hidden="true">
                                    <path d="M4 6h16" />
                                    <path d="M4 12h16" />
                                    <path d="M4 18h16" />
                                </svg>
                            </button>

                            <span className="ls-mobile-brand">LibraSense</span>
                        </div>

                        {/* Page title and breadcrumb */}
                        {hideHeadGlobalSearch && activePage === 'Analytics' ? (
                            <div className="ls-page-heading hd-executive-heading">
                                <div>
                                    <h1>Analytics</h1>
                                    <p>Home / Analytics</p>
                                </div>
                                <button
                                    type="submit"
                                    form="head-analytics-export-form"
                                    className="lu-outline-button hd-reports-button ha-export-button"
                                >
                                    <Download size={16} aria-hidden="true" />
                                    Export
                                </button>
                            </div>
                        ) : (
                        <div className={`ls-page-heading ${
                            isHeadLibrarian && (
                                activePage === 'Executive Dashboard' ||
                                activePage === 'Inventory' ||
                                activePage === 'Analytics'
                            ) ? 'hd-executive-heading' : ''
                        }`}>
                            <h1>{selectedBookId !== null ? 'Book Details'
                                : activePage === 'Search Books' ? 'Search & Availability'
                                : activePage === 'Book Categories'
                                    ? selectedCategory || 'All Book Categories'
                                    : activePage === 'My Profile' ? 'Account'
                                    : activePage}</h1>

                            <p>
                                {activePage === 'Book Categories'
                                    ? `Home / Book Categories${selectedCategory ? ` / ${selectedCategory}` : ''}`
                                    : `Home / ${activePage === 'My Profile' ? 'Account' : activePage}`}

                                {selectedBookId !== null && ' / Book Details'}
                            </p>
                        </div>
                        )}

                        {/* Profile menu */}
                        <div
                            className="ls-profile"
                            onKeyDown={(event) => {
                                if (event.key === 'Escape') setProfileOpen(false);
                            }}
                            onBlur={(event) => {
                                if (!event.currentTarget.contains(event.relatedTarget)) {
                                    setProfileOpen(false);
                                }
                            }}
                        >
                            <button type="button" className="ls-profile-button"
                                aria-label={`Open profile for ${user.fullName}`}
                                aria-expanded={profileOpen} aria-controls="ls-profile-menu"
                                onClick={() => setProfileOpen((current) => !current)}>

                                <span className="ls-avatar">{initials}</span>
                                <span className="ls-profile-name">
                                    <strong>{user.fullName}</strong>
                                    <small>{roleName}</small>
                                </span>
                            </button>

                            {(user.accessLevel === 1 || isLibraryOperator || isHeadLibrarian) && (
    <button
        type="button"
        className="ls-header-notification"
        aria-label={sidebarUnreadCount > 0 ? `Notifications, ${sidebarUnreadCount} unread` : 'Notifications'}
        title="Notifications"
        onClick={() => {
            setSearchQuery('');
            navigateTo('Notifications');
        }}
    >
        <Bell size={24} strokeWidth={1.8} aria-hidden="true" />

        {sidebarUnreadCount > 0 && (
            <span className="ls-header-notification-count">
                {sidebarUnreadCount > 99 ? '99+' : sidebarUnreadCount}
            </span>
        )}
    </button>
)}
                            {profileOpen && (
                                <div id="ls-profile-menu" className="ls-profile-menu">
                                    <button
                                        type="button"
                                        onClick={() => navigateTo('My Profile')}
                                    >
                                        <CircleUserRound
                                            size={21}
                                            strokeWidth={1.8}
                                            aria-hidden="true"
                                        />
                                        <span>Account</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => navigateTo('Help & Support')}
                                    >
                                        <CircleHelp
                                            size={21}
                                            strokeWidth={1.8}
                                            aria-hidden="true"
                                        />
                                        <span>Help &amp; Support</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="ls-logout"
                                        onClick={onLogout}
                                    >
                                        <LogOut
                                            size={21}
                                            strokeWidth={1.8}
                                            aria-hidden="true"
                                        />
                                        <span>Logout</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Global search and page-specific actions */}
                        {!hideHeadGlobalSearch && (
                        <div className="ls-layout-tools">
                       {activePage !== 'Search Books' &&
                        activePage !== 'Book Reservation' &&
                        activePage !== 'Books Reservation' &&
                        activePage !== 'Books' &&
                        activePage !== 'Penalties' &&
                        activePage !== 'Reports & Analytics' &&
                        activePage !== 'My Library' &&
                        activePage !== 'My Profile' &&
                        !(isLibraryOperator && activePage === 'Notifications') && (
                            <form className="ls-global-search"
                                onBlur={(event) => {
                                    if (!event.currentTarget.contains(event.relatedTarget)) setSearchHistoryOpen(false);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Escape') setSearchHistoryOpen(false);
                                }}
                                onSubmit={(event) => {
                                event.preventDefault();
                                setSearchHistoryOpen(false);

                                if (isLibraryOperator) {
                                    if (
                                        activePage !== 'Archiving' &&
                                        activePage !== 'Books Circulation' &&
                                        activePage !== 'Books' &&
                                        activePage !== 'Penalties' &&
                                        activePage !== 'Cataloging' &&
                                        activePage !== 'Members'
                                    ) {
                                        navigateTo('Books');
                                    }

                                    return;
                                }

                                if (user.accessLevel !== 1) return;

                                cancelPendingSearch();

                                if (searchQuery.trim()) {
                                    saveSearchHistory(user.idNumber, searchQuery);
                                }

                                if (activePage === 'Search Books') {
                                    setSelectedBookId(null);
                                    return;
                                }

                                setSearchCategory('');
                                setSearchRequestId((current) => current + 1);
                                navigateTo('Search Books');
                            }}>

                                <Search className="ls-search-icon" size={20} aria-hidden="true" />
                                <input type="search"
                                    placeholder={
                                        activePage === 'Members'
                                            ? 'Search name, ID or email...'
                                            : activePage === 'Search Books'
                                                ? 'Search books...'
                                                : 'Search by title, author, call number or year....'
                                    }
                                    aria-label="Global search" value={searchQuery}
                                    onFocus={() => {
                                        if (user.accessLevel === 1 && activePage === 'Dashboard') {
                                            refreshRecentSearches();
                                            setSearchHistoryOpen(true);
                                        }
                                    }}
                                    onClick={() => {
                                        if (user.accessLevel === 1 && activePage === 'Dashboard') {
                                            refreshRecentSearches();
                                            setSearchHistoryOpen(true);
                                        }
                                    }}
                                    onChange={(event) => {
                                        const query = event.target.value;

                                        if (activePage === 'Search Books' && selectedBookId === null) {
                                            handleCatalogSearchChange(query);
                                        } else {
                                            setSearchQuery(query);
                                        }
                                    }}
                                />
                                {user.accessLevel === 1 &&
    activePage === 'Dashboard' &&
    searchHistoryOpen && (
        <div className="ls-recent-searches">
            <div className="ls-recent-heading">
                <strong>Recent Searches</strong>
                <button
                    type="button"
                    onClick={() => {
                        clearSearchHistory(user.idNumber);
                        refreshRecentSearches();
                    }}
                >
                    Clear all
                </button>
            </div>

            {recentSearches.length === 0 ? (
                <p>No recent searches</p>
            ) : (
                recentSearches.map((record) => (
                    <div
                        className="ls-recent-row"
                        key={record.query}
                    >
                        <button
                            type="button"
                            className="ls-recent-query"
                            onClick={() =>
                                runRecentSearch(record.query)
                            }
                        >
                            <span>{record.query}</span>
                        </button>

                        <button
                            type="button"
                            aria-label="Remove search"
                            onClick={() => {
                                removeSearchHistory(
                                    user.idNumber,
                                    record.query
                                );
                                refreshRecentSearches();
                            }}
                        >
                            ×
                        </button>
                    </div>
                ))
            )}
        </div>
    )}
                          </form>
)}

                                <div className="ls-layout-actions">

                                {/* My History — page action */}
                                {activePage === 'My History' &&
                                    user.accessLevel === 1 &&
                                    selectedBookId === null && (
                                        <div
                                            className="ls-history-actions"
                                            ref={setHistoryActionContainer}
                                        />
                                    )}

                                {selectedBookId !== null && (
                                    <button type="button" className="lu-outline-button"
                                        onClick={closeBookDetails}>
                                        <ArrowLeft size={16} aria-hidden="true" /> Back
                                    </button>
                                )}

                                {/* Head Librarian — View Reports */}
                                {isHeadLibrarian && activePage === 'Executive Dashboard' && (
                                    <button
                                        type="button"
                                        className="lu-primary-button hd-reports-button"
                                        onClick={() => navigateTo('Reports')}
                                    >
                                        View Reports
                                    </button>
                                )}

                            </div>
                        </div>
                        )}
                    </header>

                    {/* Preserve previous page state */}
                    <div className="lu-details-source" hidden={selectedBookId !== null}>
                        <Suspense fallback={<PageLoading />}>
                            {renderPage()}
                        </Suspense>
                    </div>

                    {/* Book details */}
                    {selectedBookId !== null && user.accessLevel === 1 && (
                        <Suspense fallback={<PageLoading />}>
                            <BookDetailsPage
                                key={selectedBookId}
                                bookId={selectedBookId}
                                user={user}
                                isFavorite={favoriteBookIds.includes(selectedBookId)}
                                onToggleFavorite={toggleFavorite}
                                isReserved={reservationData.reservedBookIds.includes(selectedBookId)}
                                borrowedBookIds={loanData.borrowedBookIds}
                                onReserveBook={openReservation}
                                onReadOnline={openOnlineReader}
                            />
                        </Suspense>
                    )}
                </main>
            </div>
        </div>
    );
}
