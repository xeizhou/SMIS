import { format, parseISO } from 'date-fns';
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts';

export interface ReportOfficeRow {
    office_code: string;
    office_name: string;
    deliveries: number;
    qty: number;
    amount: number;
}

export interface ReportEntry {
    id: number;
    date: string;
    invoice_no: string;
    office_code: string;
    office_name: string;
    qty: number;
    price: number;
    amount: number;
    remarks: string | null;
}

export interface ReportDay {
    date: string;
    day: number;
    deliveries: number;
    qty: number;
    amount: number;
}

export interface ReportMonth {
    month: number;
    label: string;
    deliveries: number;
    offices: number;
    qty: number;
    amount: number;
}

export interface BonaVidaReport {
    type: 'monthly' | 'yearly';
    year: number;
    month: number | null;
    title: string;
    period_label: string;
    period_start: string;
    period_end: string;
    totals: { deliveries: number; invoices: number; offices: number; qty: number; amount: number };
    by_office: ReportOfficeRow[];
    entries?: ReportEntry[];
    daily?: ReportDay[];
    months?: ReportMonth[];
}

export interface ReportHeaderInfo {
    country: string | null;
    university: string | null;
    campus: string | null;
    office: string | null;
    address: string | null;
    logo: string;
}

interface Props {
    report: BonaVidaReport;
    header: ReportHeaderInfo;
    generatedAt: string;
}

const peso = (n: number) =>
    '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n: number) => n.toLocaleString('en-PH');
const pct = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : '—');
const compactPeso = (n: number) =>
    '₱' + new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

/**
 * Report styles. Screen + print rules are scoped to .bvr-doc so they cannot leak into other pages;
 * the @page rule only exists while the report page is mounted.
 */
export const BONA_VIDA_REPORT_CSS = `
.bvr-doc { color: #000; background: #fff; font-family: Arial, Helvetica, sans-serif; font-size: 10pt; line-height: 1.35; }
.bvr-doc * { box-sizing: border-box; }
.bvr-frame { width: 100%; border-collapse: collapse; }
.bvr-frame > thead > tr > td, .bvr-frame > tbody > tr > td { padding: 0; vertical-align: top; }

.bvr-header { display: grid; grid-template-columns: 22mm 1fr 22mm; align-items: center; gap: 4mm; padding-bottom: 3mm; margin-bottom: 4mm; border-bottom: 2px solid #000; }
.bvr-logo { width: 22mm; height: 22mm; object-fit: contain; }
.bvr-header-text { text-align: center; }
.bvr-header-text p { margin: 0; }
.bvr-country { font-size: 9pt; }
.bvr-university { font-family: Georgia, 'Times New Roman', serif; font-size: 14pt; font-weight: bold; text-transform: uppercase; letter-spacing: .02em; }
.bvr-campus, .bvr-office { font-size: 9.5pt; }
.bvr-address { font-size: 8.5pt; font-style: italic; }
.bvr-title { margin-top: 2.5mm !important; font-size: 11.5pt; font-weight: bold; text-transform: uppercase; }
.bvr-period { font-size: 9.5pt; }

.bvr-section { margin: 0 0 5mm; }
.bvr-section h2 { margin: 0 0 2mm; font-size: 10pt; font-weight: bold; text-transform: uppercase; letter-spacing: .03em; }

.bvr-summary { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #000; }
.bvr-summary > div { padding: 2mm 3mm; border-left: 1px solid #000; }
.bvr-summary > div:first-child { border-left: 0; }
.bvr-summary dt { font-size: 7.5pt; text-transform: uppercase; letter-spacing: .03em; }
.bvr-summary dd { margin: .5mm 0 0; font-size: 12pt; font-weight: bold; font-variant-numeric: tabular-nums; }

.bvr-chart { border: 1px solid #000; padding: 2mm 1mm 0; }
.bvr-chart svg { overflow: visible; }

.bvr-table { width: 100%; border-collapse: collapse; font-size: 9pt; }
.bvr-table th, .bvr-table td { border: 1px solid #000; padding: 1.2mm 1.8mm; vertical-align: top; }
.bvr-table thead th { background: #e6e6e6; font-weight: bold; text-align: center; text-transform: uppercase; font-size: 8pt; }
.bvr-table .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.bvr-table .ctr { text-align: center; }
.bvr-table .muted { color: #555; }
.bvr-table tr.bvr-total td { font-weight: bold; border-top: 3px double #000; }
.bvr-table tr { break-inside: avoid; page-break-inside: avoid; }

.bvr-empty { border: 1px dashed #000; padding: 10mm 6mm; text-align: center; }
.bvr-empty strong { display: block; font-size: 11pt; margin-bottom: 1mm; }

.bvr-footer { margin-top: 8mm; break-inside: avoid; page-break-inside: avoid; }
.bvr-generated { font-size: 8.5pt; margin: 0; }

@media print {
    @page {
        size: A4 portrait;
        margin: 12mm 12mm 16mm 12mm;
        @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8pt Arial, sans-serif; }
    }
    html, body { background: #fff !important; height: auto !important; overflow: visible !important; }
    body > *:not(#bvr-print-root) { display: none !important; }
    #bvr-print-root { display: block !important; }
    .bvr-doc { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .bvr-frame > thead { display: table-header-group; }
    .bvr-table thead { display: table-header-group; }
    .bvr-section h2 { break-after: avoid; page-break-after: avoid; }
}
@media screen {
    #bvr-print-root { display: none; }
}
`;

function ReportHeader({ header, report }: { header: ReportHeaderInfo; report: BonaVidaReport }) {
    return (
        <div className="bvr-header">
            <img className="bvr-logo" src={header.logo} alt="University of Southeastern Philippines logo" />
            <div className="bvr-header-text">
                {header.country && <p className="bvr-country">{header.country}</p>}
                {header.university && <p className="bvr-university">{header.university}</p>}
                {header.campus && <p className="bvr-campus">{header.campus}</p>}
                {header.office && <p className="bvr-office">{header.office}</p>}
                {header.address && <p className="bvr-address">{header.address}</p>}
                <p className="bvr-title">{report.title}</p>
                <p className="bvr-period">{report.period_label}</p>
            </div>
            {/* Empty column keeps the header text optically centred against the logo. */}
            <div aria-hidden="true" />
        </div>
    );
}

function Summary({ report }: { report: BonaVidaReport }) {
    const { totals } = report;
    const isMonthly = report.type === 'monthly';
    const activePeriods = isMonthly
        ? (report.daily ?? []).filter((d) => d.deliveries > 0).length
        : (report.months ?? []).filter((m) => m.deliveries > 0).length;

    return (
        <section className="bvr-section">
            <h2>Summary</h2>
            <dl className="bvr-summary">
                <div>
                    <dt>Total Quantity</dt>
                    <dd>{num(totals.qty)}</dd>
                </div>
                <div>
                    <dt>Total Amount</dt>
                    <dd>{peso(totals.amount)}</dd>
                </div>
                <div>
                    <dt>Deliveries / Invoices</dt>
                    <dd>
                        {num(totals.deliveries)} / {num(totals.invoices)}
                    </dd>
                </div>
                <div>
                    <dt>Offices Served · {isMonthly ? 'Days' : 'Months'} Active</dt>
                    <dd>
                        {num(totals.offices)} · {num(activePeriods)}
                    </dd>
                </div>
            </dl>
        </section>
    );
}

function ConsumptionChart({ report }: { report: BonaVidaReport }) {
    const isMonthly = report.type === 'monthly';
    const data = isMonthly
        ? (report.daily ?? []).map((d) => ({ label: String(d.day), amount: d.amount }))
        : (report.months ?? []).map((m) => ({ label: m.label.slice(0, 3), amount: m.amount }));

    return (
        <section className="bvr-section">
            <h2>{isMonthly ? 'Daily' : 'Monthly'} Consumption Amount (₱)</h2>
            <div
                className="bvr-chart"
                role="img"
                aria-label={`Bar chart of Bona Vida consumption amount per ${isMonthly ? 'day' : 'month'}, ${report.period_label}`}
            >
                {/* Fixed size (no ResponsiveContainer) so the chart renders identically in the hidden print copy. */}
                <BarChart width={690} height={190} data={data} margin={{ top: 16, right: 8, bottom: 0, left: 4 }}>
                    <CartesianGrid vertical={false} stroke="#bbb" strokeDasharray="2 2" />
                    <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={{ stroke: '#000' }}
                        tick={{ fill: '#000', fontSize: isMonthly ? 8 : 9 }}
                        interval={0}
                    />
                    <YAxis
                        tickFormatter={compactPeso}
                        tickLine={false}
                        axisLine={false}
                        width={52}
                        tick={{ fill: '#000', fontSize: 8 }}
                    />
                    <Bar dataKey="amount" fill="#3a3a3a" stroke="#000" strokeWidth={0.5} isAnimationActive={false}>
                        {!isMonthly && (
                            <LabelList
                                dataKey="amount"
                                position="top"
                                formatter={(v: unknown) => (Number(v) > 0 ? compactPeso(Number(v)) : '')}
                                style={{ fill: '#000', fontSize: 8 }}
                            />
                        )}
                    </Bar>
                </BarChart>
            </div>
        </section>
    );
}

function OfficeTable({ report }: { report: BonaVidaReport }) {
    const { totals } = report;

    return (
        <section className="bvr-section">
            <h2>Consumption by Office</h2>
            <table className="bvr-table">
                <thead>
                    <tr>
                        <th style={{ width: '6%' }}>No.</th>
                        <th>Office</th>
                        <th style={{ width: '12%' }}>Deliveries</th>
                        <th style={{ width: '12%' }}>Quantity</th>
                        <th style={{ width: '20%' }}>Amount</th>
                        <th style={{ width: '11%' }}>% Share</th>
                    </tr>
                </thead>
                <tbody>
                    {report.by_office.map((o, i) => (
                        <tr key={o.office_code}>
                            <td className="ctr">{i + 1}</td>
                            <td>
                                {o.office_name}
                                {o.office_name !== o.office_code && <span className="muted"> ({o.office_code})</span>}
                            </td>
                            <td className="num">{num(o.deliveries)}</td>
                            <td className="num">{num(o.qty)}</td>
                            <td className="num">{peso(o.amount)}</td>
                            <td className="num">{pct(o.amount, totals.amount)}</td>
                        </tr>
                    ))}
                    <tr className="bvr-total">
                        <td colSpan={2}>TOTAL</td>
                        <td className="num">{num(totals.deliveries)}</td>
                        <td className="num">{num(totals.qty)}</td>
                        <td className="num">{peso(totals.amount)}</td>
                        <td className="num">100.0%</td>
                    </tr>
                </tbody>
            </table>
        </section>
    );
}

function MonthlyDetailTable({ report }: { report: BonaVidaReport }) {
    const entries = report.entries ?? [];
    const { totals } = report;

    return (
        <section className="bvr-section">
            <h2>Detailed Deliveries</h2>
            <table className="bvr-table">
                <thead>
                    <tr>
                        <th style={{ width: '6%' }}>No.</th>
                        <th style={{ width: '14%' }}>Date Received</th>
                        <th style={{ width: '15%' }}>Invoice No.</th>
                        <th>Office</th>
                        <th style={{ width: '9%' }}>Qty</th>
                        <th style={{ width: '14%' }}>Unit Price</th>
                        <th style={{ width: '16%' }}>Amount</th>
                    </tr>
                </thead>
                <tbody>
                    {entries.map((e, i) => (
                        <tr key={e.id}>
                            <td className="ctr">{i + 1}</td>
                            <td className="ctr">{format(parseISO(e.date), 'MMM d, yyyy')}</td>
                            <td>{e.invoice_no}</td>
                            <td>{e.office_name}</td>
                            <td className="num">{num(e.qty)}</td>
                            <td className="num">{peso(e.price)}</td>
                            <td className="num">{peso(e.amount)}</td>
                        </tr>
                    ))}
                    <tr className="bvr-total">
                        <td colSpan={4}>TOTAL ({num(totals.deliveries)} deliveries)</td>
                        <td className="num">{num(totals.qty)}</td>
                        <td />
                        <td className="num">{peso(totals.amount)}</td>
                    </tr>
                </tbody>
            </table>
        </section>
    );
}

function YearlyDetailTable({ report }: { report: BonaVidaReport }) {
    const months = report.months ?? [];
    const { totals } = report;

    return (
        <section className="bvr-section">
            <h2>Month-by-Month Breakdown</h2>
            <table className="bvr-table">
                <thead>
                    <tr>
                        <th>Month</th>
                        <th style={{ width: '13%' }}>Deliveries</th>
                        <th style={{ width: '14%' }}>Offices Served</th>
                        <th style={{ width: '13%' }}>Quantity</th>
                        <th style={{ width: '20%' }}>Amount</th>
                        <th style={{ width: '11%' }}>% of Year</th>
                    </tr>
                </thead>
                <tbody>
                    {months.map((m) => (
                        <tr key={m.month}>
                            <td>{m.label}</td>
                            <td className="num">{m.deliveries ? num(m.deliveries) : '—'}</td>
                            <td className="num">{m.offices ? num(m.offices) : '—'}</td>
                            <td className="num">{m.qty ? num(m.qty) : '—'}</td>
                            <td className="num">{m.amount ? peso(m.amount) : '—'}</td>
                            <td className="num">{m.amount ? pct(m.amount, totals.amount) : '—'}</td>
                        </tr>
                    ))}
                    <tr className="bvr-total">
                        <td>TOTAL ({report.year})</td>
                        <td className="num">{num(totals.deliveries)}</td>
                        <td className="num">{num(totals.offices)}</td>
                        <td className="num">{num(totals.qty)}</td>
                        <td className="num">{peso(totals.amount)}</td>
                        <td className="num">100.0%</td>
                    </tr>
                </tbody>
            </table>
        </section>
    );
}

function Footer({ generatedAt }: { generatedAt: string }) {
    return (
        <section className="bvr-footer">
            <p className="bvr-generated">
                <strong>Date generated:</strong> {format(parseISO(generatedAt), "MMMM d, yyyy 'at' h:mm a")}
            </p>
        </section>
    );
}

export default function BonaVidaReportDocument({ report, header, generatedAt }: Props) {
    const isEmpty = report.totals.deliveries === 0;

    return (
        <div className="bvr-doc">
            {/* The outer table's <thead> is repeated by the browser at the top of every printed page. */}
            <table className="bvr-frame">
                <thead>
                    <tr>
                        <td>
                            <ReportHeader header={header} report={report} />
                        </td>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>
                            {isEmpty ? (
                                <section className="bvr-section bvr-empty">
                                    <strong>No Bona Vida records for this period.</strong>
                                    No deliveries were recorded {report.period_label.replace(/^For/, 'for')}.
                                    Total quantity: 0 · Total amount: {peso(0)}.
                                </section>
                            ) : (
                                <>
                                    <Summary report={report} />
                                    <ConsumptionChart report={report} />
                                    {report.type === 'monthly' ? (
                                        <MonthlyDetailTable report={report} />
                                    ) : (
                                        <YearlyDetailTable report={report} />
                                    )}
                                    <OfficeTable report={report} />
                                </>
                            )}
                            <Footer generatedAt={generatedAt} />
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    );
}
