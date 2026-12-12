import DashboardStat from '../../components/DashboardStat';

import {
    librarianStats,
    weeklyUsage,
    issuedBooks,
    topAuthors,
    libraryActivity
} from '../../data/dashboard';

export default function LibrarianDashboard() {
    return (
        <div className="home-dashboard">
            <div className="home-stats stats-five">
                {librarianStats.map((stat) => (
                    <DashboardStat
                        key={stat.label}
                        label={stat.label}
                        value={stat.value}
                        accent
                    />
                ))}
            </div>

            <div className="librarian-home-grid">
                <div className="librarian-main-column">
                    <div className="home-two-columns">
                        <section className="home-panel">
                            <div className="home-panel-heading">
                                <h3>Library Uses</h3>
                                <small>Last week</small>
                            </div>

                            <div className="usage-chart">
                                {weeklyUsage.map((item) => (
                                    <div
                                        className="usage-column"
                                        key={item.day}
                                    >
                                        <div className="usage-bar-track">
                                            <div
                                                className="usage-bar"
                                                style={{
                                                    height: `${item.value}%`
                                                }}
                                                title={`${item.value} uses`}
                                            />
                                        </div>

                                        <span>{item.day}</span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="home-panel">
                            <div className="home-panel-heading">
                                <h3>Revenue</h3>
                                <small>Last 8 months</small>
                            </div>

                            <svg
                                className="revenue-chart"
                                viewBox="0 0 300 200"
                                role="img"
                                aria-label="Illustrative revenue trend"
                            >
                                <path
                                    d="M10 165 H290"
                                    stroke="#e5e9f3"
                                />

                                <path
                                    d="M10 145 Q40 145 65 120
                                       T115 140 T165 60
                                       T205 45 T250 170
                                       T290 110"
                                    fill="none"
                                    stroke="#4785d1"
                                    strokeWidth="3"
                                />

                                <text
                                    x="165"
                                    y="32"
                                    fontSize="14"
                                    fill="#647089"
                                >
                                    ₱5,260
                                </text>

                                {[
                                    'Jan', 'Feb', 'Mar', 'Apr',
                                    'May', 'Jun', 'Jul', 'Aug'
                                ].map((month, index) => (
                                    <text
                                        key={month}
                                        x={15 + index * 39}
                                        y="190"
                                        fontSize="10"
                                        fill="#647089"
                                    >
                                        {month}
                                    </text>
                                ))}
                            </svg>
                        </section>
                    </div>

                    <section className="home-panel">
                        <div className="home-panel-heading">
                            <h3>Library Activity</h3>
                            <small>Sample records</small>
                        </div>

                        <div className="home-table-wrapper">
                            <table className="home-activity-table">
                                <thead>
                                    <tr>
                                        <th>Books</th>
                                        <th>Members Info</th>
                                        <th>Loan & Due</th>
                                        <th>Return Date</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {libraryActivity.map((item) => (
                                        <tr key={item.member}>
                                            <td>{item.book}</td>
                                            <td>{item.member}</td>

                                            <td>
                                                {item.loan}
                                                <br />
                                                {item.due}
                                            </td>

                                            <td>{item.returned}</td>

                                            <td>
                                                <span
                                                    className={
                                                        `home-status ${item.status.toLowerCase()}`
                                                    }
                                                >
                                                    {item.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>

                <div className="librarian-side-column">
                    <section className="home-panel">
                        <div className="home-panel-heading">
                            <h3>Issued Books</h3>
                            <small>This month</small>
                        </div>

                        {issuedBooks.map((book) => (
                            <article
                                className="home-list-item"
                                key={book.id}
                            >
                                <div
                                    className="issued-cover"
                                    style={{
                                        backgroundColor: book.color
                                    }}
                                >
                                    {book.title[0]}
                                </div>

                                <div>
                                    <strong>{book.title}</strong>
                                    <small>Book ID: {book.id}</small>
                                    <small>Issues: {book.issues}</small>
                                </div>
                            </article>
                        ))}
                    </section>

                    <section className="home-panel">
                        <div className="home-panel-heading">
                            <h3>Top Author</h3>
                            <small>This month</small>
                        </div>

                        {topAuthors.map((author) => (
                            <article
                                className="home-list-item"
                                key={author.name}
                            >
                                <span className="author-avatar">
                                    {author.name[0]}
                                </span>

                                <div>
                                    <strong>{author.name}</strong>

                                    <small>
                                        {author.books} Books ·
                                        {' '}{author.loans} Loans
                                    </small>
                                </div>
                            </article>
                        ))}
                    </section>
                </div>
            </div>
        </div>
    );
}