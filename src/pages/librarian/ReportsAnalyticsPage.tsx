
import { useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import type { User } from "../../types/user";
import type { Loan } from "../../types/loan";
import { bookCatalog, getBookById, isBookArchived } from "../../data/books";
import { getAllLoans, getLoanStatus } from "../../services/loan.service";
import { getLevelOneAccounts, isAuthorizedLibraryOperator } from "../../services/auth.service";
import { buildLibrarianAnalytics } from "../../services/librarian-analytics-view.service";
import "../../styles/librarian-card-actions.css";
import "../../styles/reports-analytics.css";

const reportTypes = [
  "Library Accomplishment Report",
  "Book Circulation Report",
  "Book Inventory Report",
  "Book Utilization Report",
  "Book Reservation Report",
  "Member Activity Report",
  "Penalties and Fine Settlement Report",
];

const periods = [
  "Today",
  "This Week",
  "Last Week",
  "This Month",
  "Last Month",
  "This Year",
  "Last Year",
  "Custom Date Range",
];

const sections = [
  {
    title: "Library Circulation",
    content: "The library recorded 248 borrowing transactions and 215 return transactions. A total of 18 transactions remained overdue.",
  },
  {
    title: "Inventory and Resource Utilization",
    content: "The library maintained 1,250 book copies. Twelve book titles recorded no borrowing activity.",
  },
  {
    title: "Book Reservations",
    content: "A total of 85 reservations were recorded, including 60 fulfilled, 15 pending, and 10 cancelled or expired reservations.",
  },
  {
    title: "Member Activities",
    content: "A total of 156 members actively borrowed library resources.",
  },
  {
    title: "Penalties and Fine Settlements",
    content: "Recorded student fines amounted to ₱1,500, with ₱1,125 settled and ₱375 outstanding.",
  },
  {
    title: "Findings and Recommendations",
    content: "It is recommended that the library review underused resources and monitor overdue transactions.",
  },
];

type Report = {
  id: string;
  type: string;
  period: string;
  date: string;
  preparedBy: string;
  reviewedBy: string;
  sections: number[];
};

type AnalyticsDetail =
  | { kind: "borrowed" | "returned" | "overdue" | "active" }
  | { kind: "week"; index: number }
  | { kind: "book"; bookId: string; title: string };

const formatLoanDate = (value: string | null) => value
  ? new Date(value).toLocaleDateString("en-PH", {
      year: "numeric", month: "short", day: "numeric", timeZone: "Asia/Manila"
    })
  : "—";

export default function ReportsAnalyticsPage({ user, now }: { user: User; now: Date }) {
  const [tab, setTab] = useState("Overview");
  const [detail, setDetail] = useState<AnalyticsDetail | null>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);

  let loans: Loan[] = [];
  let members: User[] = [];
  let currentBooks: { id: string; title: string }[] = [];
  let analyticsError = false;
  try {
    if (!isAuthorizedLibraryOperator(user.userId)) throw new Error("Unauthorized analytics access.");
    loans = getAllLoans();
    members = getLevelOneAccounts(user.userId);
    currentBooks = bookCatalog.filter(book =>
      book.format === "Physical Book" &&
      !["Filipiniana", "Fiction and Novels", "Reference Materials"].includes(book.category) &&
      !isBookArchived(book.id)
    );
  } catch {
    analyticsError = true;
  }

  const analytics = buildLibrarianAnalytics(loans, currentBooks, now);
  const stats = [
    { label: "Books Borrowed", value: loans.length, kind: "borrowed" as const },
    { label: "Books Returned", value: analytics.returned.length, kind: "returned" as const },
    { label: "Overdue Transactions", value: analytics.overdue.length, kind: "overdue" as const },
    { label: "Active Borrowers", value: analytics.activeBorrowers.length, kind: "active" as const }
  ];
  const chartMax = Math.max(1, ...analytics.weeks.flatMap(week => [week.borrowed.length, week.returned.length]));
  const usageMax = Math.max(1, ...analytics.mostBorrowed.map(book => book.count));

  function openDetails(next: AnalyticsDetail) {
    setDetail(next);
    if (!detailDialog.current?.open) detailDialog.current?.showModal();
  }

  const detailTitle =
    detail?.kind === "week" ? analytics.weeks[detail.index]?.label ?? "Weekly transactions" :
    detail?.kind === "book" ? detail.title :
    stats.find(stat => stat.kind === detail?.kind)?.label ?? "Library Records";
  const memberName = (id: string) => members.find(member => member.idNumber === id)?.fullName ?? `Member ${id}`;
  const detailLoans =
    detail?.kind === "borrowed" ? loans :
    detail?.kind === "returned" ? analytics.returned :
    detail?.kind === "overdue" ? analytics.overdue :
    detail?.kind === "book" ? loans.filter(loan => loan.bookId === detail.bookId) : [];
  const week = detail?.kind === "week" ? analytics.weeks[detail.index] : undefined;

  function renderLoanTable(rows: readonly Loan[]) {
    return rows.length === 0 ? <p className="ra-empty">No matching loan records.</p> : (
      <div className="ra-table-scroll staff-detail-scroll">
        <table className="ra-table">
          <thead><tr><th>Book Title</th><th>Member</th><th>Borrowed</th><th>Due</th><th>Returned</th><th>Status</th></tr></thead>
          <tbody>
            {[...rows].sort((a, b) => Date.parse(b.borrowedAt) - Date.parse(a.borrowedAt)).map(loan => (
              <tr key={loan.id}>
                <td>{getBookById(loan.bookId)?.title ?? loan.bookId}</td>
                <td>{memberName(loan.userId)}<small className="staff-member-id">{loan.userId}</small></td>
                <td>{formatLoanDate(loan.borrowedAt)}</td>
                <td>{formatLoanDate(loan.dueAt)}</td>
                <td>{formatLoanDate(loan.returnedAt)}</td>
                <td>{getLoanStatus(loan, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const [reportType, setReportType] = useState(reportTypes[0]);
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [preparedBy, setPreparedBy] = useState(user.fullName);
  const [reviewedBy, setReviewedBy] = useState("Head Librarian");
  const [selected, setSelected] = useState<number[]>([0, 1, 2, 3, 4, 5]);
  const [preview, setPreview] = useState<Report | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("All Report Types");
  const [filterPeriod, setFilterPeriod] = useState("All Periods");

  const [history, setHistory] = useState<Report[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("librasense-demo-reports") || "[]"
      );
    } catch {
      return [];
    }
  });

  function generateReport() {
    if (!preparedBy.trim() || selected.length === 0) {
      alert("Please complete the report configuration.");
      return;
    }

    if (
      period === "Custom Date Range" &&
      (!startDate || !endDate || startDate > endDate)
    ) {
      alert("Please select a valid date range.");
      return;
    }

    const report: Report = {
      id: crypto.randomUUID(),
      type: reportType,
      period:
        period === "Custom Date Range"
          ? `${startDate} to ${endDate}`
          : period,
      date: new Date().toLocaleDateString("en-PH"),
      preparedBy,
      reviewedBy,
      sections: [...selected],
    };

    setPreview(report);
  }
  function generateSampleReport() {
    const report: Report = {
      id: crypto.randomUUID(),
      type: reportTypes[0],
      period: "This Month",
      date: new Date().toLocaleDateString("en-PH"),
      preparedBy: "Demo Librarian (Sample)",
      reviewedBy: "For demonstration only",
      sections: [0, 1, 2, 3, 4, 5],
    };

    setPreview(report);
  }
  function saveReport() {
    if (!preview) return;

    if (history.some((report) => report.id === preview.id)) {
      alert("This report is already saved.");
      return;
    }

    const updated = [preview, ...history];

    try {
      localStorage.setItem(
        "librasense-demo-reports",
        JSON.stringify(updated)
      );
      setHistory(updated);
      alert("Report saved successfully.");
    } catch {
      alert("Unable to save the report.");
    }
  }

  function printReport() {
    window.print();
  }

  const filteredHistory = history.filter((report) => {
    return (
      report.type.toLowerCase().includes(search.toLowerCase()) &&
      (filterType === "All Report Types" ||
        report.type === filterType) &&
      (filterPeriod === "All Periods" ||
        report.period === filterPeriod)
    );
  });

  return (
    <div className="ra-page">
      <div className="ra-tabs">
        {["Overview", "Generate Report", "Report History"].map(
          (item) => (
            <button
              key={item}
              className={tab === item ? "ra-active" : ""}
              onClick={() => setTab(item)}
            >
              {item}
            </button>
          )
        )}
      </div>

      <p className="ra-demo">
        {tab === "Overview"
          ? "Overview uses saved library records in this browser. Totals are all-time; the trend covers the last 28 days."
          : "Prototype report generator — illustrative sample reports only."}
      </p>

      {tab === "Overview" && (
        <>
          {analyticsError && <p role="alert" className="ra-empty">Unable to load library records. Refresh the page and try again.</p>}
          <div className="ra-stats">
            {stats.map(stat => (
              <button type="button" className="ra-card staff-report-action" key={stat.label}
                disabled={analyticsError} aria-haspopup="dialog" onClick={() => openDetails({ kind: stat.kind })}>
                <span className="staff-report-label">{stat.label}</span>
                <strong className="staff-report-value">{analyticsError ? "—" : stat.value}</strong>
                <ArrowRight size={17} className="staff-report-arrow" aria-hidden="true" />
              </button>
            ))}
          </div>

          <div className="ra-card">
            <h3>Borrowing and Return Trends</h3>
            <div className="ra-legend">Blue — Borrowed | Green — Returned</div>
            <div className="ra-chart staff-trend-chart">
              {analytics.weeks.map((week, index) => (
                <button type="button" className="ra-chart-group staff-chart-action" key={week.label}
                  disabled={analyticsError} aria-haspopup="dialog"
                  aria-label={`${week.label}: ${week.borrowed.length} borrowed, ${week.returned.length} returned. View records.`}
                  onClick={() => openDetails({ kind: "week", index })}>
                  <span className="ra-bars staff-trend-bars">
                    <span className="ra-bar borrowed staff-trend-bar" style={{ height: `${Math.max(4, week.borrowed.length / chartMax * 144)}px` }}>
                      <span className="staff-chart-count">{analyticsError ? "—" : week.borrowed.length}</span>
                    </span>
                    <span className="ra-bar returned staff-trend-bar" style={{ height: `${Math.max(4, week.returned.length / chartMax * 144)}px` }}>
                      <span className="staff-chart-count">{analyticsError ? "—" : week.returned.length}</span>
                    </span>
                  </span>
                  <span className="staff-week-label">{week.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ra-two-columns">
            <div className="ra-card">
              <h3>Most Borrowed Books</h3>
              {!analyticsError && analytics.mostBorrowed.length === 0 && <p className="ra-empty">No recorded loans for the current lending collection.</p>}
              {!analyticsError && analytics.mostBorrowed.map(book => (
                <button type="button" className="ra-book staff-book-action" key={book.id}
                  aria-haspopup="dialog" onClick={() => openDetails({ kind: "book", bookId: book.id, title: book.title })}>
                  <span className="ra-book-label"><span>{book.title}</span><strong>{book.count}</strong></span>
                  <span className="ra-track staff-book-track"><span style={{ width: `${book.count / usageMax * 100}%` }} /></span>
                </button>
              ))}
            </div>

            <div className="ra-card">
              <h3>Underused Books</h3>
              <p className="ra-legend">Current lending titles with 0–2 recorded loans</p>
              <table className="ra-table">
                <thead><tr><th>Book Title</th><th>Loans</th></tr></thead>
                <tbody>
                  {!analyticsError && analytics.underused.map(book => (
                    <tr key={book.id}>
                      <td><button type="button" className="staff-underused-action" aria-haspopup="dialog"
                        onClick={() => openDetails({ kind: "book", bookId: book.id, title: book.title })}>
                        {book.title} <ArrowRight size={15} aria-hidden="true" />
                      </button></td><td>{book.count}</td>
                    </tr>
                  ))}
                  {!analyticsError && analytics.underused.length === 0 && <tr><td colSpan={2}>No underused lending titles found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <dialog ref={detailDialog} className="staff-analytics-dialog" aria-labelledby="staff-analytics-title"
            onClose={() => setDetail(null)}>
            <header className="staff-analytics-header">
              <h2 id="staff-analytics-title">{detailTitle}</h2>
              <button type="button" className="staff-analytics-close" aria-label="Close details"
                onClick={() => detailDialog.current?.close()}><X size={22} aria-hidden="true" /></button>
            </header>
            <div className="staff-analytics-content">
              {analyticsError ? <p role="alert">Library records unavailable.</p>
                : detail?.kind === "active" ? (
                  analytics.activeBorrowers.length === 0 ? <p className="ra-empty">No active borrowers.</p> : (
                    <div className="ra-table-scroll">
                      <table className="ra-table">
                        <thead><tr><th>Member</th><th>Member ID</th><th>Active Loans</th></tr></thead>
                        <tbody>{analytics.activeBorrowers.map(id => (
                          <tr key={id}><td>{memberName(id)}</td><td>{id}</td>
                            <td>{analytics.active.filter(loan => loan.userId === id).length}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )
                ) : week ? (
                  <>
                    <h3>Borrowed ({week.borrowed.length})</h3>
                    {renderLoanTable(week.borrowed)}
                    <h3>Returned ({week.returned.length})</h3>
                    {renderLoanTable(week.returned)}
                  </>
                ) : renderLoanTable(detailLoans)}
            </div>
            <footer className="staff-analytics-footer">
              <button type="button" className="ra-secondary" onClick={() => detailDialog.current?.close()}>Close</button>
            </footer>
          </dialog>
        </>
      )}

      {tab === "Generate Report" && (
        <div className="ra-generator">
          <div className="ra-card ra-config">
            <h3>Report Configuration</h3>
            <p>Customize your formal library report.</p>

            <label>Report Type</label>
            <select
              value={reportType}
              onChange={(e) => {
                const value = e.target.value;
                setReportType(value);

                const index = reportTypes.indexOf(value);
                setSelected(
                  index === 0
                    ? [0, 1, 2, 3, 4, 5]
                    : [[0], [1], [1], [2], [3], [4]][index - 1]
                );
              }}
            >
              {reportTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>

            <label>Reporting Period</label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {periods.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>

            {period === "Custom Date Range" && (
              <>
                <label>Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />

                <label>End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </>
            )}

            <label>Include Sections</label>

            {sections.map((section, index) => (
              <label className="ra-checkbox" key={section.title}>
                <input
                  type="checkbox"
                  checked={selected.includes(index)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, index]
                        : selected.filter((item) => item !== index)
                    )
                  }
                />
                {section.title}
              </label>
            ))}

            <label>Prepared By</label>
            <input
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
            />

            <label>Reviewed By</label>
            <input
              value={reviewedBy}
              onChange={(e) => setReviewedBy(e.target.value)}
            />

            <button
              className="ra-primary ra-full"
              onClick={generateReport}
            >
              Generate Report
            </button>
            <button
            type="button"
            className="ra-primary ra-full"
            style={{ marginTop: "10px" }}
            onClick={generateSampleReport}
            >
            Generate Sample Report
            </button>
          </div>

          <div className="ra-card">
            <h3>Report Preview</h3>
            <p>Review your document before saving or printing.</p>

            {preview ? (
              <>
                <div className="ra-paper-background">
                  <article className="ra-paper" id="ra-print">
                    <div className="ra-letterhead">
                      <p>Republic of the Philippines</p>
                      <strong>
                        MINDANAO STATE UNIVERSITY AT NAAWAN
                      </strong>
                      <p>Naawan, Misamis Oriental</p>
                      <strong>University Library</strong>
                    </div>

                    <h3>{preview.type.toUpperCase()}</h3>
                    <p className="ra-centered">{preview.period}</p>
                    <p className="ra-centered">
                      SAMPLE REPORT — DEMONSTRATION DATA
                    </p>

                    <p><strong>Date:</strong> {preview.date}</p>
                    <p><strong>To:</strong> Head Librarian</p>
                    <p><strong>Subject:</strong> {preview.type}</p>

                    <p>Dear Head Librarian:</p>

                    <p>
                      This sample report presents illustrative library
                      activities and resource utilization for the
                      selected reporting period.
                    </p>

                    {[...preview.sections]
                      .sort((a, b) => a - b)
                      .map((index, position) => (
                        <section key={index}>
                          <h4>
                            {position + 1}. {sections[index].title}
                          </h4>
                          <p>{sections[index].content}</p>
                        </section>
                      ))}

                    <p>Respectfully submitted,</p>
                    <div className="ra-signature">
                      <strong>{preview.preparedBy}</strong>
                      <p>Librarian</p>
                    </div>

                    <p>Reviewed by:</p>
                    <div className="ra-signature">
                      <strong>{preview.reviewedBy}</strong>
                    </div>
                  </article>
                </div>

                <div className="ra-actions">
                  <button
                    className="ra-primary"
                    onClick={printReport}
                  >
                    Print / Save as PDF
                  </button>
                  <button
                    className="ra-secondary"
                    onClick={saveReport}
                  >
                    Save to History
                  </button>
                </div>
              </>
            ) : (
              <div className="ra-empty">
                Configure your report and click Generate Report
                to see the document preview.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "Report History" && (
        <div className="ra-card">
          <h3>Report History</h3>
          <p>View and retrieve previously generated reports.</p>

          <div className="ra-filters">
            <input
              placeholder="Search report name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option>All Report Types</option>
              {reportTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>

            <select
              value={filterPeriod}
              onChange={(e) => setFilterPeriod(e.target.value)}
            >
              <option>All Periods</option>
              {[...new Set(history.map((r) => r.period))].map(
                (item) => <option key={item}>{item}</option>
              )}
            </select>
          </div>

          <div className="ra-table-scroll">
            <table className="ra-table">
              <thead>
                <tr>
                  <th>Report Name</th>
                  <th>Reporting Period</th>
                  <th>Generated Date</th>
                  <th>Prepared By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((report) => (
                  <tr key={report.id}>
                    <td>{report.type}</td>
                    <td>{report.period}</td>
                    <td>{report.date}</td>
                    <td>{report.preparedBy}</td>
                    <td>
                      <button
                        className="ra-secondary"
                        onClick={() => {
                          setPreview(report);
                          setTab("Generate Report");
                        }}
                      >
                        View / Print
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredHistory.length === 0 && (
                  <tr>
                    <td colSpan={5} className="ra-centered">
                      No reports found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
