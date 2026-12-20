
import { useState } from 'react';

import {
    Bell,
    CalendarCheck,
    BookOpen,
    Clock,
    AlertCircle,
    Receipt,
    CheckCircle,
    CheckCheck,
    ArrowRight,
    Info
} from 'lucide-react';

import type {
    LibraryNotification,
    NotificationType
} from '../../types/notification';

import '../../styles/library-user.css';
import '../../styles/notifications.css';

/* ========================================
   NOTIFICATION PROPERTIES
======================================== */

interface NotificationsPageProps {
    notifications: readonly LibraryNotification[];
    loadError?: boolean;
    isStaff?: boolean;

    onMarkRead: (
        notificationId: string
    ) => boolean;

    onMarkAllRead: () => boolean;

    onNavigate: (page: string) => void;
}

type NotificationFilter =
    | 'all'
    | 'unread';

/* ========================================
   NOTIFICATION ICONS
======================================== */

const notificationIcons: Record<
    NotificationType,
    typeof Bell
> = {
    reservation: CalendarCheck,
    borrowing: BookOpen,
    'due-reminder': Clock,
    overdue: AlertCircle,
    fine: Receipt,
    return: CheckCircle,
    system: Info
};

/* ========================================
   FORMAT NOTIFICATION DATE
======================================== */

function formatNotificationDate(
    value: string
): string {

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
        return 'Date unavailable';
    }

    return new Intl.DateTimeFormat('en-PH', {

        timeZone: 'Asia/Manila',

        month: 'short',
        day: 'numeric',
        year: 'numeric',

        hour: 'numeric',
        minute: '2-digit',
        hour12: true

    }).format(date);
}

/* ========================================
   NOTIFICATIONS COMPONENT
======================================== */

export default function NotificationsPage({

    notifications,
    loadError = false,
    isStaff = false,
    onMarkRead,
    onMarkAllRead,
    onNavigate

}: NotificationsPageProps) {

    /* ========================================
       NOTIFICATION STATES
    ======================================== */

    const [filter, setFilter] =
        useState<NotificationFilter>('all');

    const [feedback, setFeedback] =
        useState<{
            type: 'success' | 'error';
            message: string;
        } | null>(null);

    /* ========================================
       NOTIFICATION COUNTS
    ======================================== */

    const unreadCount = notifications.filter(
        (notification) =>
            !notification.isRead
    ).length;

    const displayedNotifications =
        filter === 'unread'

            ? notifications.filter(
                (notification) =>
                    !notification.isRead
            )

            : notifications;

    /* ========================================
       MARK INDIVIDUAL NOTIFICATION AS READ
    ======================================== */

    function handleMarkRead(
        notificationId: string
    ) {

        const success =
            onMarkRead(notificationId);

        if (!success) {

            setFeedback({
                type: 'error',
                message:
                    'Unable to update notification. Please try again.'
            });

            return;
        }

        setFeedback(null);
    }

    /* ========================================
       MARK ALL NOTIFICATIONS AS READ
    ======================================== */

    function handleMarkAllRead() {

        const success = onMarkAllRead();

        setFeedback({

            type: success
                ? 'success'
                : 'error',

            message: success
                ? 'All notifications have been marked as read.'
                : 'Unable to update notifications. Please try again.'

        });
    }

    /* ========================================
       OPEN RELATED PAGE
    ======================================== */

    function handleOpenNotification(
        notification: LibraryNotification
    ) {

        if (!notification.isRead) {

            const success = onMarkRead(
                notification.id
            );

            if (!success) {

                setFeedback({
                    type: 'error',
                    message:
                        'Unable to update notification. Please try again.'
                });

                return;
            }
        }

        setFeedback(null);

        if (notification.relatedPage) {

            onNavigate(
                notification.relatedPage
            );
        }
    }

    return (
        <div className="nt-page">

            {/* ========================================
                NOTIFICATION SUMMARY
            ======================================== */}

            <section className="lu-section nt-summary">

                <div className="nt-summary-info">

                    <div className="nt-summary-icon">

                        <Bell
                            size={25}
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />

                    </div>

                    <div>

                        <h2>Library Alerts</h2>

                        <p>
                            {isStaff
                                ? 'Stay updated on reservation requests, overdue books, and library activity.'
                                : 'Stay updated on your library activities, reservations, and borrowing deadlines.'}
                        </p>

                    </div>

                </div>

                <span
                    className="nt-unread-count"
                    aria-live="polite"
                >

                    {unreadCount}{' '}
                    unread

                </span>

            </section>

            {/* ========================================
                FEEDBACK MESSAGE
            ======================================== */}

            {feedback && (

                <div
                    className={`nt-feedback ${feedback.type}`}
                    role={
                        feedback.type === 'error'
                            ? 'alert'
                            : 'status'
                    }
                >

                    {feedback.message}

                </div>

            )}

            {/* ========================================
                LOAD ERROR
            ======================================== */}

            {loadError && (

                <div
                    className="nt-load-error"
                    role="alert"
                >

                    <AlertCircle
                        size={19}
                        aria-hidden="true"
                    />

                    <p>
                        Some notifications could not
                        be loaded. Please refresh
                        the page and try again.
                    </p>

                </div>

            )}

            {/* ========================================
                NOTIFICATION LIST
            ======================================== */}

            <section className="lu-section nt-panel">

                <div className="nt-toolbar">

                    {/* Notification filters */}

                    <div
                        className="nt-filters"
                        role="group"
                        aria-label="Filter notifications"
                    >

                        <button
                            type="button"
                            className={`nt-filter ${
                                filter === 'all'
                                    ? 'is-active'
                                    : ''
                            }`}
                            aria-pressed={
                                filter === 'all'
                            }
                            onClick={() =>
                                setFilter('all')
                            }
                        >

                            All

                            <span>
                                {notifications.length}
                            </span>

                        </button>

                        <button
                            type="button"
                            className={`nt-filter ${
                                filter === 'unread'
                                    ? 'is-active'
                                    : ''
                            }`}
                            aria-pressed={
                                filter === 'unread'
                            }
                            onClick={() =>
                                setFilter('unread')
                            }
                        >

                            Unread

                            <span>
                                {unreadCount}
                            </span>

                        </button>

                    </div>

                    {/* Mark all notifications as read */}

                    <button
                        type="button"
                        className="lu-outline-button nt-mark-all"
                        disabled={unreadCount === 0}
                        onClick={handleMarkAllRead}
                    >

                        <CheckCheck
                            size={17}
                            aria-hidden="true"
                        />

                        Mark All Read

                    </button>

                </div>

                {/* ========================================
                    EMPTY NOTIFICATION STATE
                ======================================== */}

                {displayedNotifications.length === 0 ? (

                    <div className="nt-empty-state">

                        <div className="nt-empty-icon">

                            {filter === 'unread' ? (

                                <CheckCircle
                                    size={34}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />

                            ) : (

                                <Bell
                                    size={34}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />

                            )}

                        </div>

                        <h3>

                            {loadError

                                ? 'Notifications unavailable'

                                : filter === 'unread'

                                    ? "You're all caught up!"

                                    : 'No notifications yet'}

                        </h3>

                        <p>

                            {loadError

                                ? 'Unable to retrieve some library alerts.'

                                : filter === 'unread'

                                    ? 'You have no unread notifications.'

                                    : isStaff
                                        ? 'New reservation requests and library alerts will appear here.'
                                        : 'Updates about your library activities will appear here.'}

                        </p>

                    </div>

                ) : (

                    /* ========================================
                       NOTIFICATION RECORDS
                    ======================================== */

                    <div className="nt-list">

                        {displayedNotifications.map(
                            (notification) => {

                                const Icon =
                                    notificationIcons[
                                        notification.type
                                    ];

                                return (

                                    <article
                                        key={notification.id}
                                        className={`nt-record ${
                                            notification.isRead
                                                ? 'is-read'
                                                : 'is-unread'
                                        }`}
                                    >

                                        {/* Notification icon */}

                                        <div
                                            className={`nt-record-icon type-${notification.type}`}
                                        >

                                            <Icon
                                                size={21}
                                                strokeWidth={1.8}
                                                aria-hidden="true"
                                            />

                                        </div>

                                        {/* Notification information */}

                                        <div className="nt-record-content">

                                            <div className="nt-record-heading">

                                                <h3>

                                                    {notification.title}

                                                </h3>

                                                {!notification.isRead && (

                                                    <span
                                                        className="nt-unread-dot"
                                                        aria-label="Unread notification"
                                                    />

                                                )}

                                            </div>

                                            <p>

                                                {notification.message}

                                            </p>

                                            <time
                                                dateTime={
                                                    notification.createdAt
                                                }
                                            >

                                                {formatNotificationDate(
                                                    notification.createdAt
                                                )}

                                            </time>

                                            {/* Notification actions */}

                                            <div className="nt-record-actions">

                                                {notification.relatedPage && (

                                                    <button
                                                        type="button"
                                                        className="nt-action-button"
                                                        onClick={() =>
                                                            handleOpenNotification(
                                                                notification
                                                            )
                                                        }
                                                    >

                                                        View Details

                                                        <ArrowRight
                                                            size={14}
                                                            aria-hidden="true"
                                                        />

                                                    </button>

                                                )}

                                                {!notification.isRead && (

                                                    <button
                                                        type="button"
                                                        className="nt-action-button"
                                                        onClick={() =>
                                                            handleMarkRead(
                                                                notification.id
                                                            )
                                                        }
                                                    >

                                                        <CheckCheck
                                                            size={15}
                                                            aria-hidden="true"
                                                        />

                                                        Mark as Read

                                                    </button>

                                                )}

                                            </div>

                                        </div>

                                    </article>

                                );
                            }
                        )}

                    </div>

                )}

            </section>

            {/* ========================================
                INFORMATION NOTICE
            ======================================== */}

            <div className="nt-notice">

                <Info
                    size={18}
                    aria-hidden="true"
                />

                <p>
                    Library alerts are generated
                    from your reservation and
                    borrowing records. Please check
                    your notifications regularly.
                </p>

            </div>

        </div>
    );
}
