import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, FileDown, Loader2, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import BonaVidaReportDocument, {
    BONA_VIDA_REPORT_CSS,
    type BonaVidaReport,
    type ReportHeaderInfo,
} from '@/components/bona-vida-monitoring/bonavidareportdocument';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

type ReportType = 'monthly' | 'yearly';

interface Props {
    report: BonaVidaReport;
    filters: { type: ReportType; year: number; month: number | null };
    years: number[];
    header: ReportHeaderInfo;
    generatedAt: string;
}

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

const REPORT_URL = '/bona-vida-monitoring/report';

export default function BonaVidaReportPage({ report, filters, years, header, generatedAt }: Props) {
    const [processing, setProcessing] = useState(false);
    const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);

    // A dedicated <body> child holds the print copy, so @media print can hide the whole app shell
    // (sidebar, header, toasts, dialogs) with one rule and let the report paginate naturally.
    useEffect(() => {
        // Drop any stale copy left behind by a previous mount (HMR, interrupted navigation).
        document.querySelectorAll('#bvr-print-root').forEach((node) => node.remove());
        const el = document.createElement('div');
        el.id = 'bvr-print-root';
        document.body.appendChild(el);
        setPrintRoot(el);
        return () => {
            el.remove();
        };
    }, []);

    const fallbackMonth = filters.month ?? (filters.year === new Date().getFullYear() ? new Date().getMonth() + 1 : 1);

    const load = (next: { type?: ReportType; year?: number; month?: number }) => {
        const type = next.type ?? filters.type;
        const params: Record<string, string | number> = { type, year: next.year ?? filters.year };
        if (type === 'monthly') params.month = next.month ?? fallbackMonth;

        router.get(REPORT_URL, params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
        });
    };

    const pdfParams = new URLSearchParams({ type: filters.type, year: String(filters.year) });
    if (filters.type === 'monthly' && filters.month) pdfParams.set('month', String(filters.month));
    pdfParams.set('download', '1');

    const doc = (
        <BonaVidaReportDocument report={report} header={header} generatedAt={generatedAt} />
    );

    return (
        <>
            <Head title={`${report.title} — ${report.period_label}`} />
            <style>{BONA_VIDA_REPORT_CSS}</style>

            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">Bona Vida Consumption Report</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Choose a report type and period, check the preview, then print or save as PDF.
                        </p>
                    </div>
                    <Button asChild variant="ghost" className="self-start">
                        <Link href="/bona-vida-monitoring">
                            <ArrowLeft className="mr-2 size-4" />
                            Back to Bona Vida Monitoring
                        </Link>
                    </Button>
                </div>

                {/* Filters & actions (screen only; the whole app shell is hidden when printing) */}
                <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        <ToggleGroup
                            type="single"
                            variant="outline"
                            value={filters.type}
                            onValueChange={(value) => value && value !== filters.type && load({ type: value as ReportType })}
                            aria-label="Report type"
                        >
                            <ToggleGroupItem value="monthly" className="px-4">Monthly</ToggleGroupItem>
                            <ToggleGroupItem value="yearly" className="px-4">Yearly</ToggleGroupItem>
                        </ToggleGroup>

                        {filters.type === 'monthly' && (
                            <Select
                                value={String(filters.month ?? fallbackMonth)}
                                onValueChange={(value) => load({ month: Number(value) })}
                            >
                                <SelectTrigger className="w-[150px]" aria-label="Month">
                                    <SelectValue placeholder="Month" />
                                </SelectTrigger>
                                <SelectContent>
                                    {MONTHS.map((label, i) => (
                                        <SelectItem key={label} value={String(i + 1)}>
                                            {label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        <Select value={String(filters.year)} onValueChange={(value) => load({ year: Number(value) })}>
                            <SelectTrigger className="w-[110px]" aria-label="Year">
                                <SelectValue placeholder="Year" />
                            </SelectTrigger>
                            <SelectContent>
                                {years.map((y) => (
                                    <SelectItem key={y} value={String(y)}>
                                        {y}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {processing && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading" />}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button asChild variant="outline" className="border-[#612A35]/40 text-[#612A35] hover:bg-[#612A35]/5">
                            <a href={`${REPORT_URL}/pdf?${pdfParams.toString()}`}>
                                <FileDown className="mr-2 size-4" />
                                Save as PDF
                            </a>
                        </Button>
                        <Button
                            type="button"
                            onClick={() => window.print()}
                            disabled={processing}
                            className="bg-[#612A35] text-white hover:bg-[#612A35]/90"
                        >
                            <Printer className="mr-2 size-4" />
                            Print Report
                        </Button>
                    </div>
                </div>

                <p className="-mt-3 text-xs text-muted-foreground">
                    Tip: in the print dialog, choose A4 paper and turn off the browser’s own “Headers and footers” for a clean copy.
                </p>

                {/* Preview: an A4-width sheet */}
                <div className="overflow-x-auto rounded-lg border bg-muted/40 p-4 sm:p-8">
                    <div
                        className="mx-auto bg-white shadow-md"
                        style={{ width: '210mm', minHeight: '297mm', padding: '12mm' }}
                        aria-label="Report preview"
                    >
                        {doc}
                    </div>
                </div>
            </div>

            {printRoot && createPortal(doc, printRoot)}
        </>
    );
}

BonaVidaReportPage.layout = {
    breadcrumbs: [
        { title: 'Property', href: '#' },
        { title: 'Bona Vida Monitoring', href: '/bona-vida-monitoring' },
        { title: 'Print Report', href: '/bona-vida-monitoring/report' },
    ],
};
