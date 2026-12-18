
import { useState } from "react";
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

export default function ReportsAnalyticsPage() {
  const [tab, setTab] = useState("Overview");
  const [reportType, setReportType] = useState(reportTypes[0]);
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [preparedBy, setPreparedBy] = useState("Demo Librarian");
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
      <header className="ra-header">
        <h1>Reports & Analytics</h1>
        <p>Home / Reports & Analytics</p>
      </header>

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
        Prototype only — illustrative library records
      </p>

      {tab === "Overview" && (
        <>
          <div className="ra-stats">
            {[
              ["Books Borrowed", "248"],
              ["Books Returned", "215"],
              ["Overdue Transactions", "18"],
              ["Active Borrowers", "156"],
            ].map(([label, value]) => (
              <div className="ra-card" key={label}>
                <p>{label}</p>
                <h2>{value}</h2>
              </div>
            ))}
          </div>

          <div className="ra-card">
            <h3>Borrowing and Return Trends</h3>

            <div className="ra-legend">
              Blue — Borrowed | Green — Returned
            </div>

            <div className="ra-chart">
              {[
                [52, 48],
                [68, 60],
                [57, 51],
                [71, 56],
              ].map(([borrowed, returned], index) => (
                <div className="ra-chart-group" key={index}>
                  <div className="ra-bars">
                    <div
                      className="ra-bar borrowed"
                      style={{ height: `${borrowed * 2}px` }}
                      title={`Borrowed: ${borrowed}`}
                    />
                    <div
                      className="ra-bar returned"
                      style={{ height: `${returned * 2}px` }}
                      title={`Returned: ${returned}`}
                    />
                  </div>
                  <span>Week {index + 1}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="ra-two-columns">
            <div className="ra-card">
              <h3>Most Borrowed Books</h3>
              {[
                ["College Algebra", 42],
                ["Basic Statistics", 35],
                ["Academic Writing in English", 28],
                ["Introduction to Computing", 21],
              ].map(([name, count]) => (
                <div className="ra-book" key={name}>
                  <div className="ra-book-label">
                    <span>{name}</span>
                    <strong>{count}</strong>
                  </div>
                  <div className="ra-track">
                    <div
                      style={{
                        width: `${(Number(count) / 42) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="ra-card">
              <h3>Underused Books</h3>
              <table className="ra-table">
                <thead>
                  <tr>
                    <th>Book Title</th>
                    <th>Loans</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Introduction to Literature</td>
                    <td>0</td>
                  </tr>
                  <tr>
                    <td>Philippine History</td>
                    <td>1</td>
                  </tr>
                  <tr>
                    <td>Fundamentals of Economics</td>
                    <td>2</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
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
