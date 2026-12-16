import { useState } from 'react';
import type { FormEvent } from 'react';

import {
    Info,
    Download,
    FileText,
    ChevronDown
} from 'lucide-react';

import type { User } from '../../types/user';

import {
    reportTypes,
    manilaDay,
    generateReport,
    getReportHistory,
    saveReportHistory,
    downloadReportCsv,
    printReport
} from '../../services/reports.service';

import type {
    ReportType,
    ReportFormat,
    LibraryReport,
    ReportHistory
} from '../../services/reports.service';

import '../../styles/head-librarian-dashboard.css';
import '../../styles/reports.css';

/* ========================================
   LOAD REPORT HISTORY
======================================== */

function loadHistory(id: number): {
    records: ReportHistory[];
    error: boolean;
} {
    try {
        return {
            records: getReportHistory(id),
            error: false
        };
    } catch {
        return {
            records: [],
            error: true
        };
    }
}

/* ========================================
   REPORTS PAGE
======================================== */

export default function ReportsPage({
    user
}: {
    user: User;
}) {

    const [today] =
        useState(() => manilaDay(new Date()));

    const [from, setFrom] =
        useState(() => `${today.slice(0, 7)}-01`);

    const [to, setTo] =
        useState(today);

    const [type, setType] =
        useState<ReportType>('Circulation Report');

    const [format, setFormat] =
        useState<ReportFormat>('PDF');

    const [preview, setPreview] =
        useState<LibraryReport | null>(null);

    const [history, setHistory] =
        useState(() => loadHistory(user.userId));

    const [error, setError] =
        useState('');

    const snapshot =
        type === 'Inventory Summary';

    /* ========================================
       GENERATE REPORT PREVIEW
    ======================================== */

    function handleGenerate(
        event: FormEvent<HTMLFormElement>
    ) {

        event.preventDefault();

        setError('');
        setPreview(null);

        try {

            const report = generateReport(
                user,
                type,
                format,
                from,
                to
            );

            setPreview(report);

            try {

                setHistory({
                    records: saveReportHistory(
                        user.userId,
                        report
                    ),
                    error: false
                });

            } catch {

                setError(
                    'Preview generated, but the recent preview history could not be saved.'
                );

            }

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : 'Unable to generate the report.'
            );

        }

    }

    /* ========================================
       EXPORT REPORT
    ======================================== */

    function handleExport() {

        if (!preview) return;

        setError('');

        try {

            if (preview.format === 'CSV') {

                downloadReportCsv(preview);

            } else {

                printReport(preview);

            }

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : 'Unable to export the report.'
            );

        }

    }

    /* ========================================
       PAGE CONTENT
    ======================================== */

    return (

        <div className="hd-page rp-page">

            {/* REPORT INFORMATION */}

            <div className="hd-notice">

                <Info size={17} />

                <span>
                    Select a report type, date range,
                    and format to generate a preview
                    from locally recorded library data.
                </span>

            </div>

            {/* REPORT GENERATOR */}

            <section className="rp-panel">

                <div className="rp-heading">

                    <h2>Report Generator</h2>

                </div>

                <form
                    className="rp-form"
                    onSubmit={handleGenerate}
                >

                    {/* DATE RANGE */}

                    <div className="rp-dates">

                        <label>

                            From

                            <input
                                type="date"
                                value={from}
                                max={to}
                                required={!snapshot}
                                disabled={snapshot}
                                onChange={(event) =>
                                    setFrom(event.target.value)
                                }
                            />

                        </label>

                        <label>

                            To

                            <input
                                type="date"
                                value={to}
                                min={from}
                                max={today}
                                required={!snapshot}
                                disabled={snapshot}
                                onChange={(event) =>
                                    setTo(event.target.value)
                                }
                            />

                        </label>

                    </div>

                    {/* INVENTORY SNAPSHOT NOTICE */}

                    {snapshot && (

                        <p className="rp-note">

                            Inventory Summary shows the
                            current inventory. A date
                            range is not applicable.

                        </p>

                    )}

                    {/* REPORT CONTROLS */}

                    <div className="rp-controls">

                        {/* REPORT TYPE DROPDOWN */}

                        <div className="rp-select-wrapper">

                            <select
                                aria-label="Report type"
                                value={type}
                                onChange={(event) => {

                                    setType(
                                        event.target.value as ReportType
                                    );

                                    setPreview(null);

                                }}
                            >

                                {reportTypes.map((item) => (

                                    <option
                                        key={item}
                                        value={item}
                                    >
                                        {item}
                                    </option>

                                ))}

                            </select>

                            <ChevronDown
                                className="rp-select-chevron"
                                size={16}
                                strokeWidth={1.8}
                                aria-hidden="true"
                            />

                        </div>

                        {/* REPORT FORMAT DROPDOWN */}

                        <div className="rp-select-wrapper">

                            <select
                                aria-label="Report format"
                                value={format}
                                onChange={(event) => {

                                    setFormat(
                                        event.target.value as ReportFormat
                                    );

                                    setPreview(null);

                                }}
                            >

                                <option value="PDF">
                                    PDF
                                </option>

                                <option value="CSV">
                                    CSV
                                </option>

                            </select>

                            <ChevronDown
                                className="rp-select-chevron"
                                size={16}
                                strokeWidth={1.8}
                                aria-hidden="true"
                            />

                        </div>

                        {/* GENERATE PREVIEW BUTTON */}

                        <button
                            type="submit"
                            className="lu-primary-button rp-generate"
                        >

                            Generate Preview

                        </button>

                    </div>

                </form>

            </section>

            {/* ERROR MESSAGE */}

            {error && (

                <div
                    className="rp-error"
                    role="alert"
                >

                    {error}

                </div>

            )}

            {/* REPORT PREVIEW */}

            {preview && (

                <section className="rp-panel">

                    <div className="rp-heading rp-heading-actions">

                        <div>

                            <h2>{preview.type}</h2>

                            <p>
                                {preview.period}
                                {' · '}
                                {preview.format}
                            </p>

                        </div>

                        <button
                            type="button"
                            className="lu-outline-button rp-export"
                            onClick={handleExport}
                        >

                            <Download
                                size={16}
                                aria-hidden="true"
                            />

                            {preview.format === 'PDF'
                                ? 'Print / Save PDF'
                                : 'Download CSV'}

                        </button>

                    </div>

                    {/* REPORT SUMMARY */}

                    <div className="rp-summary">

                        {preview.summary.map(([label, value]) => (

                            <div
                                className="rp-metric"
                                key={label}
                            >

                                <strong>{value}</strong>

                                <span>{label}</span>

                            </div>

                        ))}

                    </div>

                    {/* REPORT RECORDS */}

                    {preview.rows.length ? (

                        <div className="rp-table-wrapper">

                            <table className="rp-table">

                                <thead>

                                    <tr>

                                        {preview.headers.map((header) => (

                                            <th
                                                scope="col"
                                                key={header}
                                            >

                                                {header}

                                            </th>

                                        ))}

                                    </tr>

                                </thead>

                                <tbody>

                                    {preview.rows.map((row, index) => (

                                        <tr key={index}>

                                            {row.map((value, column) => (

                                                <td key={column}>

                                                    {value}

                                                </td>

                                            ))}

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                        </div>

                    ) : (

                        <div className="rp-empty">

                            <FileText
                                size={28}
                                aria-hidden="true"
                            />

                            <strong>
                                No matching records
                            </strong>

                            <p>
                                No report details are recorded
                                for this selection.
                            </p>

                        </div>

                    )}

                    <p className="rp-note rp-panel-note">

                        {preview.note}

                    </p>

                </section>

            )}

            {/* RECENT REPORT PREVIEWS */}

            <section className="rp-panel">

                <div className="rp-heading">

                    <h2>Recent Report Previews</h2>

                </div>

                {history.error && (

                    <p
                        className="rp-note rp-panel-note"
                        role="alert"
                    >

                        Unable to load the saved preview history.

                    </p>

                )}

                {!history.records.length ? (

                    <div className="rp-empty">

                        <FileText
                            size={28}
                            aria-hidden="true"
                        />

                        <strong>
                            No report previews yet
                        </strong>

                        <p>
                            Generated previews will appear here.
                        </p>

                    </div>

                ) : (

                    <div className="rp-table-wrapper">

                        <table className="rp-table">

                            <thead>

                                <tr>

                                    <th scope="col">
                                        Report
                                    </th>

                                    <th scope="col">
                                        Date
                                    </th>

                                    <th scope="col">
                                        Prepared By
                                    </th>

                                </tr>

                            </thead>

                            <tbody>

                                {history.records.map((record) => (

                                    <tr key={record.id}>

                                        <td>

                                            <div className="rp-record">

                                                <strong>
                                                    {record.type}
                                                </strong>

                                                <small>

                                                    {record.period}
                                                    {' · '}
                                                    {record.format}

                                                </small>

                                            </div>

                                        </td>

                                        <td>

                                            {new Date(
                                                record.generatedAt
                                            ).toLocaleDateString(
                                                'en-GB',
                                                {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric',
                                                    timeZone: 'Asia/Manila'
                                                }
                                            )}

                                        </td>

                                        <td>

                                            {record.preparedBy}

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

            </section>

            {/* REPORT STORAGE INFORMATION */}

            <div className="hd-notice">

                <Info size={17} />

                <span>
                    Reports are based on records stored
                    in this browser. PDF uses the browser's
                    Print / Save as PDF option.
                    Recent previews store metadata only.
                </span>

            </div>

        </div>

    );

}