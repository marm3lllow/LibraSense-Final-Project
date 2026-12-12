import DashboardStat from '../../components/DashboardStat';
import { recommendedBooks } from '../../data/dashboard';
import type { User } from '../../types/user';

interface LibraryUserDashboardProps {
    user: User;
    onNavigate: (page: string) => void;
}

export default function LibraryUserDashboard({
    user,
    onNavigate
}: LibraryUserDashboardProps) {
    const firstName = user.fullName.split(' ')[0];

    return (
        <div className="home-dashboard">
            <section className="home-welcome">
                <h2>Welcome back, {firstName}!</h2>

                <p>
                    Find library resources, read e-books,
                    and track your borrowing.
                </p>
            </section>

            <div className="home-stats stats-three">
                <DashboardStat
                    label="Active Book Limit"
                    value={user.role === 'student' ? 1 : '—'}
                />

                <DashboardStat label="Reservations" value={0} />

                <DashboardStat label="Unpaid Fines" value={0} />
            </div>

            <section className="home-panel">
                <div className="home-panel-heading">
                    <h3>Recommended for You</h3>

                    <button
                        className="home-outline-button"
                        onClick={() => onNavigate('categories')}
                    >
                        View Categories
                    </button>
                </div>

                <div className="recommended-grid">
                    {recommendedBooks.map((book) => (
                        <article
                            className="recommended-book"
                            key={book.id}
                        >
                            <div className="recommended-info">
                                <div
                                    className="home-book-cover"
                                    style={{
                                        backgroundColor: book.color
                                    }}
                                    aria-hidden="true"
                                />

                                <div>
                                    <h4>{book.title}</h4>
                                    <p>{book.category}</p>

                                    <span className="home-available">
                                        {book.status}
                                    </span>
                                </div>
                            </div>

                            <button
                                className="home-light-button"
                                onClick={() =>
                                    onNavigate(
                                        book.digital
                                            ? 'reader'
                                            : 'search'
                                    )
                                }
                            >
                                {book.digital
                                    ? 'Read Online'
                                    : 'View Book'}
                            </button>
                        </article>
                    ))}
                </div>
            </section>
        </div>
    );
}