
import { useState } from 'react';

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
    Settings
} from 'lucide-react';


import type { User } from '../../types/user';

import MemberManagementPage from
    '../../pages/librarian/MemberManagementPage';

import PersonnelManagementPage from
    '../../pages/head-librarian/PersonnelManagementPage';

import '../../styles/dashboard.css';

interface DashboardLayoutProps {
    user: User;
    onLogout: () => void;
}

/* Level 1 navigation */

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

/* Level 2 navigation */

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

/* Level 3 navigation */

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


/* Navigation icons */

const navigationIcons: Record<string, typeof LayoutDashboard> = {
    // Shared and Level 1

    'Dashboard': LayoutDashboard,
    'Search Books': Search,
    'Book Categories': LibraryBig,
    'Online Reader': BookOpen,
    'Book Reservation': CalendarCheck,
    'My Library': Library,
    'Favorites': Heart,
    'My History': History,
    'Notifications': Bell,

    // Level 2

    'Books': Book,
    'Books Circulation': ArrowLeftRight,
    'Books Reservation': CalendarCheck,
    'Members': Users,
    'Cataloging': ClipboardList,
    'Archiving': Archive,
    'Penalties': Receipt,

    // Level 3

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


export default function DashboardLayout({
    user,
    onLogout
}: DashboardLayoutProps) {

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

    const [activePage, setActivePage] =
        useState(homePage);

    const [profileOpen, setProfileOpen] =
        useState(false);

    const [sidebarOpen, setSidebarOpen] =
        useState(false);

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

    function navigateTo(page: string) {
        setActivePage(page);
        setProfileOpen(false);
        setSidebarOpen(false);
    }

    function renderPage() {

        /* Existing member management */

        if (
            activePage === 'Members' &&
            isLibrarian
        ) {
            return <MemberManagementPage user={user} />;
        }

        /* Existing personnel management */

        if (
            activePage === 'Staff & Users' &&
            isHeadLibrarian
        ) {
            return <PersonnelManagementPage user={user} />;
        }

        /* Profile information */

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

        /* Dashboard home */

        if (activePage === homePage) {
            return (
                <section className="ls-welcome">
                    <h2>Welcome, {user.fullName}!</h2>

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

    return (
        <div className="ls-dashboard">

            {/* Sidebar */}

            <aside className="ls-sidebar">

                <div className="ls-sidebar-header">

                    <div className="ls-brand">
                        <span>LibraSense</span>

                        <svg
                            width="25"
                            height="25"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M12 7C9 4 5 4 2 5v14c4-1 7-1 10 2 3-3 6-3 10-2V5c-3-1-7-1-10 2Z" />
                            <path d="M12 7v14" />
                        </svg>
                    </div>

                    <button
                        type="button"
                        className="ls-mobile-toggle"
                        aria-label="Toggle navigation"
                        aria-expanded={sidebarOpen}
                        aria-controls="ls-navigation"
                        onClick={() =>
                            setSidebarOpen(!sidebarOpen)
                        }
                    >
                        ☰
                    </button>
                </div>

                <nav
                    id="ls-navigation"
                    aria-label="Dashboard navigation"
                    className={`ls-navigation ${
                        sidebarOpen ? 'is-open' : ''
                    }`}
                >
                    
                {navigation.map((page) => {

                    const Icon =
                        navigationIcons[page] || LayoutDashboard;

                    return (
                        <button
                            key={page}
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
                            onClick={() => navigateTo(page)}
                        >
                            <Icon
                                className="ls-nav-icon"
                                size={19}
                                strokeWidth={1.8}
                                aria-hidden="true"
                            />

                            <span>{page}</span>
                        </button>
                    );
                })}

                </nav>
            </aside>

            {/* Main dashboard area */}

            <div className="ls-main">

                <header className="ls-topbar">

                    <div className="ls-global-search">
                        <input
                            type="search"
                            placeholder="What do you want to find?"
                            aria-label="Global search"
                            disabled
                        />
                    </div>

                    {/* Profile button */}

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
                                <strong>{user.fullName}</strong>
                                <small>{roleName}</small>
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

                {/* Page content */}

                <main className="ls-content">

                    <div className="ls-page-heading">
                        <h1>{activePage}</h1>

                        <p>Home / {activePage}</p>
                    </div>

                    {renderPage()}

                </main>
            </div>
        </div>
    );
}
