
import {
    useEffect,
    useRef,
    useState,
    useSyncExternalStore
} from 'react';

import {
    subscribeCatalog,
    getCatalogSnapshot
} from '../../data/books';

import {
    LayoutDashboard,
    Search,
    LibraryBig,
    BookOpen,
    CalendarCheck,
    Library,
    Heart,
    History,
    Bell,
    Book,
    ArrowLeftRight,
    Users,
    ClipboardList,
    Archive,
    Receipt,
    Package,
    ChartNoAxesCombined,
    FileText,
    ShieldCheck,
    Settings,
    ChevronDown,
    PanelLeftClose,
    ArrowLeft
} from 'lucide-react';

import type { User } from '../../types/user';
import type { Loan } from '../../types/loan';

import type {
    Reservation,
    CreateReservationInput,
    ReservationResult
} from '../../types/reservation';

import {
    getUserReservations,
    getReservedBookIds,
    createReservation,
    cancelReservation,
    isActiveReservation
} from '../../services/reservation.service';

import {
    getUserLoans,
    getActiveLoanCount,
    getOutstandingFine,
    getBorrowedBookIds
} from '../../services/loan.service';

import {
    getFavoriteBookIds,
    saveFavoriteBookIds
} from '../../services/favorites.service';

import {
    getUserNotifications,
    getUnreadNotificationCount,
    markNotificationAsRead,
    markAllNotificationsAsRead
} from '../../services/notification.service';

import {
    saveSearchHistory
} from '../../services/search-history.service';

import type {
    LibraryNotification
} from '../../types/notification';

import { getEBookById } from '../../data/ebooks';

import { bookCategories } from '../../data/books';

import MemberManagementPage from
    '../../pages/librarian/MemberManagementPage';

import PersonnelManagementPage from
    '../../pages/head-librarian/PersonnelManagementPage';

import LibraryUserDashboard from
    '../../pages/library-user/LibraryUserDashboard';

import SearchBooksPage from
    '../../pages/library-user/SearchBooksPage';

import BookCategoriesPage from
    '../../pages/library-user/BookCategoriesPage';

import BookDetailsPage from
    '../../pages/library-user/BookDetailsPage';

import FavoritesPage from
    '../../pages/library-user/FavoritesPage';

import BookReservationPage from
    '../../pages/library-user/BookReservationPage';

import MyLibraryPage from
    '../../pages/library-user/MyLibraryPage';

import OnlineReaderPage from
    '../../pages/library-user/OnlineReaderPage';

import MyHistoryPage from
    '../../pages/library-user/MyHistoryPage';

import NotificationsPage from
    '../../pages/library-user/NotificationsPage';

import LibrarianDashboard from
    '../../pages/librarian/LibrarianDashboard';

import BooksManagementPage from
    '../../pages/librarian/BooksManagementPage';

import ArchivingPage from
    '../../pages/librarian/ArchivingPage';

import BooksCirculationPage from
    '../../pages/librarian/BooksCirculationPage';

import BooksReservationPage from
    '../../pages/librarian/BooksReservationPage';

import PenaltiesPage from
    '../../pages/librarian/PenaltiesPage';

import '../../styles/dashboard.css';

/* ========================================
   DASHBOARD PROPERTIES
======================================== */

interface DashboardLayoutProps {
    user: User;
    onLogout: () => void;
}

/* ========================================
   LEVEL 1 NAVIGATION
======================================== */

const libraryUserNavigation = [
    'Dashboard',
    'Search Books',
    'Book Categories',
    'Online Reader',
    'Book Reservation',
    'My Library',
    'Favorites',
    'My History',
    'Notifications'
];

/* ========================================
   LEVEL 2 NAVIGATION
======================================== */

const librarianNavigation = [
    'Dashboard',
    'Books',
    'Books Circulation',
    'Books Reservation',
    'Members',
    'Cataloging',
    'Archiving',
    'Penalties'
];

/* ========================================
   LEVEL 3 NAVIGATION
======================================== */

const headLibrarianNavigation = [
    'Executive Dashboard',
    'Collection Oversight',
    'Inventory',
    'Circulation Oversight',
    'Analytics',
    'Reports',
    'Archive Review',
    'Staff & Users',
    'E-Resources & Accounts',
    'Audit History',
    'Policy Settings',
    'Notifications'
];

/* ========================================
   NAVIGATION ICONS
======================================== */

const navigationIcons: Record<
    string,
    typeof LayoutDashboard
> = {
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

/* ========================================
   LOAD RESERVATION DATA
======================================== */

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
        return {
            reservations: [],
            reservedBookIds: [],
            loadError: true
        };
    }
}

/* ========================================
   LOAD LOAN DATA
======================================== */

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
        return {
            loans: [],
            borrowedBookIds: [],
            loadError: true
        };
    }
}

/* ========================================
   SHARED DASHBOARD LAYOUT
======================================== */

export default function DashboardLayout(
    props: DashboardLayoutProps
) {
    return (
        <DashboardLayoutContent
            key={props.user.idNumber}
            {...props}
        />
    );
}

function DashboardLayoutContent({
    user,
    onLogout
}: DashboardLayoutProps) {

    /* ========================================
    SHARED CATALOG SUBSCRIPTION
    ======================================== */

    useSyncExternalStore(
        subscribeCatalog,
        getCatalogSnapshot
    );

    /* ========================================
       ROLE-BASED NAVIGATION
    ======================================== */

    const isLibrarian =
        user.role === 'librarian' &&
        user.accessLevel === 2;

    const isHeadLibrarian =
        user.role === 'head_librarian' &&
        user.accessLevel === 3;

    const navigation =
        isHeadLibrarian
            ? headLibrarianNavigation
            : isLibrarian
                ? librarianNavigation
                : user.accessLevel === 1
                    ? libraryUserNavigation
                    : ['Dashboard'];

    const homePage = isHeadLibrarian
        ? 'Executive Dashboard'
        : 'Dashboard';

    /* ========================================
       DASHBOARD STATES
    ======================================== */

    const [activePage, setActivePage] =
        useState(homePage);

    const [searchQuery, setSearchQuery] =
        useState('');
    
    /* ========================================
    SEARCH HISTORY REFERENCE
    ======================================== */

    const pendingSearchRef = useRef<{
        query: string;
        timer: number;
    } | null>(null);

    useEffect(() => {

        return () => {

            if (pendingSearchRef.current) {

                window.clearTimeout(
                    pendingSearchRef.current.timer
                );

                pendingSearchRef.current = null;
            }
        };

    }, []);

    const [categoriesOpen, setCategoriesOpen] =
        useState(false);

    const [selectedCategory, setSelectedCategory] =
        useState('');

    const [selectedBookId, setSelectedBookId] =
        useState<string | null>(null);

    const [favoriteBookIds, setFavoriteBookIds] =
        useState<string[]>(() =>
            getFavoriteBookIds(user.idNumber)
        );

    const [searchCategory, setSearchCategory] =
        useState('');

    const [searchRequestId, setSearchRequestId] =
        useState(0);

    const [profileOpen, setProfileOpen] =
        useState(false);

    const [sidebarOpen, setSidebarOpen] =
        useState(false);

    /* ========================================
       RESERVATION STATES
    ======================================== */

    const [reservationData, setReservationData] =
        useState(() =>
            loadReservationData(user.idNumber)
        );

    const [reservationBookId, setReservationBookId] =
        useState('');

    const [reservationRequestId, setReservationRequestId] =
        useState(0);

    /* ========================================
    ONLINE READER STATES
    ======================================== */

    const [readerBookId, setReaderBookId] =
        useState('');

    const [readerRequestId, setReaderRequestId] =
        useState(0);

    /* ========================================
       LOAN STATES
    ======================================== */

    const [loanData, setLoanData] =
        useState(() =>
            loadLoanData(user.idNumber)
        );

    const [loanClock, setLoanClock] =
        useState(() => new Date());

    /* ========================================
       AUTOMATIC LOAN DATA UPDATES
    ======================================== */

    useEffect(() => {

        function refreshLoans() {
            setLoanData(
                loadLoanData(user.idNumber)
            );
        }

        function handleStorage(event: StorageEvent) {
            if (
                event.key === 'librasense:loans' ||
                event.key === null
            ) {
                refreshLoans();
            }
        }

        const timer = window.setInterval(() => {
            setLoanClock(new Date());
        }, 60000);

        window.addEventListener(
            'storage',
            handleStorage
        );

        return () => {
            window.clearInterval(timer);

            window.removeEventListener(
                'storage',
                handleStorage
            );
        };

    }, [user.idNumber]);

    /* ========================================
       DYNAMIC LIBRARY STATISTICS
    ======================================== */

    const unpaidFines = loanData.loadError
        ? null
        : loanData.loans.reduce(
            (total, loan) =>
                total + getOutstandingFine(
                    loan,
                    loanClock
                ),
            0
        );

    const reservationCount =
        reservationData.reservations.filter(
            isActiveReservation
        ).length;

    /* ========================================
       USER INFORMATION
    ======================================== */

    const roleName = user.role
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (letter) =>
            letter.toUpperCase()
        );

    const initials = user.fullName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((name) => name.charAt(0))
        .join('')
        .toUpperCase();


    /* ========================================
    SEARCH HISTORY MANAGEMENT
    ======================================== */

    function cancelPendingSearch() {

        if (pendingSearchRef.current) {

            window.clearTimeout(
                pendingSearchRef.current.timer
            );

            pendingSearchRef.current = null;
        }
    }

    function flushPendingSearch() {

        const pending = pendingSearchRef.current;

        if (!pending) return;

        cancelPendingSearch();

        if (
            user.accessLevel === 1 &&
            pending.query.trim()
        ) {

            saveSearchHistory(
                user.idNumber,
                pending.query
            );
        }
    }

    /* ========================================
    AUTOMATIC CATALOG SEARCH RECORDING
    ======================================== */

    function handleCatalogSearchChange(
        query: string
    ) {

        setSearchQuery(query);

        cancelPendingSearch();

        const normalizedQuery = query.trim();

        if (
            user.accessLevel !== 1 ||
            !normalizedQuery
        ) {
            return;
        }

        const timer = window.setTimeout(() => {

            pendingSearchRef.current = null;

            saveSearchHistory(
                user.idNumber,
                normalizedQuery
            );

        }, 800);

        pendingSearchRef.current = {
            query: normalizedQuery,
            timer
        };
    }

    /* ========================================
       NAVIGATION FUNCTIONS
    ======================================== */

    function navigateTo(
        page: string,
        category = ''
    ) {
        flushPendingSearch();

        setSelectedBookId(null);
        setActivePage(page);
        setProfileOpen(false);
        setSidebarOpen(false);

        if (page === 'Book Categories') {
            setSelectedCategory(category);
            setCategoriesOpen(true);
        }

        if (page === 'Book Reservation') {
            setReservationBookId('');

            setReservationRequestId(
                (current) => current + 1
            );
        }

        if (page === 'Online Reader') {
            setReaderBookId('');

            setReaderRequestId(
                (current) => current + 1
            );
        }
    }

    /* Select book category */

    function selectCategory(category: string) {
        navigateTo('Book Categories', category);
    }

    /* Open Book Details */

    function viewBook(bookId: string) {
        if (user.accessLevel !== 1) return;

        flushPendingSearch();

        setSelectedBookId(bookId);
        setSidebarOpen(false);
        setProfileOpen(false);

        window.scrollTo(0, 0);
    }

    /* Return to previous page */

    function closeBookDetails() {
        setSelectedBookId(null);
    }

    /* ========================================
       FAVORITES MANAGEMENT
    ======================================== */

    function toggleFavorite(bookId: string) {

        if (user.accessLevel !== 1) return;

        const isSaved =
            favoriteBookIds.includes(bookId);

        const updatedFavorites = isSaved
            ? favoriteBookIds.filter(
                (id) => id !== bookId
            )
            : [...favoriteBookIds, bookId];

        const saved = saveFavoriteBookIds(
            user.idNumber,
            updatedFavorites
        );

        if (!saved) {
            window.alert(
                'Unable to update Favorites. Please try again.'
            );

            return;
        }

        setFavoriteBookIds(updatedFavorites);
    }

    /* ========================================
       RESERVATION MANAGEMENT
    ======================================== */

    function openReservation(bookId: string) {

        if (user.accessLevel !== 1) return;

        navigateTo('Book Reservation');
        setReservationBookId(bookId);

        window.scrollTo(0, 0);
    }

    function refreshReservationData() {

        setReservationData(
            loadReservationData(user.idNumber)
        );
    }

    /* ========================================
    OPEN ONLINE READER
    ======================================== */

    function openOnlineReader(bookId: string) {

        if (user.accessLevel !== 1) return;

        const ebook = getEBookById(bookId);

        if (!ebook || ebook.pages.length === 0) {
            return;
        }

        navigateTo('Online Reader');

        setReaderBookId(bookId);

        window.scrollTo(0, 0);
    }

    /* ========================================
       CREATE RESERVATION
    ======================================== */

    function handleCreateReservation(
        input: CreateReservationInput
    ): ReservationResult {

        try {

            const activeLoanCount =
                getActiveLoanCount(user.idNumber);

            const borrowedBookIds =
                getBorrowedBookIds();

            /* Prevent reservation of borrowed books */

            if (borrowedBookIds.includes(input.bookId)) {
                return {
                    success: false,
                    message:
                        'This book is currently borrowed and cannot be reserved.'
                };
            }

            const result = createReservation(
                user,
                input,
                activeLoanCount
            );

            if (result.success) {
                refreshReservationData();
            }

            return result;

        } catch {

            return {
                success: false,
                message:
                    'Unable to verify your borrowing eligibility. Please try again.'
            };
        }
    }

    /* ========================================
       CANCEL RESERVATION
    ======================================== */

    function handleCancelReservation(
        reservationId: string
    ): ReservationResult {

        const result = cancelReservation(
            user.idNumber,
            reservationId
        );

        if (result.success) {
            refreshReservationData();
        }

        return result;
    }

    /* ========================================
    NOTIFICATION DATA
    ======================================== */

    function loadNotificationData(): {
        notifications: LibraryNotification[];
        loadError: boolean;
    } {

        if (user.accessLevel !== 1) {

            return {
                notifications: [],
                loadError: false
            };
        }

        try {

            return {

                notifications: getUserNotifications(
                    user.idNumber,
                    reservationData.reservations,
                    loanData.loans,
                    loanClock
                ),

                loadError:
                    reservationData.loadError ||
                    loanData.loadError

            };

        } catch {

            return {
                notifications: [],
                loadError: true
            };
        }
    }

    const notificationData =
        loadNotificationData();

    const unreadNotificationCount =
        getUnreadNotificationCount(
            notificationData.notifications
        );

    /* ========================================
    MARK NOTIFICATION AS READ
    ======================================== */

    function handleMarkNotificationRead(
        notificationId: string
    ): boolean {

        if (user.accessLevel !== 1) {
            return false;
        }

        const exists =
            notificationData.notifications.some(
                (notification) =>
                    notification.id === notificationId
            );

        if (!exists) {
            return false;
        }

        const success = markNotificationAsRead(
            user.idNumber,
            notificationId
        );

        if (success) {

            setLoanClock(new Date());
        }

        return success;
    }

    /* ========================================
    MARK ALL NOTIFICATIONS AS READ
    ======================================== */

    function handleMarkAllNotificationsRead(): boolean {

        if (user.accessLevel !== 1) {
            return false;
        }

        const success = markAllNotificationsAsRead(
            user.idNumber,
            notificationData.notifications
        );

        if (success) {

            setLoanClock(new Date());
        }

        return success;
    }

    /* ========================================
       PAGE CONTENT RENDERING
    ======================================== */

    function renderPage() {
        
        if (
            activePage === 'Penalties' &&
            isLibrarian
            
        ) {
            return (
                <PenaltiesPage
                    user={user}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    onTransactionChange={() => {
                        setLoanData(
                            loadLoanData(user.idNumber)
                        );

                        setReservationData(
                            loadReservationData(user.idNumber)
                        );

                        setLoanClock(new Date());
                    }}
                />
            );
        }

        if (
            activePage === 'Books Reservation' &&
            isLibrarian
        ) {
            return (
                <BooksReservationPage

                    user={user}

                    searchQuery={searchQuery}

                    onSearchChange={setSearchQuery}

                    onTransactionChange={() => {

                        setReservationData(
                            loadReservationData(user.idNumber)
                        );

                        setLoanData(
                            loadLoanData(user.idNumber)
                        );

                        setLoanClock(new Date());

                    }}

                />
            );
        }

        /* ========================================
        LEVEL 2 — BOOKS CIRCULATION
        ======================================== */

        if (
            activePage === 'Books Circulation' &&
            isLibrarian
        ) {

            return (
                
                <BooksCirculationPage

                    user={user}

                    searchQuery={searchQuery}

                    onSearchChange={setSearchQuery}

                    reservedBookIds={
                        reservationData.reservedBookIds
                    }

                    reservationLoadError={
                        reservationData.loadError
                    }

                    onTransactionChange={() => {

                        setLoanData(
                            loadLoanData(user.idNumber)
                        );

                        setReservationData(
                            loadReservationData(user.idNumber)
                        );

                        setLoanClock(new Date());
                    }}
                />
            );
        }

        /* ========================================
        LEVEL 2 — ARCHIVING MANAGEMENT
        ======================================== */

        if (
            activePage === 'Archiving' &&
            isLibrarian
        ) {

            return (

                <ArchivingPage

                    searchQuery={searchQuery}

                    onSearchChange={setSearchQuery}

                />

            );
        }

        /* ========================================
        LEVEL 2 — BOOKS MANAGEMENT
        ======================================== */

        if (
            activePage === 'Books' &&
            isLibrarian
        ) {

            return (

                <BooksManagementPage

                    searchQuery={searchQuery}

                    onSearchChange={setSearchQuery}

                    reservedBookIds={
                        reservationData.reservedBookIds
                    }

                    borrowedBookIds={
                        loanData.borrowedBookIds
                    }

                    loadError={
                        reservationData.loadError ||
                        loanData.loadError
                    }

                />

            );
        }

        /* ========================================
        LEVEL 2 — LIBRARIAN DASHBOARD
        ======================================== */

        if (
            activePage === 'Dashboard' &&
            isLibrarian
        ) {
            return (
                <LibrarianDashboard
                    user={user}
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
                    onNavigate={navigateTo}
                />
            );
        }

        /* ========================================
        LEVEL 1 NOTIFICATIONS
        ======================================== */

        if (
            activePage === 'Notifications' &&
            user.accessLevel === 1
        ) {

            return (

                <NotificationsPage

                    notifications={
                        notificationData.notifications
                    }

                    loadError={
                        notificationData.loadError
                    }

                    onMarkRead={
                        handleMarkNotificationRead
                    }

                    onMarkAllRead={
                        handleMarkAllNotificationsRead
                    }

                    onNavigate={navigateTo}

                />

            );
        }

        /* ========================================
        MY HISTORY
        ======================================== */

        if (
            activePage === 'My History' &&
            user.accessLevel === 1
        ) {
            return (
                <MyHistoryPage
                    user={user}
                    onNavigate={navigateTo}
                    onReadOnline={openOnlineReader}
                />
            );
        }

        /* ========================================
        ONLINE E-BOOK READER
        ======================================== */

        if (
            activePage === 'Online Reader' &&
            user.accessLevel === 1
        ) {
            return (
                <OnlineReaderPage
                    key={readerRequestId}
                    user={user}
                    initialBookId={readerBookId}
                    onNavigate={navigateTo}
                />
            );
        }

        /* Level 2 Member Management */

        if (
            activePage === 'Members' &&
            isLibrarian
        ) {
            return (
                <MemberManagementPage user={user} />
            );
        }

        /* Level 3 Personnel Management */

        if (
            activePage === 'Staff & Users' &&
            isHeadLibrarian
        ) {
            return (
                <PersonnelManagementPage user={user} />
            );
        }

        /* ========================================
           PROFILE INFORMATION
        ======================================== */

        if (activePage === 'My Profile') {
            return (
                <section className="ls-card">

                    <h2>Personal Information</h2>

                    <div className="ls-profile-details">

                        <p>
                            <strong>Full Name:</strong>
                            {' '}{user.fullName}
                        </p>

                        <p>
                            <strong>ID Number:</strong>
                            {' '}{user.idNumber}
                        </p>

                        <p>
                            <strong>Email:</strong>
                            {' '}{user.email}
                        </p>

                        <p>
                            <strong>Role:</strong>
                            {' '}{roleName}
                        </p>

                        <p>
                            <strong>Access Level:</strong>
                            {' '}{user.accessLevel}
                        </p>

                        <p>
                            <strong>Account Status:</strong>
                            {' '}{user.status}
                        </p>

                    </div>

                </section>
            );
        }

        /* Help and support */

        if (activePage === 'Help & Support') {
            return (
                <section className="ls-card">

                    <h2>How can we help you?</h2>

                    <p>
                        For assistance, please contact
                        the university library.
                    </p>

                </section>
            );
        }

        /* ========================================
           LEVEL 1 DASHBOARD
        ======================================== */

        if (
            activePage === homePage &&
            user.accessLevel === 1
        ) {
            return (
                <LibraryUserDashboard
                    user={user}
                    onNavigate={navigateTo}
                    onViewBook={viewBook}
                    reservedBookIds={
                        reservationData.reservedBookIds
                    }
                    reservationCount={reservationCount}
                    unpaidFines={unpaidFines}
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        /* ========================================
           SEARCH AND AVAILABILITY
        ======================================== */

        if (
            activePage === 'Search Books' &&
            user.accessLevel === 1
        ) {
            return (
                <SearchBooksPage
                    key={searchRequestId}
                    searchQuery={searchQuery}
                    onSearchChange={handleCatalogSearchChange}
                    initialCategory={searchCategory}
                    onCategoryChange={setSearchCategory}
                    onViewBook={viewBook}
                    reservedBookIds={
                        reservationData.reservedBookIds
                    }
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        /* ========================================
           BOOK CATEGORIES
        ======================================== */

        if (
            activePage === 'Book Categories' &&
            user.accessLevel === 1
        ) {
            return (
                <BookCategoriesPage
                    key={selectedCategory}
                    category={selectedCategory}
                    onViewBook={viewBook}
                    reservedBookIds={
                        reservationData.reservedBookIds
                    }
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        /* ========================================
           BOOK RESERVATION
        ======================================== */

        if (
            activePage === 'Book Reservation' &&
            user.accessLevel === 1
        ) {

            if (reservationData.loadError) {
                return (
                    <section
                        className="ls-card"
                        role="alert"
                    >
                        <h2>Reservations unavailable</h2>

                        <p>
                            Unable to load reservation records.
                            Please refresh the page and try again.
                        </p>
                    </section>
                );
            }

            return (
                <BookReservationPage
                    key={reservationRequestId}
                    user={user}
                    reservations={
                        reservationData.reservations
                    }
                    reservedBookIds={
                        reservationData.reservedBookIds
                    }
                    initialBookId={reservationBookId}
                    onCreateReservation={
                        handleCreateReservation
                    }
                    onCancelReservation={
                        handleCancelReservation
                    }
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        /* ========================================
           MY LIBRARY
        ======================================== */

        if (
            activePage === 'My Library' &&
            user.accessLevel === 1
        ) {

            if (
                loanData.loadError ||
                reservationData.loadError
            ) {
                return (
                    <section
                        className="ls-card"
                        role="alert"
                    >
                        <h2>Library records unavailable</h2>

                        <p>
                            Unable to load your library records.
                            Please refresh the page and try again.
                        </p>
                    </section>
                );
            }

            return (
                <MyLibraryPage
                    loans={loanData.loans}
                    reservations={
                        reservationData.reservations
                    }
                    onNavigate={navigateTo}
                    onViewBook={viewBook}
                />
            );
        }

        /* ========================================
           FAVORITES
        ======================================== */

        if (
            activePage === 'Favorites' &&
            user.accessLevel === 1
        ) {
            return (
                <FavoritesPage
                    favoriteBookIds={favoriteBookIds}
                    onToggleFavorite={toggleFavorite}
                    onViewBook={viewBook}
                    onNavigate={navigateTo}
                    reservedBookIds={
                        reservationData.reservedBookIds
                    }
                    borrowedBookIds={loanData.borrowedBookIds}
                />
            );
        }

        /* Other role dashboards */

        if (activePage === homePage) {
            return (
                <section className="ls-welcome">

                    <h2>
                        Welcome, {user.fullName}!
                    </h2>

                    <p>
                        Your gateway to campus resources.
                    </p>

                    <span>
                        {roleName} · Access Level
                        {' '}{user.accessLevel}
                    </span>

                </section>
            );
        }

        /* Modules not yet implemented */

        return (
            <section className="ls-card">

                <h2>{activePage}</h2>

                <p>
                    This module is currently under development.
                </p>

            </section>
        );
    }

    /* ========================================
       DASHBOARD INTERFACE
    ======================================== */

    return (
        <div className="ls-dashboard">

            {/* Mobile sidebar overlay */}

            <button
                type="button"
                className={`ls-sidebar-overlay ${
                    sidebarOpen ? 'is-visible' : ''
                }`}
                aria-label="Close navigation"
                aria-hidden={!sidebarOpen}
                tabIndex={-1}
                onClick={() => setSidebarOpen(false)}
            />

            {/* ========================================
                SIDEBAR
            ======================================== */}

            <aside
                id="ls-sidebar-panel"
                className={`ls-sidebar ${
                    sidebarOpen ? 'is-expanded' : ''
                }`}
            >

                <div className="ls-sidebar-header">

                    <div className="ls-brand">

                        <div className="ls-brand-icon">
                            <BookOpen
                                size={24}
                                strokeWidth={1.7}
                                aria-hidden="true"
                            />
                        </div>

                        <span>LibraSense</span>

                    </div>

                    <button
                        type="button"
                        className="ls-mobile-toggle"
                        aria-label="Close sidebar"
                        title="Hide sidebar"
                        onClick={() =>
                            setSidebarOpen(false)
                        }
                    >
                        <PanelLeftClose
                            size={20}
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />
                    </button>

                </div>

                {/* Role-based navigation */}

                <nav
                    id="ls-navigation"
                    aria-label="Dashboard navigation"
                    className={`ls-navigation ${
                        sidebarOpen ? 'is-open' : ''
                    }`}
                >

                    {navigation.map((page) => {

                        const Icon =
                            navigationIcons[page] ||
                            LayoutDashboard;

                        const isCategoryMenu =
                            page === 'Book Categories' &&
                            user.accessLevel === 1;

                        return (
                            <div
                                className="ls-nav-group"
                                key={page}
                            >

                                <button
                                    type="button"
                                    className={`ls-nav-item ${
                                        activePage === page
                                            ? 'is-active'
                                            : ''
                                    }`}
                                    aria-current={
                                        activePage === page
                                            ? 'page'
                                            : undefined
                                    }
                                    aria-expanded={
                                        isCategoryMenu
                                            ? categoriesOpen
                                            : undefined
                                    }
                                    aria-controls={
                                        isCategoryMenu
                                            ? 'ls-category-submenu'
                                            : undefined
                                    }
                                    onClick={() => {

                                        if (isCategoryMenu) {

                                            setSelectedBookId(null);

                                            if (
                                                activePage !==
                                                'Book Categories'
                                            ) {
                                                setActivePage(
                                                    'Book Categories'
                                                );

                                                setSelectedCategory('');
                                                setCategoriesOpen(true);
                                                setProfileOpen(false);

                                            } else {

                                                setCategoriesOpen(
                                                    (current) => !current
                                                );
                                            }

                                        } else {

                                            navigateTo(page);
                                        }
                                    }}
                                >

                                    <Icon
                                        className="ls-nav-icon"
                                        size={19}
                                        strokeWidth={1.8}
                                        aria-hidden="true"
                                    />

                                    
                                <span className="ls-nav-label">
                                    {page}
                                </span>

                                {/* Unread notification counter */}

                                {page === 'Notifications' &&
                                    user.accessLevel === 1 &&
                                    unreadNotificationCount > 0 && (

                                        <span
                                            className="ls-notification-count"
                                            aria-label={
                                                `${unreadNotificationCount} unread notifications`
                                            }
                                        >

                                            {unreadNotificationCount > 99
                                                ? '99+'
                                                : unreadNotificationCount}

                                        </span>

                                    )}


                                    {isCategoryMenu && (
                                        <ChevronDown
                                            size={16}
                                            className={`ls-category-arrow ${
                                                categoriesOpen
                                                    ? 'is-open'
                                                    : ''
                                            }`}
                                            aria-hidden="true"
                                        />
                                    )}

                                </button>

                                {/* Book Categories submenu */}

                                {isCategoryMenu && (

                                    <div
                                        id="ls-category-submenu"
                                        className="ls-category-submenu"
                                        hidden={!categoriesOpen}
                                    >

                                        {/* All Categories */}

                                        <button
                                            type="button"
                                            className={`ls-category-item ${
                                                activePage ===
                                                'Book Categories' &&
                                                selectedCategory === ''
                                                    ? 'is-selected'
                                                    : ''
                                            }`}
                                            onClick={() =>
                                                selectCategory('')
                                            }
                                        >
                                            All Categories
                                        </button>

                                        {/* Individual categories */}

                                        {bookCategories.map(
                                            (category) => (

                                                <button
                                                    type="button"
                                                    key={category}
                                                    className={`ls-category-item ${
                                                        activePage ===
                                                        'Book Categories' &&
                                                        selectedCategory ===
                                                        category
                                                            ? 'is-selected'
                                                            : ''
                                                    }`}
                                                    onClick={() =>
                                                        selectCategory(
                                                            category
                                                        )
                                                    }
                                                >
                                                    {category}
                                                </button>

                                            )
                                        )}

                                    </div>

                                )}

                            </div>
                        );
                    })}

                </nav>

            </aside>

            {/* ========================================
                MAIN DASHBOARD AREA
            ======================================== */}

            <div className="ls-main">

                {/* ========================================
                    TOP NAVIGATION BAR
                ======================================== */}

                <header className="ls-topbar">

                    {/* Mobile hamburger menu */}

                    <button
                        type="button"
                        className="ls-header-menu"
                        aria-label="Open navigation"
                        aria-expanded={sidebarOpen}
                        aria-controls="ls-sidebar-panel"
                        onClick={() =>
                            setSidebarOpen(true)
                        }
                    >

                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            aria-hidden="true"
                        >
                            <path d="M4 6h16" />
                            <path d="M4 12h16" />
                            <path d="M4 18h16" />
                        </svg>

                    </button>

                    <span className="ls-mobile-brand">
                        LibraSense
                    </span>

                    {/* Global search */}

                    <form
                        className="ls-global-search"                       
                        onSubmit={(event) => {

                            event.preventDefault();

                            if (isLibrarian) {

                                if (
                                    activePage !== 'Archiving' &&
                                    activePage !== 'Books Circulation' &&
                                    activePage !== 'Books Reservation' &&
                                    activePage !== 'Penalties'
                                ) {
                                    navigateTo('Books');
                                }

                                return;
                            }

                            if (user.accessLevel !== 1) return;
                            
                            cancelPendingSearch();

                            if (searchQuery.trim()) {
                                saveSearchHistory(
                                    user.idNumber,
                                    searchQuery
                                );
                            }

                            if (activePage === 'Search Books') {
                                setSelectedBookId(null);
                                return;
                            }

                            setSearchCategory('');

                            setSearchRequestId(
                                (current) => current + 1
                            );

                            navigateTo('Search Books');
                        }}

                    >

                        <input
                            type="search"
                            placeholder={
                                activePage === 'Search Books'
                                    ? 'Search books...'
                                    : 'What do you want to find?'
                            }
                            aria-label="Global search"
                            value={searchQuery}                    
                            onChange={(event) => {

                                const query = event.target.value;

                                if (
                                    activePage === 'Search Books' &&
                                    selectedBookId === null
                                ) {

                                    handleCatalogSearchChange(query);

                                } else {

                                    setSearchQuery(query);
                                }
                            }}
                        />
                    </form>

                    {/* ========================================
                        PROFILE MENU
                    ======================================== */}

                    <div
                        className="ls-profile"
                        onKeyDown={(event) => {

                            if (event.key === 'Escape') {
                                setProfileOpen(false);
                            }

                        }}
                        onBlur={(event) => {

                            if (!event.currentTarget.contains(
                                event.relatedTarget
                            )) {
                                setProfileOpen(false);
                            }

                        }}
                    >

                        <button
                            type="button"
                            className="ls-profile-button"
                            aria-label={
                                `Open profile for ${user.fullName}`
                            }
                            aria-expanded={profileOpen}
                            aria-controls="ls-profile-menu"
                            onClick={() =>
                                setProfileOpen(!profileOpen)
                            }
                        >

                            <span className="ls-avatar">
                                {initials}
                            </span>

                            <span className="ls-profile-name">

                                <strong>
                                    {user.fullName}
                                </strong>

                                <small>
                                    {roleName}
                                </small>

                            </span>

                        </button>

                        {profileOpen && (

                            <div
                                id="ls-profile-menu"
                                className="ls-profile-menu"
                            >

                                <button
                                    type="button"
                                    onClick={() =>
                                        navigateTo('My Profile')
                                    }
                                >
                                    My Profile
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        navigateTo('Help & Support')
                                    }
                                >
                                    Help & Support
                                </button>

                                <button
                                    type="button"
                                    className="ls-logout"
                                    onClick={onLogout}
                                >
                                    Log Out
                                </button>

                            </div>

                        )}

                    </div>

                </header>

                {/* ========================================
                    PAGE CONTENT
                ======================================== */}

                <main className="ls-content">

                    <div className="ls-page-heading ls-heading-row">

                        <div>

                            <h1>
                                {selectedBookId !== null
                                    ? 'Book Details'
                                    : activePage === 'Search Books'
                                        ? 'Search & Availability'
                                        : activePage === 'Book Categories'
                                            ? selectedCategory ||
                                                'All Book Categories'
                                            : activePage}
                            </h1>

                            <p>
                                {activePage === 'Book Categories'
                                    ? `Home / Book Categories${
                                        selectedCategory
                                            ? ` / ${selectedCategory}`
                                            : ''
                                    }`
                                    : `Home / ${activePage}`}

                                {selectedBookId !== null &&
                                    ' / Book Details'}
                            </p>

                        </div>

                        {/* Book Details Back button */}

                        {selectedBookId !== null && (

                            <button
                                type="button"
                                className="lu-outline-button"
                                onClick={closeBookDetails}
                            >
                                <ArrowLeft
                                    size={16}
                                    aria-hidden="true"
                                />

                                Back
                            </button>

                        )}

                        {/* Search page Categories button */}

                        {selectedBookId === null &&
                            user.accessLevel === 1 &&
                            activePage === 'Search Books' && (

                                <button
                                    type="button"
                                    className="lu-outline-button"
                                    onClick={() =>
                                        navigateTo('Book Categories')
                                    }
                                >
                                    Categories
                                </button>

                            )}

                        {/* Categories page Search button */}

                        {selectedBookId === null &&
                            user.accessLevel === 1 &&
                            activePage === 'Book Categories' && (

                                <button
                                    type="button"
                                    className="lu-outline-button"
                                    onClick={() => {

                                        setSearchQuery('');

                                        setSearchCategory(
                                            selectedCategory
                                        );

                                        setSearchRequestId(
                                            (current) => current + 1
                                        );

                                        navigateTo('Search Books');

                                    }}
                                >

                                    <Search
                                        size={16}
                                        aria-hidden="true"
                                    />

                                    Search

                                </button>

                            )}

                    </div>

                    {/* ========================================
                        PRESERVE PREVIOUS PAGE STATE
                    ======================================== */}

                    <div
                        className="lu-details-source"
                        hidden={selectedBookId !== null}
                    >

                        {renderPage()}

                    </div>

                    {/* ========================================
                        DEDICATED BOOK DETAILS PAGE
                    ======================================== */}

                    {selectedBookId !== null &&
                        user.accessLevel === 1 && (
           
                            <BookDetailsPage
                                bookId={selectedBookId}
                                user={user}
                                isFavorite={
                                    favoriteBookIds.includes(selectedBookId)
                                }
                                onToggleFavorite={toggleFavorite}
                                isReserved={
                                    reservationData.reservedBookIds
                                        .includes(selectedBookId)
                                }
                                borrowedBookIds={
                                    loanData.borrowedBookIds
                                }
                                onReserveBook={openReservation}
                                onReadOnline={openOnlineReader}
                            />
                        )}

                </main>

            </div>

        </div>
    );
}
