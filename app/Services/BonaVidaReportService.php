<?php

namespace App\Services;

use App\Models\BonaVidaMonitoring;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Builds the Bona Vida Monthly / Yearly Consumption Report.
 *
 * Totals are summed in centavos (integers) from the stored total_amount column so
 * the report always matches the recorded amounts exactly, with no float drift.
 * Aggregation happens in PHP (not YEAR()/strftime) so it works on any database driver.
 * Archived (soft-deleted) records are excluded automatically.
 */
class BonaVidaReportService
{
    public const TYPE_MONTHLY = 'monthly';

    public const TYPE_YEARLY = 'yearly';

    /**
     * @return array<string, mixed>
     */
    public function build(string $type, int $year, ?int $month = null): array
    {
        $type = $type === self::TYPE_YEARLY ? self::TYPE_YEARLY : self::TYPE_MONTHLY;

        if ($type === self::TYPE_MONTHLY) {
            $start = CarbonImmutable::create($year, $month ?? 1, 1)->startOfMonth();
            $end = $start->endOfMonth();
        } else {
            $start = CarbonImmutable::create($year, 1, 1)->startOfYear();
            $end = $start->endOfYear();
        }

        $records = BonaVidaMonitoring::with('office')
            ->whereDate('date_received', '>=', $start->toDateString())
            ->whereDate('date_received', '<=', $end->toDateString())
            ->orderBy('date_received')
            ->orderBy('invoice_no')
            ->orderBy('bvm_id')
            ->get();

        $report = [
            'type' => $type,
            'year' => $year,
            'month' => $type === self::TYPE_MONTHLY ? $start->month : null,
            'title' => $type === self::TYPE_MONTHLY
                ? 'Bona Vida Monthly Consumption Report'
                : 'Bona Vida Yearly Consumption Report',
            'period_label' => $type === self::TYPE_MONTHLY
                ? 'For the Month of '.$start->format('F Y')
                : 'For the Year '.$year,
            'period_start' => $start->toDateString(),
            'period_end' => $end->toDateString(),
            'totals' => $this->totals($records),
            'by_office' => $this->byOffice($records),
        ];

        if ($type === self::TYPE_MONTHLY) {
            $report['entries'] = $records->map(fn (BonaVidaMonitoring $r) => [
                'id' => $r->bvm_id,
                'date' => $r->date_received->toDateString(),
                'invoice_no' => $r->invoice_no,
                'office_code' => $r->office_code,
                'office_name' => $r->office?->office_name ?? $r->office_code,
                'qty' => (int) $r->qty,
                'price' => $this->toPesos($this->toCents($r->price)),
                'amount' => $this->toPesos($this->toCents($r->total_amount)),
                'remarks' => $r->remarks,
            ])->values()->all();
            $report['daily'] = $this->daily($records, $start, $end);
        } else {
            $report['months'] = $this->monthly($records, $year);
        }

        return $report;
    }

    /**
     * Years selectable in the UI: every year with data, plus the current year.
     *
     * @return list<int>
     */
    public function availableYears(): array
    {
        $current = (int) now()->year;
        $min = BonaVidaMonitoring::min('date_received');
        $max = BonaVidaMonitoring::max('date_received');

        $from = $min ? min((int) substr((string) $min, 0, 4), $current) : $current;
        $to = $max ? max((int) substr((string) $max, 0, 4), $current) : $current;

        return array_reverse(range($from, $to));
    }

    /**
     * @param  Collection<int, BonaVidaMonitoring>  $records
     * @return array{deliveries: int, invoices: int, offices: int, qty: int, amount: float}
     */
    private function totals(Collection $records): array
    {
        return [
            'deliveries' => $records->count(),
            'invoices' => $records->pluck('invoice_no')->unique()->count(),
            'offices' => $records->pluck('office_code')->unique()->count(),
            'qty' => (int) $records->sum('qty'),
            'amount' => $this->toPesos($records->sum(fn ($r) => $this->toCents($r->total_amount))),
        ];
    }

    /**
     * @param  Collection<int, BonaVidaMonitoring>  $records
     * @return list<array<string, mixed>>
     */
    private function byOffice(Collection $records): array
    {
        return $records
            ->groupBy('office_code')
            ->map(fn (Collection $group, string $code) => [
                'office_code' => $code,
                'office_name' => $group->first()->office?->office_name ?? $code,
                'deliveries' => $group->count(),
                'qty' => (int) $group->sum('qty'),
                'amount_cents' => $group->sum(fn ($r) => $this->toCents($r->total_amount)),
            ])
            ->sortBy([['amount_cents', 'desc'], ['office_name', 'asc']])
            ->map(fn (array $row) => [
                'office_code' => $row['office_code'],
                'office_name' => $row['office_name'],
                'deliveries' => $row['deliveries'],
                'qty' => $row['qty'],
                'amount' => $this->toPesos($row['amount_cents']),
            ])
            ->values()
            ->all();
    }

    /**
     * One row per calendar day of the month (zero-filled) for the chart.
     *
     * @param  Collection<int, BonaVidaMonitoring>  $records
     * @return list<array{date: string, day: int, deliveries: int, qty: int, amount: float}>
     */
    private function daily(Collection $records, CarbonImmutable $start, CarbonImmutable $end): array
    {
        $grouped = $records->groupBy(fn ($r) => $r->date_received->toDateString());
        $days = [];

        for ($day = $start; $day->lte($end); $day = $day->addDay()) {
            $group = $grouped->get($day->toDateString(), collect());
            $days[] = [
                'date' => $day->toDateString(),
                'day' => $day->day,
                'deliveries' => $group->count(),
                'qty' => (int) $group->sum('qty'),
                'amount' => $this->toPesos($group->sum(fn ($r) => $this->toCents($r->total_amount))),
            ];
        }

        return $days;
    }

    /**
     * Twelve rows (January–December, zero-filled).
     *
     * @param  Collection<int, BonaVidaMonitoring>  $records
     * @return list<array{month: int, label: string, deliveries: int, offices: int, qty: int, amount: float}>
     */
    private function monthly(Collection $records, int $year): array
    {
        $grouped = $records->groupBy(fn ($r) => $r->date_received->month);
        $months = [];

        foreach (range(1, 12) as $m) {
            $group = $grouped->get($m, collect());
            $months[] = [
                'month' => $m,
                'label' => CarbonImmutable::create($year, $m, 1)->format('F'),
                'deliveries' => $group->count(),
                'offices' => $group->pluck('office_code')->unique()->count(),
                'qty' => (int) $group->sum('qty'),
                'amount' => $this->toPesos($group->sum(fn ($r) => $this->toCents($r->total_amount))),
            ];
        }

        return $months;
    }

    private function toCents(mixed $value): int
    {
        return (int) round(((float) $value) * 100);
    }

    private function toPesos(int $cents): float
    {
        return round($cents / 100, 2);
    }
}
