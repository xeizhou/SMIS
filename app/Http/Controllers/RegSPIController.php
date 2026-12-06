<?php

namespace App\Http\Controllers;

use App\Models\FundCluster;
use App\Models\RegspiMonitoring;
use App\Models\RrspMonitoring;
use App\Models\StockItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use App\Helpers\ValidationHelper;

class RegSPIController extends Controller
{
    /**
     * Display the RegSPI page.
     */
    public function index(Request $request): Response
    {
        $perPage = $request->integer('per_page', 10);
        $search = $request->string('search')->toString() ?: null;
        $rrspNo = $request->string('rrsp_no')->toString() ?: null;
        $fundClusterId = $request->string('fund_cluster_id')->toString() ?: null;
        $sortField = $request->string('sort_field')->toString();
        $sortDirection = $request->string('sort_direction')->toString() === 'desc' ? 'desc' : 'asc';
        $sorts = ['semi_expendable_property_no', 'item_description', 'issued_qty', 'balance_qty', 'created_at'];

        $regspis = RegspiMonitoring::query()
            ->with(['rrspMonitoring:rrsp_no,item_description', 'fundCluster:fund_cluster_id,fund_description'])
            ->when($search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('month_year', 'like', "%{$search}%")
                        ->orWhere('ics_no', 'like', "%{$search}%")
                        ->orWhere('semi_expendable_property_no', 'like', "%{$search}%")
                        ->orWhere('item_description', 'like', "%{$search}%")
                        ->orWhere('rrsp_no', 'like', "%{$search}%")
                        ->orWhereHas('rrspMonitoring', fn ($rrspQuery) => $rrspQuery->where('item_description', 'like', "%{$search}%"));
                });
            })
            ->when($rrspNo, fn ($query, $rrspNo) => $query->where('rrsp_no', $rrspNo))
            ->when($fundClusterId, fn ($query, $fundClusterId) => $query->where('fund_cluster_id', $fundClusterId))
            ->when(in_array($sortField, $sorts, true), fn ($q) => $q->orderBy($sortField, $sortDirection), fn ($q) => $q->orderByDesc('created_at'))
            ->paginateWithHighlight($perPage)
            ->withQueryString();

        return Inertia::render('regspi-monitoring/index', [
            'regspis' => $regspis,
            'filters' => [
                'search' => $search,
                'rrsp_no' => $rrspNo,
                'fund_cluster_id' => $fundClusterId,
                'sort_field' => $sortField ?: null,
                'sort_direction' => $sortDirection,
            ],
            'rrsps' => RrspMonitoring::select('id', 'rrsp_no', 'end_user_name')
                ->with('items')
                ->orderByDesc('created_at')
                ->get(),
            'fundClusters' => FundCluster::select('fund_cluster_id', 'fund_description')
                ->orderByDesc('created_at')
                ->get(),
            'stockItems' => StockItem::select('stock_no', 'item_name', 'description')->get(),
        ]);
    }

    /**
     * Store a newly created RegSPI record.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'month_year' => ['required', 'string', 'max:20', 'regex:' . ValidationHelper::pattern('monthYear')],
            'rrsp_no' => ['nullable', 'string', 'max:50', 'exists:rrsp_monitoring,rrsp_no'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.ics_no' => ['nullable', 'string', 'max:50', 'regex:' . ValidationHelper::pattern('icsNo')],
            'items.*.fund_cluster_id' => ['required', 'string', 'max:20', 'exists:fund_clusters,fund_cluster_id'],
            'items.*.stock_no' => ['nullable', 'string', 'max:50'],
            'items.*.semi_expendable_property_no' => ['nullable', 'string', 'max:100'],
            'items.*.item_description' => ['required', 'string', 'max:255'],
            'items.*.estimated_useful_life' => ['nullable', 'integer', 'min:0'],
            'items.*.issued_qty' => ['nullable', 'integer', 'min:0'],
            'items.*.issued_office_officer' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameWithAmpersand')],
            'items.*.returned_qty' => ['nullable', 'integer', 'min:0'],
            'items.*.returned_office_officer' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameWithAmpersand')],
            'items.*.reissued_qty' => ['nullable', 'integer', 'min:0'],
            'items.*.reissued_office_officer' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameWithAmpersand')],
            'items.*.disposed_qty' => ['nullable', 'integer', 'min:0'],
            'items.*.balance_qty' => ['nullable', 'integer', 'min:0'],
            'items.*.amount' => ['required', 'numeric', 'min:0'],
            'items.*.remarks' => ['nullable', 'string', 'max:255'],
        ], [
            'month_year.regex' => ValidationHelper::message('monthYear'),
            'items.*.ics_no.regex' => ValidationHelper::message('numbersOnly'),
            'items.*.issued_office_officer.regex' => ValidationHelper::message('namesWithAmpersand'),
            'items.*.returned_office_officer.regex' => ValidationHelper::message('namesWithAmpersand'),
            'items.*.reissued_office_officer.regex' => ValidationHelper::message('namesWithAmpersand'),
        ], [
            'month_year' => 'Month / Year',
            'items' => 'Items',
            'items.*.ics_no' => 'ICS No.',
            'items.*.fund_cluster_id' => 'Fund Cluster',
            'items.*.stock_no' => 'Stock No.',
            'items.*.semi_expendable_property_no' => 'Semi-Expendable Property No.',
            'items.*.item_description' => 'Item Description',
            'items.*.estimated_useful_life' => 'Estimated Useful Life',
            'items.*.issued_qty' => 'Issued Qty',
            'items.*.issued_office_officer' => 'Issued Office / Officer',
            'items.*.returned_qty' => 'Returned Qty',
            'items.*.returned_office_officer' => 'Returned Office / Officer',
            'items.*.reissued_qty' => 'Reissued Qty',
            'items.*.reissued_office_officer' => 'Reissued Office / Officer',
            'items.*.disposed_qty' => 'Disposed Qty',
            'items.*.balance_qty' => 'Balance Qty',
            'items.*.amount' => 'Amount',
            'items.*.remarks' => 'Remarks',
        ]);

        foreach ($validated['items'] as $itemData) {
            $issued = (int) ($itemData['issued_qty'] ?? 0);
            $returned = (int) ($itemData['returned_qty'] ?? 0);
            $reissued = (int) ($itemData['reissued_qty'] ?? 0);
            $disposed = (int) ($itemData['disposed_qty'] ?? 0);
            $balance = $issued - $returned + $reissued - $disposed;

            RegspiMonitoring::create([
                'month_year' => $validated['month_year'],
                'ics_no' => $itemData['ics_no'] ?? null,
                'rrsp_no' => $validated['rrsp_no'] ?? null,
                'fund_cluster_id' => $itemData['fund_cluster_id'] ?? null,
                'stock_no' => $itemData['stock_no'] ?? null,
                'semi_expendable_property_no' => self::cleanPropertyNo($itemData['semi_expendable_property_no'] ?? null),
                'item_description' => $itemData['item_description'] ?? null,
                'estimated_useful_life' => $itemData['estimated_useful_life'] ?? null,
                'issued_qty' => $issued,
                'issued_office_officer' => $itemData['issued_office_officer'] ?? null,
                'returned_qty' => $returned,
                'returned_office_officer' => $itemData['returned_office_officer'] ?? null,
                'reissued_qty' => $reissued,
                'reissued_office_officer' => $itemData['reissued_office_officer'] ?? null,
                'disposed_qty' => $disposed,
                'balance_qty' => $balance,
                'amount' => $itemData['amount'],
                'remarks' => $itemData['remarks'] ?? null,
            ]);
        }

        return redirect()->back()->with('success', 'RegSPI record added successfully.');
    }

    /**
     * Update the specified RegSPI record.
     */
    public function update(Request $request, RegspiMonitoring $regspi): RedirectResponse
    {
        $validated = $request->validate([
            'month_year' => ['required', 'string', 'max:20', 'regex:' . ValidationHelper::pattern('monthYear')],
            'ics_no' => ['nullable', 'string', 'max:50', 'regex:' . ValidationHelper::pattern('icsNo')],
            'rrsp_no' => ['nullable', 'string', 'max:50', 'exists:rrsp_monitoring,rrsp_no'],
            'fund_cluster_id' => ['required', 'string', 'max:20', 'exists:fund_clusters,fund_cluster_id'],
            'stock_no' => ['nullable', 'string', 'max:50'],
            'semi_expendable_property_no' => ['nullable', 'string', 'max:100'],
            'item_description' => ['required', 'string', 'max:255'],
            'estimated_useful_life' => ['nullable', 'integer', 'min:0'],
            'issued_qty' => ['nullable', 'integer', 'min:0'],
            'issued_office_officer' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameWithAmpersand')],
            'returned_qty' => ['nullable', 'integer', 'min:0'],
            'returned_office_officer' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameWithAmpersand')],
            'reissued_qty' => ['nullable', 'integer', 'min:0'],
            'reissued_office_officer' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameWithAmpersand')],
            'disposed_qty' => ['nullable', 'integer', 'min:0'],
            'balance_qty' => ['nullable', 'integer', 'min:0'],
            'amount' => ['required', 'numeric', 'min:0'],
            'remarks' => ['nullable', 'string', 'max:255'],
        ], [
            'month_year.regex' => ValidationHelper::message('monthYear'),
            'ics_no.regex' => ValidationHelper::message('numbersOnly'),
            'issued_office_officer.regex' => ValidationHelper::message('namesWithAmpersand'),
            'returned_office_officer.regex' => ValidationHelper::message('namesWithAmpersand'),
            'reissued_office_officer.regex' => ValidationHelper::message('namesWithAmpersand'),
        ], [
            'month_year' => 'Month / Year',
            'ics_no' => 'ICS No.',
            'rrsp_no' => 'RRSP No.',
            'fund_cluster_id' => 'Fund Cluster',
            'stock_no' => 'Stock No.',
            'semi_expendable_property_no' => 'Semi-Expendable Property No.',
            'item_description' => 'Item Description',
            'estimated_useful_life' => 'Estimated Useful Life',
            'issued_qty' => 'Issued Qty',
            'issued_office_officer' => 'Issued Office / Officer',
            'returned_qty' => 'Returned Qty',
            'returned_office_officer' => 'Returned Office / Officer',
            'reissued_qty' => 'Reissued Qty',
            'reissued_office_officer' => 'Reissued Office / Officer',
            'disposed_qty' => 'Disposed Qty',
            'balance_qty' => 'Balance Qty',
            'amount' => 'Amount',
            'remarks' => 'Remarks',
        ]);

        $validated['issued_qty'] = (int) ($validated['issued_qty'] ?? 0);
        $validated['returned_qty'] = (int) ($validated['returned_qty'] ?? 0);
        $validated['reissued_qty'] = (int) ($validated['reissued_qty'] ?? 0);
        $validated['disposed_qty'] = (int) ($validated['disposed_qty'] ?? 0);
        $validated['balance_qty'] = ($validated['issued_qty'] - $validated['returned_qty'] + $validated['reissued_qty'] - $validated['disposed_qty']);

        $validated['semi_expendable_property_no'] = self::cleanPropertyNo($validated['semi_expendable_property_no'] ?? null);

        $regspi->update($validated);

        return redirect()->back()->with('success', 'RegSPI record updated successfully.');
    }

    /**
     * Property No. is optional. The form pre-fills an "ICS-<fund cluster>-" prefix when a fund
     * cluster is chosen, so a value that is only that prefix (or blank) means "not provided".
     */
    private static function cleanPropertyNo(?string $value): ?string
    {
        $value = trim((string) $value);

        return ($value === '' || preg_match('/^ICS-[^-]+-$/', $value)) ? null : $value;
    }

    /**
     * Remove the specified RegSPI record.
     */
    public function destroy(Request $request, RegspiMonitoring $regspi): RedirectResponse
    {
        $rrsps = \App\Models\RrspMonitoring::where('rrsp_no', $regspi->rrsp_no)->get();

        if ($rrsps->count() > 0) {
            $parts = [];

            if ($rrsps->count() > 0) {
                $count = $rrsps->count();
                $str = "{$count} Linked RRSP" . ($count > 1 ? 's' : '') . "\n";
                foreach ($rrsps as $rrsp) {
                    $str .= "- RRSP No.: {$rrsp->rrsp_no}\n";
                }
                $parts[] = rtrim($str);
            }

            return redirect()->back()->with('error',
                "This RegSPI record has linked records. Please remove them first:\n" . implode("\n", $parts)
            );
        }

        $regspi->archiveMetadata()->create([
            'identity_document' => $regspi->semi_expendable_property_no,
            'archived_from' => 'Assets > RegSPI Monitoring',
            'archived_by' => $request->user()?->id,
        ]);

        $regspi->delete();

        return redirect()->back()->with('success', 'RegSPI record archived successfully.');
    }
}
