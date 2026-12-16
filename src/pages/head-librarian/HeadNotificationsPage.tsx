import { useState } from 'react';

import {
    Archive,
    ArrowRight,
    Bell,
    Check,
    CheckCheck,
    Clock,
    FileText,
    Info,
    Package,
    Users
} from 'lucide-react';

import type { User } from '../../types/user';

import { markHeadNotificationsRead } from '../../services/head-notifications.service';
import type { HeadAlertKind, HeadNotificationData } from '../../services/head-notifications.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/head-notifications.css';

/* ========================================
   PAGE PROPERTIES AND FILTERS
======================================== */

interface HeadNotificationsPageProps {
    user: User;
    data: HeadNotificationData;
    searchQuery: string;
    onRefresh: () => void;
    onNavigate: (page: string) => void;
}

type NotificationTab = 'All' | 'Unread' | 'Archive' | 'System';

const tabs: NotificationTab[] = ['All', 'Unread', 'Archive', 'System'];

const alertIcons: Record<HeadAlertKind, typeof Bell> = {
    archive: Archive,
    overdue: Clock,
    inventory: Package,
    account: Users,
    report: FileText
};

function formatDate(value: string | null): string {
    if (!value) return 'Date not recorded';

    return new Date(value).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Manila'
    });
}

/* ========================================
   HEAD LIBRARIAN NOTIFICATIONS
======================================== */

export default function HeadNotificationsPage({
    user,
    data,
    searchQuery,
    onRefresh,
    onNavigate
}: HeadNotificationsPageProps) {
    const [activeTab, setActiveTab] = useState<NotificationTab>('All');
    const [feedback, setFeedback] = useState('');

    const statistics = [
        { label: 'Archive Requests', value: data.counts.archive, color: 'blue' },
        { label: 'Overdue Alerts', value: data.counts.overdue, color: 'purple' },
        { label: 'Inventory Alerts', value: data.counts.inventory, color: 'cyan' },
        { label: 'Account Issues', value: data.counts.account, color: 'lavender' }
    ];

    const unread = data.notifications.filter((item) => !item.read);
    const query = searchQuery.trim().toLowerCase();

    const filtered = data.notifications.filter((item) => {
        const matchesTab = activeTab === 'All' ||
            (activeTab === 'Unread' && !item.read) ||
            (activeTab === 'Archive' && item.kind === 'archive') ||
            (activeTab === 'System' && item.kind !== 'archive');

        const matchesSearch = [item.title, item.message, item.destination]
            .some((value) => value.toLowerCase().includes(query));

        return matchesTab && matchesSearch;
    });

    function handleRead(ids: string[]) {
        setFeedback('');

        try {
            markHeadNotificationsRead(user, ids);
            onRefresh();
        } catch {
            setFeedback('Unable to save notification read status. Please try again.');
        }
    }

    return (
        <div className="hd-page hn-page">

            {/* NOTIFICATION STATISTICS */}

            <section className="hd-statistics" aria-label="Outstanding library alerts">
                {statistics.map((stat) => (
                    <article key={stat.label} className={`hd-stat-card hd-${stat.color}`}>
                        <strong>{stat.value === null ? '—' : stat.value.toLocaleString('en-PH')}</strong>
                        <span>{stat.label}</span>
                    </article>
                ))}
            </section>

            {data.errors.length > 0 && (
                <div className="hd-notice hd-error" role="alert">
                    <Info size={17} aria-hidden="true" />
                    <span>{data.errors.join(' ')}</span>
                </div>
            )}

            {feedback && (
                <div className="hd-notice hd-error" role="alert">
                    <Info size={17} aria-hidden="true" />
                    <span>{feedback}</span>
                </div>
            )}

            {/* FILTERS */}

            <div className="hn-tabs" role="group" aria-label="Filter notifications">
                {tabs.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        className={`hn-tab ${activeTab === tab ? 'hn-tab-active' : ''}`}
                        aria-pressed={activeTab === tab}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* RECENT NOTIFICATIONS */}

            <section className="hn-panel">
                <div className="hn-heading">
                    <h2>Recent notifications</h2>
                    <div className="hn-heading-actions">
                        <span>{data.readStateAvailable ? `${unread.length} unread` : 'Read status unavailable'}</span>
                        <button
                            type="button"
                            className="lu-outline-button hn-action"
                            disabled={!data.readStateAvailable || unread.length === 0}
                            onClick={() => handleRead(unread.map((item) => item.id))}
                        >
                            <CheckCheck size={16} aria-hidden="true" />
                            Mark All as Read
                        </button>
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <div className="hn-empty">
                        <Bell size={30} strokeWidth={1.5} aria-hidden="true" />
                        <strong>{data.errors.length ? 'No matching alerts loaded' : 'No matching notifications'}</strong>
                        <p>{activeTab === 'Unread' ? 'No unread alerts match this view.' : 'Current alerts and saved report activity will appear here.'}</p>
                    </div>
                ) : (
                    <ul className="hn-list">
                        {filtered.map((item) => {
                            const Icon = alertIcons[item.kind];

                            return (
                                <li key={item.id} className={`hn-item ${!item.read && data.readStateAvailable ? 'hn-unread' : ''}`}>
                                    <div className="hn-icon"><Icon size={19} strokeWidth={1.7} aria-hidden="true" /></div>
                                    <div className="hn-content">
                                        <h3>
                                            {item.title}
                                            {!item.read && data.readStateAvailable && <span className="hn-dot" aria-label="Unread" />}
                                        </h3>
                                        <p>{item.message}</p>
                                        <small>{formatDate(item.occurredAt)}</small>
                                    </div>
                                    <div className="hn-item-actions">
                                        {!item.read && data.readStateAvailable && (
                                            <button
                                                type="button"
                                                className="lu-outline-button hn-action"
                                                onClick={() => handleRead([item.id])}
                                            >
                                                <Check size={15} aria-hidden="true" />
                                                Mark Read
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            className="lu-outline-button hn-action"
                                            onClick={() => onNavigate(item.destination)}
                                        >
                                            View
                                            <ArrowRight size={15} aria-hidden="true" />
                                        </button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            <div className="hd-notice">
                <Info size={17} aria-hidden="true" />
                <span>Alerts reflect current records in this browser. Marking an alert as read does not resolve the underlying issue. Resolved issues disappear from the current list. Report alerts reflect saved previews, not scheduled reports.</span>
            </div>
        </div>
    );
}