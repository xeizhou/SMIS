<?php

namespace App\Http\Controllers;

use App\Helpers\ValidationHelper;
use App\Models\Delivery;
use App\Models\ServePo;
use App\Models\Supplier;
use App\Models\Attachment;
use App\Services\DeliveryImportService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class DeliveriesController extends Controller
{
    /**
     * Display the Deliveries page.
     */
    public function index(Request $request): Response
    {
        $perPage = $request->integer('per_page', 10);
        $search = $request->string('search')->toString() ?: null;
        $status = $request->string('status')->toString() ?: null;
        $poNumber = $request->string('po_number')->toString() ?: null;
        $sortField = $request->string('sort_field')->toString();
        $sortDirection = $request->string('sort_direction')->toString() === 'desc' ? 'desc' : 'asc';
        $sorts = [
            'po_number' => 'po_number',
            'supplier' => Supplier::select('supplier_name')->whereColumn('supplier_list.supplier_id', 'delivery.supplier_id'),
            'delivery_date' => 'delivery_date',
            'status' => 'status',
        ];

        $deliveries = Delivery::query()
            ->with([
                'supplier:supplier_id,supplier_name',
                'servePo:po_number,total_amount_po,end_user,delivery_term,po_received_date,supplier_id,item_description',
                'servePo.letterMonitorings:po_number,type_of_letter',
                'servePo.inspectionEntries',
                'attachments',
                'deliveryDates',
                'deliveryDocuments',
            ])
            ->when($search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('delivery_id', 'like', "%{$search}%")
                        ->orWhere('po_number', 'like', "%{$search}%")
                        ->orWhere('place_of_delivery', 'like', "%{$search}%")
                        ->orWhere('received_by_1', 'like', "%{$search}%")
                        ->orWhere('received_by_2', 'like', "%{$search}%")
                        ->orWhereHas('servePo', fn ($poQuery) => $poQuery->where('item_description', 'like', "%{$search}%"))
                        ->orWhere('status', 'like', "%{$search}%")
                        ->orWhereHas('supplier', fn ($supplierQuery) => $supplierQuery->where('supplier_name', 'like', "%{$search}%"));
                });
            })
            ->when($status, fn ($query, $status) => $query->where('status', $status))
            ->when($poNumber, fn ($query, $poNumber) => $query->where('po_number', $poNumber))
            ->when(isset($sorts[$sortField]), fn ($query) => $query->orderBy($sorts[$sortField], $sortDirection), fn ($query) => $query->orderByDesc('data_entry_timestamp'))
            ->paginateWithHighlight($perPage)
            ->withQueryString();

        return Inertia::render('deliveries/index', [
            'deliveries' => $deliveries,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'po_number' => $poNumber,
                'sort_field' => $sortField ?: null,
                'sort_direction' => $sortDirection,
            ],
            'purchaseOrders' => fn () => ServePo::query()
                ->select(['po_number', 'supplier_id', 'total_amount_po', 'end_user', 'delivery_term', 'po_received_date'])
                ->withCount(['deliveries as delivery_count' => fn ($query) => $query->whereRaw("UPPER(COALESCE(status, '')) <> 'CANCELLED'")])
                ->withSum(['deliveries as total_delivered_amount' => fn ($query) => $query->whereRaw("UPPER(COALESCE(status, '')) <> 'CANCELLED'")], 'total_amount_delivered')
                ->with(['supplier:supplier_id,supplier_name', 'inspectionEntries'])
                ->orderByDesc('created_at')
                ->get(),
            'statuses' => ['PENDING', 'PARTIAL', 'COMPLETE', 'CANCELLED'],
            'suppliers' => fn () => Supplier::select('supplier_id', 'supplier_name')
                ->orderByDesc('supplier_id')
                ->get(),
        ]);
    }

    /**
     * Store a newly created delivery.
     */
    public function store(Request $request): RedirectResponse
    {
    $validated = $request->validate([
        'delivery_id' => ['nullable', 'string', 'max:50', 'unique:delivery,delivery_id'],
        'po_number' => ['required', 'string', 'max:50', 'exists:serve_po,po_number'],
        'supplier_id' => ['nullable', 'exists:supplier_list,supplier_id'],
        'delivery_dates' => ['nullable', 'array'],
        'delivery_dates.*' => ['date'],
        'delivery_receipts' => ['nullable', 'array'],
        'delivery_receipts.*.number' => ['required', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('deliveryReceiptRef')],
        'delivery_receipts.*.date' => ['required', 'date'],
        'invoices' => ['nullable', 'array'],
        'invoices.*.number' => ['required', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('invoiceDocumentRef')],
        'invoices.*.date' => ['required', 'date'],
        'po_date_received' => ['nullable', 'date'],
        'delivery_term' => ['nullable', 'integer', 'min:0'],
        'due_date' => ['nullable', 'date'],
        'no_of_days_ld' => ['nullable', 'integer', 'min:0'],
        'received_by_1' => ['nullable', 'string', 'max:150', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
        'received_by_2' => ['nullable', 'string', 'max:150', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
        'end_user' => ['nullable', 'string', 'max:150'],
        'place_of_delivery' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('address')],
        'status' => ['nullable', 'string', 'max:50'],
        'remarks' => ['nullable', 'string'],
        'total_amount_delivered' => ['nullable', 'numeric', 'min:0'],
        'po_total_amount' => ['nullable', 'numeric', 'min:0'],
        'folder_link' => ['nullable', 'string', 'max:500', 'regex:' . ValidationHelper::pattern('documentLink')],
        'inspection_entries' => ['nullable', 'array'],
        'inspection_entries.*.iar_number' => ['nullable', 'string', 'max:100', 'regex:' . ValidationHelper::pattern('iarNumber')],
        'inspection_entries.*.inspected_by' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
        'inspection_entries.*.inspection_date' => ['nullable', 'date'],
    ], [
        'received_by_1.regex' => ValidationHelper::message('names'),
        'received_by_2.regex' => ValidationHelper::message('names'),
        'place_of_delivery.regex' => ValidationHelper::message('address'),
        'folder_link.regex' => ValidationHelper::message('documentLink'),
        'delivery_receipts.*.number.regex' => ValidationHelper::message('deliveryReceiptRef'),
        'invoices.*.number.regex' => ValidationHelper::message('invoiceDocumentRef'),
        'inspection_entries.*.iar_number.regex' => ValidationHelper::message('numbersOnly'),
        'inspection_entries.*.inspected_by.regex' => ValidationHelper::message('names'),
    ]);

    $dates = collect($validated['delivery_dates'] ?? [])->filter()->values();
    $deliveryReceipts = $validated['delivery_receipts'] ?? [];
    $invoices = $validated['invoices'] ?? [];
    $inspectionEntries = collect($validated['inspection_entries'] ?? [])
        ->filter(fn ($entry) => ! empty($entry['iar_number']) || ! empty($entry['inspected_by']) || ! empty($entry['inspection_date']))
        ->values();
    unset($validated['delivery_dates']);
    unset($validated['delivery_receipts'], $validated['invoices'], $validated['inspection_entries']);

    $validated['delivery_id'] ??= now()->format('YmdHis').'-'.substr(md5(uniqid()), 0, 6);
    $validated['total_amount_delivered'] ??= 0;
    $validated['delivery_date'] = $dates->sort()->last();

    DB::transaction(function () use ($validated, $dates, $deliveryReceipts, $invoices, $inspectionEntries) {
        $po = ServePo::query()->whereKey($validated['po_number'])->lockForUpdate()->firstOrFail();
        $validated['po_total_amount'] = $po->total_amount_po ?? 0;
        $delivery = Delivery::create($validated);

        foreach ($dates as $date) {
            $delivery->deliveryDates()->create(['delivery_date' => $date]);
        }
        foreach ($deliveryReceipts as $receipt) {
            $delivery->deliveryDocuments()->create([
                'document_type' => 'delivery_receipt',
                'document_number' => $receipt['number'],
                'document_date' => $receipt['date'],
            ]);
        }
        foreach ($invoices as $invoice) {
            $delivery->deliveryDocuments()->create([
                'document_type' => 'invoice',
                'document_number' => $invoice['number'],
                'document_date' => $invoice['date'],
            ]);
        }
        if ($inspectionEntries->isNotEmpty()) {
            $po->inspectionEntries()->delete();
            foreach ($inspectionEntries as $entry) {
                $po->inspectionEntries()->create([
                    'iar_number' => $entry['iar_number'] ?? null,
                    'inspected_by' => $entry['inspected_by'] ?? null,
                    'inspection_date' => $entry['inspection_date'] ?? null,
                ]);
            }
        }

        $this->syncDeliveryCompletion($po, $delivery);
    });

    return redirect()->back()->with('success', 'Delivery record added successfully.');
    }

    /**
     * Update the specified delivery.
     */
    /**
 * Update the specified delivery.
 */
    public function update(Request $request, Delivery $delivery): RedirectResponse
    {
        $validated = $request->validate([
            'po_number' => ['required', 'string', 'max:50', 'exists:serve_po,po_number'],
            'supplier_id' => ['nullable', 'exists:supplier_list,supplier_id'],
            'delivery_dates' => ['nullable', 'array'],
            'delivery_dates.*' => ['date'],
            'delivery_receipts' => ['nullable', 'array'],
            'delivery_receipts.*.number' => ['required', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('deliveryReceiptRef')],
            'delivery_receipts.*.date' => ['required', 'date'],
            'invoices' => ['nullable', 'array'],
            'invoices.*.number' => ['required', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('invoiceDocumentRef')],
            'invoices.*.date' => ['required', 'date'],
            'po_date_received' => ['nullable', 'date'],
            'delivery_term' => ['nullable', 'integer', 'min:0'],
            'due_date' => ['nullable', 'date'],
            'no_of_days_ld' => ['nullable', 'integer', 'min:0'],
            'received_by_1' => ['nullable', 'string', 'max:150', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
            'received_by_2' => ['nullable', 'string', 'max:150', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
            'end_user' => ['nullable', 'string', 'max:150'],
            'place_of_delivery' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('address')],
            'status' => ['nullable', 'string', 'max:50'],
            'remarks' => ['nullable', 'string'],
            'total_amount_delivered' => ['nullable', 'numeric', 'min:0'],
            'po_total_amount' => ['nullable', 'numeric', 'min:0'],
            'folder_link' => ['nullable', 'string', 'max:500', 'regex:' . ValidationHelper::pattern('documentLink')],
            'inspection_entries' => ['nullable', 'array'],
            'inspection_entries.*.iar_number' => ['nullable', 'string', 'max:100', 'regex:' . ValidationHelper::pattern('iarNumber')],
            'inspection_entries.*.inspected_by' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
            'inspection_entries.*.inspection_date' => ['nullable', 'date'],
        ], [
            'received_by_1.regex' => ValidationHelper::message('names'),
            'received_by_2.regex' => ValidationHelper::message('names'),
            'place_of_delivery.regex' => ValidationHelper::message('address'),
            'folder_link.regex' => ValidationHelper::message('documentLink'),
            'delivery_receipts.*.number.regex' => ValidationHelper::message('deliveryReceiptRef'),
            'invoices.*.number.regex' => ValidationHelper::message('invoiceDocumentRef'),
            'inspection_entries.*.iar_number.regex' => ValidationHelper::message('numbersOnly'),
            'inspection_entries.*.inspected_by.regex' => ValidationHelper::message('names'),
        ]);

        $dates = collect($validated['delivery_dates'] ?? [])->filter()->values();
        $deliveryReceipts = $validated['delivery_receipts'] ?? [];
        $invoices = $validated['invoices'] ?? [];
        $deliveryReceiptsProvided = $request->has('delivery_receipts');
        $invoicesProvided = $request->has('invoices');
        $inspectionEntriesProvided = $request->has('inspection_entries');
        $inspectionEntries = collect($validated['inspection_entries'] ?? [])
            ->filter(fn ($entry) => ! empty($entry['iar_number']) || ! empty($entry['inspected_by']) || ! empty($entry['inspection_date']))
            ->values();
        unset($validated['delivery_dates']);
        unset($validated['delivery_receipts'], $validated['invoices'], $validated['inspection_entries']);

        $validated['total_amount_delivered'] ??= 0;
        $previousPoNumber = $delivery->po_number;

        DB::transaction(function () use ($validated, $dates, $delivery, $previousPoNumber, $deliveryReceipts, $invoices, $deliveryReceiptsProvided, $invoicesProvided, $inspectionEntriesProvided, $inspectionEntries) {
            $po = ServePo::query()->whereKey($validated['po_number'])->lockForUpdate()->firstOrFail();
            $validated['po_total_amount'] = $po->total_amount_po ?? 0;

            if ($dates->isNotEmpty()) {
                $validated['delivery_date'] = $dates->sort()->last();
            }

            $delivery->update($validated);

            if ($dates->isNotEmpty()) {
                $delivery->deliveryDates()->delete();
                foreach ($dates as $date) {
                    $delivery->deliveryDates()->create(['delivery_date' => $date]);
                }
            }

            if ($deliveryReceiptsProvided) {
                $delivery->deliveryDocuments()
                    ->where('document_type', 'delivery_receipt')
                    ->delete();
                foreach ($deliveryReceipts as $receipt) {
                    $delivery->deliveryDocuments()->create([
                        'document_type' => 'delivery_receipt',
                        'document_number' => $receipt['number'],
                        'document_date' => $receipt['date'],
                    ]);
                }
            }
            if ($invoicesProvided) {
                $delivery->deliveryDocuments()
                    ->where('document_type', 'invoice')
                    ->delete();
                foreach ($invoices as $invoice) {
                    $delivery->deliveryDocuments()->create([
                        'document_type' => 'invoice',
                        'document_number' => $invoice['number'],
                        'document_date' => $invoice['date'],
                    ]);
                }
            }
            if ($inspectionEntriesProvided) {
                $po->inspectionEntries()->delete();
                foreach ($inspectionEntries as $entry) {
                    $po->inspectionEntries()->create([
                        'iar_number' => $entry['iar_number'] ?? null,
                        'inspected_by' => $entry['inspected_by'] ?? null,
                        'inspection_date' => $entry['inspection_date'] ?? null,
                    ]);
                }
            }

            $this->syncDeliveryCompletion($po, $delivery->fresh());

            if ($previousPoNumber !== $po->po_number) {
                $previousPo = ServePo::query()->find($previousPoNumber);
                if ($previousPo) {
                    $this->syncDeliveryCompletion($previousPo);
                }
            }
        });

        return redirect()->back()->with('success', 'Delivery record updated successfully.');
    }

    /**
     * Remove the specified delivery.
     */
    public function destroy(Request $request, Delivery $delivery): RedirectResponse
    {
        $po = $delivery->servePo;

        // Create an archive record before soft deleting
        $delivery->archiveMetadata()->create([
            'identity_document' => $delivery->po_number,
            'archived_from' => 'Procurement > Delivery Monitoring',
            'archived_by' => $request->user()?->id,
        ]);

        $delivery->delete();

        if ($po) {
            $this->syncDeliveryCompletion($po);
        }

        return redirect()->back()->with('success', 'Delivery record archived successfully.');
    }

    private function syncDeliveryCompletion(ServePo $po, ?Delivery $currentDelivery = null): void
    {
        if ($po->syncDeliveryStatusFromApprovedLetters()) {
            return;
        }

        $activeDeliveries = $po->deliveries()
            ->whereRaw("UPPER(COALESCE(status, '')) <> 'CANCELLED'");
        $deliveryCount = (clone $activeDeliveries)->count();
        $deliveredAmount = (float) (clone $activeDeliveries)->sum('total_amount_delivered');
        $poAmount = (float) ($po->total_amount_po ?? 0);
        $isComplete = $deliveryCount > 0 && $poAmount > 0 && $deliveredAmount >= $poAmount;

        $deliveryToUpdate = $currentDelivery && strtoupper((string) $currentDelivery->status) !== 'CANCELLED'
            ? $currentDelivery
            : null;
        if (! $deliveryToUpdate && $deliveryCount > 0) {
            $deliveryToUpdate = (clone $activeDeliveries)
                ->orderByDesc('data_entry_timestamp')
                ->first();
        }

        if ($deliveryToUpdate && strtoupper((string) $deliveryToUpdate->status) !== 'CANCELLED') {
            $deliveryToUpdate->update([
                'status' => $isComplete ? 'COMPLETE' : ($deliveryToUpdate->delivery_date ? 'PARTIAL' : 'PENDING'),
            ]);
        }

        if ($isComplete && ! $po->date_completed) {
            $po->update(['date_completed' => now()->toDateString()]);
        }
    }

    /**
     * Upload attachments for a delivery.
     */
    public function uploadAttachments(Request $request, Delivery $delivery)
    {
        $request->validate([
            'files' => 'required|array',
            'files.*' => 'file|mimes:pdf,jpg,jpeg,png|max:10240', // 10MB each
        ]);

        foreach ($request->file('files') as $file) {
            $path = $file->store('delivery-attachments/' . $delivery->delivery_id, 'public');

            $delivery->attachments()->create([
                'original_name' => $file->getClientOriginalName(),
                'file_path' => $path,
                'mime_type' => $file->getMimeType(),
                'file_size' => $file->getSize(),
            ]);
        }

        return back()->with('success', 'Attachment(s) uploaded successfully.');
    }

    /**
     * Delete an attachment.
     */
    public function deleteAttachment(Attachment $attachment)
    {
        Storage::disk('public')->delete($attachment->file_path);
        $attachment->delete();

        return back()->with('success', 'Attachment deleted successfully.');
    }

    /**
     * Import deliveries from uploaded CSV or Excel file.
     */
    public function import(Request $request, DeliveryImportService $importService): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx,xls', 'max:20480'],
            'merge_existing' => ['nullable'],
        ]);

        $file = $request->file('file');
        $mergeExisting = $request->boolean('merge_existing', true);

        try {
            $result = $importService->importFile($file, $mergeExisting);
        } catch (\Throwable $e) {
            return back()->withErrors(['file' => 'Import failed: ' . $e->getMessage()]);
        }

        $message = "Imported {$result['created']} delivery record(s).";
        if ($result['updated'] > 0) {
            $message .= " Updated {$result['updated']} existing delivery record(s).";
        }
        if (count($result['skipped']) > 0) {
            $message .= ' Skipped ' . count($result['skipped']) . ' row(s).';
        }

        return back()->with([
            'success' => $message,
            'import_summary' => [
                'created' => $result['created'],
                'updated' => $result['updated'],
                'skipped_count' => count($result['skipped']),
                'skipped' => array_slice($result['skipped'], 0, 50),
            ],
        ]);
    }

    /**
     * Download or preview Deliveries import template (CSV).
     */
    public function importTemplate(Request $request, DeliveryImportService $importService)
    {
        if ($request->boolean('preview')) {
            return response()->json($importService->getTemplatePreview());
        }

        return $importService->downloadTemplate();
    }
}

