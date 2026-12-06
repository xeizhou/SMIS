<?php

namespace App\Http\Controllers;

use App\Services\BonaVidaReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BonaVidaReportController extends Controller
{
    public function __construct(private readonly BonaVidaReportService $reports) {}

    /**
     * Printable Monthly / Yearly Consumption Report page (preview + window.print()).
     */
    public function index(Request $request): Response
    {
        [$type, $year, $month] = $this->period($request);

        return Inertia::render('bona-vida-monitoring/report', [
            'report' => $this->reports->build($type, $year, $month),
            'filters' => ['type' => $type, 'year' => $year, 'month' => $month],
            'years' => $this->reports->availableYears(),
            'header' => $this->header(asset(config('reports.header.logo'))),
            'generatedAt' => now()->toIso8601String(),
        ]);
    }

    /**
     * Same report rendered server-side as a downloadable A4 PDF (dompdf).
     */
    public function pdf(Request $request)
    {
        [$type, $year, $month] = $this->period($request);
        $report = $this->reports->build($type, $year, $month);

        $pdf = Pdf::loadView('bona-vida-monitoring.report-pdf', [
            'report' => $report,
            'header' => $this->header(public_path(config('reports.header.logo'))),
            'generatedAt' => now(),
        ])->setPaper('A4', 'portrait');

        // Render first so the page count is known, then stamp "Page X of Y" on every page.
        $pdf->render();
        $dompdf = $pdf->getDomPDF();
        $canvas = $dompdf->getCanvas();
        $font = $dompdf->getFontMetrics()->getFont('DejaVu Sans', 'normal');
        $canvas->page_text(
            $canvas->get_width() - 100,
            $canvas->get_height() - 28,
            'Page {PAGE_NUM} of {PAGE_COUNT}',
            $font,
            8,
            [0, 0, 0]
        );

        $filename = $type === BonaVidaReportService::TYPE_MONTHLY
            ? sprintf('Bona-Vida-Monthly-Report-%d-%02d.pdf', $year, $month)
            : sprintf('Bona-Vida-Yearly-Report-%d.pdf', $year);

        return $request->boolean('download')
            ? $pdf->download($filename)
            : $pdf->stream($filename);
    }

    /**
     * @return array{0: string, 1: int, 2: int|null}
     */
    private function period(Request $request): array
    {
        $validated = $request->validate([
            'type' => ['nullable', 'in:monthly,yearly'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'month' => ['nullable', 'integer', 'min:1', 'max:12'],
        ]);

        $type = $validated['type'] ?? BonaVidaReportService::TYPE_MONTHLY;
        $year = (int) ($validated['year'] ?? now()->year);
        $month = $type === BonaVidaReportService::TYPE_MONTHLY
            ? (int) ($validated['month'] ?? now()->month)
            : null;

        return [$type, $year, $month];
    }

    /**
     * @return array<string, string|null>
     */
    private function header(string $logo): array
    {
        return [
            'country' => config('reports.header.country'),
            'university' => config('reports.header.university'),
            'campus' => config('reports.header.campus'),
            'office' => config('reports.header.office'),
            'address' => config('reports.header.address'),
            'logo' => $logo,
        ];
    }
}
