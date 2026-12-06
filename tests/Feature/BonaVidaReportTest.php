<?php

use App\Models\BonaVidaMonitoring;
use App\Models\Office;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function bonaVidaRecord(string $date, string $office, int $qty, string $price, string $amount, string $invoice): BonaVidaMonitoring
{
    return BonaVidaMonitoring::create([
        'date_received' => $date,
        'office_code' => $office,
        'qty' => $qty,
        'price' => $price,
        'total_amount' => $amount,
        'invoice_no' => $invoice,
        'invoice_date' => $date,
    ]);
}

beforeEach(function () {
    Office::create(['office_code' => 'OFC-A', 'office_name' => 'Alpha Office']);
    Office::create(['office_code' => 'OFC-B', 'office_name' => 'Beta Office']);

    // March 2026
    bonaVidaRecord('2026-03-02', 'OFC-A', 10, '35.50', '355.00', 'INV-1');
    bonaVidaRecord('2026-03-02', 'OFC-B', 3, '35.50', '106.50', 'INV-1');
    bonaVidaRecord('2026-03-31', 'OFC-A', 1, '0.10', '0.10', 'INV-2');
    // Same month, archived: must be excluded
    bonaVidaRecord('2026-03-15', 'OFC-B', 99, '1.00', '99.00', 'INV-X')->delete();
    // Neighbouring months / years: must be excluded from March
    bonaVidaRecord('2026-02-28', 'OFC-B', 5, '0.20', '1.00', 'INV-3');
    bonaVidaRecord('2026-04-01', 'OFC-A', 2, '0.10', '0.20', 'INV-4');
    bonaVidaRecord('2025-03-10', 'OFC-A', 7, '1.00', '7.00', 'INV-5');
});

it('builds the monthly report with totals matching the underlying records', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('bona-vida-monitoring.report', ['type' => 'monthly', 'year' => 2026, 'month' => 3]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('bona-vida-monitoring/report')
            ->where('report.type', 'monthly')
            ->where('report.period_label', 'For the Month of March 2026')
            ->where('report.totals.deliveries', 3)
            ->where('report.totals.invoices', 2)
            ->where('report.totals.offices', 2)
            ->where('report.totals.qty', 14)
            ->where('report.totals.amount', 461.6)
            ->has('report.entries', 3)
            ->has('report.daily', 31)
            ->where('report.daily.1.amount', 461.5) // March 2
            ->where('report.daily.30.amount', 0.1)  // March 31
            ->where('report.by_office.0.office_code', 'OFC-A')
            ->where('report.by_office.0.amount', 355.1)
            ->where('report.by_office.1.amount', 106.5)
        );
});

it('builds the yearly report with a month-by-month breakdown', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('bona-vida-monitoring.report', ['type' => 'yearly', 'year' => 2026]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('report.type', 'yearly')
            ->where('report.month', null)
            ->has('report.months', 12)
            ->where('report.months.1.amount', 1)      // February
            ->where('report.months.2.amount', 461.6)  // March
            ->where('report.months.2.deliveries', 3)
            ->where('report.months.3.amount', 0.2)    // April
            ->where('report.totals.deliveries', 5)
            ->where('report.totals.qty', 21)
            ->where('report.totals.amount', 462.8)
            ->where('years', fn ($years) => collect($years)->contains(2025) && collect($years)->contains(2026))
        );
});

it('returns an empty report for a period without data', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('bona-vida-monitoring.report', ['type' => 'monthly', 'year' => 2024, 'month' => 6]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('report.totals.deliveries', 0)
            ->where('report.totals.amount', 0)
            ->has('report.entries', 0)
        );
});

it('rejects an invalid period', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('bona-vida-monitoring.report', ['type' => 'weekly', 'month' => 13]))
        ->assertSessionHasErrors(['type', 'month']);
});

it('renders the monthly and yearly PDFs', function (array $params) {
    $response = $this->actingAs(User::factory()->create())
        ->get(route('bona-vida-monitoring.report.pdf', $params));

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('application/pdf')
        ->and(substr($response->getContent(), 0, 4))->toBe('%PDF');
})->with([
    'monthly' => [['type' => 'monthly', 'year' => 2026, 'month' => 3]],
    'yearly' => [['type' => 'yearly', 'year' => 2026]],
    'empty' => [['type' => 'monthly', 'year' => 2024, 'month' => 1]],
]);
