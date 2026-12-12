import { useState } from 'react';

import type { User } from '../types/user';

import LibraryUserDashboard from
    '../pages/library-user/LibraryUserDashboard';

import LibrarianDashboard from
    '../pages/librarian/LibrarianDashboard';

import HeadLibrarianDashboard from
    '../pages/head-librarian/HeadLibrarianDashboard';

import '../styles/dashboard-home.css';

import {
    libraryUserNavigation,
    librarianNavigation,
    headLibrarianNavigation
} from '../data/navigation';

import MemberManagementPage from
    '../pages/librarian/MemberManagementPage';

import PersonnelManagementPage from
    '../pages/head-librarian/PersonnelManagementPage';

import '../styles/dashboard.css';

interface DashboardLayoutProps {
    user: User;
    onLogout: () => void;
}

export default function DashboardLayout({
    user,
    onLogout
}: DashboardLayoutProps) {
    const [activePage, setActivePage] =
        useState('dashboard');

    const [menuOpen, setMenuOpen] =
        useState(false);

    const [profileOpen, setProfileOpen] =
        useState(false);

    const roleNames = {
        student: 'Student',
        faculty: 'Faculty',
        staff: 'Staff',
        librarian: 'Librarian',
        library_staff: 'Library Staff',
        head_librarian: 'Head Librarian'
    };

    const roleName = roleNames[user.role];

    const canManageMembers =
        user.role === 'librarian' &&
        user.accessLevel === 2;

    const canManagePersonnel =
        user.role === 'head_librarian' &&
        user.accessLevel === 3;

    const navigation =
        user.accessLevel === 3
            ? headLibrarianNavigation
            : user.accessLevel === 2
                ? librarianNavigation.filter(
                    (item) =>
                        item.id !== 'members' ||
                        canManageMembers
                )
                : libraryUserNavigation;

    const initials = user.fullName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((name) => name[0])
        .join('')
        .toUpperCase();

    const pageTitle =
    activePage === 'dashboard'
        ? user.accessLevel === 3
            ? 'Executive Dashboard'
            : user.accessLevel === 2
                ? `Welcome ${roleName}`
                : `${roleName} Dashboard`
        : activePage === 'settings'
            ? 'Settings'
            : activePage === 'support'
                ? 'Help & Support'
                : navigation.find(
                    (item) => item.id === activePage
                )?.label ?? 'Dashboard';

    function navigate(page: string) {
        setActivePage(page);
        setMenuOpen(false);
        setProfileOpen(false);
    }

    function renderContent() {

        if (activePage === 'dashboard') {
            if (user.accessLevel === 3) {
                return <HeadLibrarianDashboard />;
            }

            if (user.accessLevel === 2) {
                return <LibrarianDashboard />;
            }

            return (
                <LibraryUserDashboard
                    user={user}
                    onNavigate={navigate}
                />
            );
        }

        if (
            activePage === 'members' &&
            canManageMembers
        ) {
            return <MemberManagementPage user={user} />;
        }

        if (
            activePage === 'personnel' &&
            canManagePersonnel
        ) {
            return <PersonnelManagementPage user={user} />;
        }


        if (activePage === 'settings') {
            return (
                <section className="dashboard-card">
                    <h3>Profile Information</h3>

                    <dl className="account-details">
                        <div>
                            <dt>Full Name</dt>
                            <dd>{user.fullName}</dd>
                        </div>

                        <div>
                            <dt>ID Number</dt>
                            <dd>{user.idNumber}</dd>
                        </div>

                        <div>
                            <dt>Email</dt>
                            <dd>{user.email}</dd>
                        </div>

                        <div>
                            <dt>Account Role</dt>
                            <dd>{roleName}</dd>
                        </div>
                    </dl>
                </section>
            );
        }

        if (activePage === 'support') {
            return (
                <section className="dashboard-card">
                    <h3>Help & Support</h3>

                    <p>
                        For assistance with library services,
                        contact the library personnel.
                    </p>
                </section>
            );
        }

        return (
            <section className="dashboard-card module-placeholder">
                <span aria-hidden="true">▤</span>

                <h3>{pageTitle}</h3>

                <p>
                    This module is currently under development.
                </p>

                <button
                    className="dashboard-primary-button"
                    onClick={() => navigate('dashboard')}
                >
                    Back to Dashboard
                </button>
            </section>
        );
    }

    return (
        <div className="dashboard-shell">
            <aside
                id="dashboard-sidebar"
                className={
                    menuOpen
                        ? 'dashboard-sidebar is-open'
                        : 'dashboard-sidebar'
                }
            >
                <div className="dashboard-brand">
    <div className="dashboard-brand-title">
        <span>LibraSense</span>

        <svg
            className="dashboard-brand-icon"
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path
                d="M16 10
                   C12 6 8 5 3 5
                   V24
                   C8 23 12 25 16 28
                   C20 25 24 23 29 24
                   V5
                   C24 5 20 6 16 10Z"
            />

            <path
                className="book-icon-accent"
                d="M16 10V28
                   M3 9H1V28H16
                   M29 9H31V28H16"
            />
        </svg>
    </div>

    <small>MSU Naawan E-Library</small>
</div>

                <nav
                    className="dashboard-navigation"
                    aria-label="Main navigation"
                >
                    {navigation.map((item) => (
                        <button
                            key={item.id}
                            className={
                                activePage === item.id
                                    ? 'dashboard-nav-item active'
                                    : 'dashboard-nav-item'
                            }
                            aria-current={
                                activePage === item.id
                                    ? 'page'
                                    : undefined
                            }
                            onClick={() =>
                                navigate(item.id)
                            }
                        >
                            <span
                                className="dashboard-nav-icon"
                                aria-hidden="true"
                            >
                                {item.icon}
                            </span>

                            <span>{item.label}</span>
                        </button>
                    ))}
                </nav>

                <div className="dashboard-sidebar-footer">
                    <button
                        className="dashboard-nav-item"
                        onClick={() => navigate('settings')}
                    >
                        <span aria-hidden="true">⚙</span>
                        Settings
                    </button>

                    <button
                        className="dashboard-nav-item"
                        onClick={() => navigate('support')}
                    >
                        <span aria-hidden="true">ⓘ</span>
                        Help & Support
                    </button>

                    <button
                        className="dashboard-nav-item"
                        onClick={onLogout}
                    >
                        <span aria-hidden="true">⇥</span>
                        Log Out
                    </button>
                </div>
            </aside>

            {menuOpen && (
                <button
                    className="dashboard-overlay"
                    aria-label="Close navigation"
                    onClick={() => setMenuOpen(false)}
                />
            )}

            <div className="dashboard-workspace">
                <header className="dashboard-header">
                    <div className="dashboard-header-left">
                        <button
                            className="mobile-menu-button"
                            aria-label="Toggle navigation"
                            aria-expanded={menuOpen}
                            aria-controls="dashboard-sidebar"
                            onClick={() =>
                                setMenuOpen(!menuOpen)
                            }
                        >
                            ☰
                        </button>

                        <form
                            className="dashboard-global-search"
                            onSubmit={(event) => {
                                event.preventDefault();

                                const form = new FormData(event.currentTarget);

                                const query = String(
                                    form.get('query') ?? ''
                                ).trim().toLowerCase();

                                if (!query) return;

                                const match = navigation.find((item) =>
                                    item.label.toLowerCase().includes(query)
                                );

                                if (match) {
                                    navigate(match.id);
                                } else {
                                    window.alert('No matching navigation page.');
                                }
                            }}
                        >
                            <input
                                type="search"
                                name="query"
                                aria-label="Find a navigation page"
                                placeholder="What do you want to find?"
                            />
                        </form>
                    </div>

                    <div className="dashboard-profile">
                        <button
                            className="dashboard-profile-button"
                            aria-expanded={profileOpen}
                            onClick={() =>
                                setProfileOpen(!profileOpen)
                            }
                        >
                            <span className="dashboard-avatar">
                                {initials}
                            </span>

                            <span className="dashboard-profile-info">
                                <strong>{user.fullName}</strong>
                                <small>{roleName}</small>
                            </span>

                        </button>

                        {profileOpen && (
                            <div className="dashboard-profile-menu">
                                <button
                                    onClick={() =>
                                        navigate('settings')
                                    }
                                >
                                    My Account
                                </button>

                                <button
                                    onClick={() =>
                                        navigate('support')
                                    }
                                >
                                    Help & Support
                                </button>

                                <button onClick={onLogout}>
                                    Log Out
                                </button>
                            </div>
                        )}
                    </div>
                </header>

                <main className="dashboard-content">
                    <div className="dashboard-page-heading home-page-heading">
                        <div>
                            <h1>{pageTitle}</h1>

                            <p>
                                Home / {
                                    activePage === 'dashboard'
                                        ? 'Dashboard'
                                        : pageTitle
                                }
                            </p>
                        </div>

                        {activePage === 'dashboard' &&
                            user.accessLevel === 1 && (
                                <button
                                    className="dashboard-primary-button"
                                    onClick={() => navigate('search')}
                                >
                                    Browse Books
                                </button>
                            )}

                        {activePage === 'dashboard' &&
                            user.accessLevel === 3 && (
                                <button
                                    className="dashboard-primary-button"
                                    onClick={() => navigate('reports')}
                                >
                                    View Reports
                                </button>
                            )}
                    </div>

                    {renderContent()}
                </main>
            </div>
        </div>
    );
}