<?php

namespace App\Http\Controllers;

use App\Models\RrspMonitoring;
use Illuminate\Http\Request;
use Inertia\Inertia;
use App\Helpers\ValidationHelper;

class RRSPController extends Controller
{
    public function index(Request $request)
    {
        $perPage = $request->integer('per_page', 10);
        $query = \App\Models\RrspMonitoring::with('items', 'attachments');
        $sortField = $request->string('sort_field')->toString();
        $sortDirection = $request->string('sort_direction')->toString() === 'desc' ? 'desc' : 'asc';
        $sorts = ['rrsp_no', 'date_received', 'end_user_name', 'return_by', 'created_at'];

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('rrsp_no', 'like', "%{$search}%")
                    ->orWhere('end_user_name', 'like', "%{$search}%")
                    ->orWhereHas('items', function ($q2) use ($search) {
                        $q2->where('item_description', 'like', "%{$search}%")
                           ->orWhere('property_no', 'like', "%{$search}%");
                    });
            });
        }

        if ($request->filled('status')) {
            $query->whereHas('items', function ($q) use ($request) {
                $q->where('status', $request->status);
            });
        }

        $rrspMonitorings = $query
            ->when(in_array($sortField, $sorts, true), fn ($q) => $q->orderBy($sortField, $sortDirection), fn ($q) => $q->latest())
            ->paginateWithHighlight($perPage)
            ->withQueryString()
            ->through(function ($rrsp) {
                return [
                    'id' => $rrsp->id,
                    'rrspNo' => $rrsp->rrsp_no,
                    'dateReceived' => optional($rrsp->date_received)->toDateString(),
                    'endUserName' => $rrsp->end_user_name,
                    'returnBy' => $rrsp->return_by,
                    'createdAt' => optional($rrsp->created_at)->toDateTimeString(),
                    'updatedAt' => optional($rrsp->updated_at)->toDateTimeString(),
                    'items' => $rrsp->items->map(function ($i) {
                        return [
                            'id' => $i->id,
                            'itemName' => $i->item_name,
                            'itemDescription' => $i->item_description,
                            'quantity' => $i->quantity,
                            'propertyNo' => $i->property_no,
                            'status' => $i->status,
                            'kindOfSemiExpendable' => $i->kind_of_semi_expendable,
                            'area' => $i->area,
                            'cost' => $i->cost,
                            'remarks' => $i->remarks,
                        ];
                    }),
                    'attachments' => $rrsp->attachments->map(function ($a) {
                        return [
                            'id' => $a->id,
                            'originalName' => $a->original_name,
                            'url' => $a->url,
                            'mimeType' => $a->mime_type,
                            'fileSize' => $a->file_size,
                        ];
                    }),
                ];
            });

        return Inertia::render('rrsp-monitoring/index', [
            'rrspMonitorings' => $rrspMonitorings,
            'filters' => [
                'search' => $request->search,
                'status' => $request->status,
                'sort_field' => $sortField ?: null,
                'sort_direction' => $sortDirection,
            ],
            'statuses' => fn () => \App\Models\RrspItem::whereNotNull('status')
                ->distinct()
                ->pluck('status')
                ->sort()
                ->values(),
            'areas' => fn () => \App\Models\Area::orderBy('name')->pluck('name'),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'rrspNo' => ['required', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('rrspNo'), 'unique:rrsp_monitoring,rrsp_no'],
            'dateReceived' => 'required|date',
            'endUserName' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
            'returnBy' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
            'items' => 'required|array|min:1',
            'items.*.itemName' => 'required|string|max:255',
            'items.*.itemDescription' => 'nullable|string',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.propertyNo' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('propertyNo')],
            'items.*.kindOfSemiExpendable' => 'nullable|string|max:255',
            'items.*.status' => 'nullable|string|max:100',
            'items.*.area' => 'nullable|string|max:255',
            'items.*.cost' => 'nullable|numeric',
            'items.*.remarks' => 'nullable|string',
        ], [
            'rrspNo.regex' => ValidationHelper::message('numbersAndHyphens'),
            'endUserName.regex' => ValidationHelper::message('names'),
            'returnBy.regex' => ValidationHelper::message('names'),
            'items.*.propertyNo.regex' => ValidationHelper::message('numbersAndHyphens'),
            'items.*.itemName.required' => 'Item name is required.',
            'items.*.quantity.required' => 'Quantity is required.',
        ], [
            'items.*.itemName' => 'item name',
        ]);

        $rrsp = RrspMonitoring::create([
            'rrsp_no' => $validated['rrspNo'],
            'date_received' => $validated['dateReceived'],
            'end_user_name' => $validated['endUserName'] ?? null,
            'return_by' => $validated['returnBy'] ?? null,
        ]);

        foreach ($validated['items'] as $item) {
            $cost = isset($item['cost']) && $item['cost'] !== '' ? (float) $item['cost'] : null;
            $kindOfSemiExpendable = $cost !== null
                ? ($cost < 50000 ? 'Low Value' : 'High Value')
                : (! empty($item['kindOfSemiExpendable']) ? $item['kindOfSemiExpendable'] : null);

            $rrsp->items()->create([
                'item_name' => $item['itemName'],
                'item_description' => $item['itemDescription'] ?? '',
                'quantity' => $item['quantity'],
                'property_no' => ! empty($item['propertyNo']) ? $item['propertyNo'] : null,
                'kind_of_semi_expendable' => $kindOfSemiExpendable,
                'status' => $item['status'] ?? null,
                'area' => $item['area'] ?? null,
                'cost' => $cost,
                'remarks' => $item['remarks'] ?? null,
            ]);
        }

        return back()->with('success', 'RRSP record added successfully.');
    }

    public function update(Request $request, RrspMonitoring $rrsp)
    {
        $validated = $request->validate([
            'rrspNo' => ['required', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('rrspNo'), 'unique:rrsp_monitoring,rrsp_no,'.$rrsp->id],
            'dateReceived' => 'required|date',
            'endUserName' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
            'returnBy' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('nameOrOffice')],
            'items' => 'required|array|min:1',
            'items.*.itemName' => 'required|string|max:255',
            'items.*.itemDescription' => 'nullable|string',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.propertyNo' => ['nullable', 'string', 'max:255', 'regex:' . ValidationHelper::pattern('propertyNo')],
            'items.*.kindOfSemiExpendable' => 'nullable|string|max:255',
            'items.*.status' => 'nullable|string|max:100',
            'items.*.area' => 'nullable|string|max:255',
            'items.*.cost' => 'nullable|numeric',
            'items.*.remarks' => 'nullable|string',
        ], [
            'rrspNo.regex' => ValidationHelper::message('numbersAndHyphens'),
            'endUserName.regex' => ValidationHelper::message('names'),
            'returnBy.regex' => ValidationHelper::message('names'),
            'items.*.propertyNo.regex' => ValidationHelper::message('numbersAndHyphens'),
            'items.*.itemName.required' => 'Item name is required.',
            'items.*.quantity.required' => 'Quantity is required.',
        ], [
            'items.*.itemName' => 'item name',
        ]);

        $rrsp->update([
            'rrsp_no' => $validated['rrspNo'],
            'date_received' => $validated['dateReceived'],
            'end_user_name' => $validated['endUserName'] ?? null,
            'return_by' => $validated['returnBy'] ?? null,
        ]);

        $rrsp->items()->delete();
        foreach ($validated['items'] as $item) {
            $cost = isset($item['cost']) && $item['cost'] !== '' ? (float) $item['cost'] : null;
            $kindOfSemiExpendable = $cost !== null
                ? ($cost < 50000 ? 'Low Value' : 'High Value')
                : (! empty($item['kindOfSemiExpendable']) ? $item['kindOfSemiExpendable'] : null);

            $rrsp->items()->create([
                'item_name' => $item['itemName'],
                'item_description' => $item['itemDescription'] ?? '',
                'quantity' => $item['quantity'],
                'property_no' => ! empty($item['propertyNo']) ? $item['propertyNo'] : null,
                'kind_of_semi_expendable' => $kindOfSemiExpendable,
                'status' => $item['status'] ?? null,
                'area' => $item['area'] ?? null,
                'cost' => $cost,
                'remarks' => $item['remarks'] ?? null,
            ]);
        }

        // Force an update to the parent's timestamp so the LogsActivity trait
        // always registers an 'updated' event, even if only the items changed.
        $rrsp->touch();

        return back()->with('success', 'RRSP record updated successfully.');
    }

    public function destroy(Request $request, $rrsp)
    {
        $record = RrspMonitoring::where('id', $rrsp)->orWhere('rrsp_no', $rrsp)->firstOrFail();

        $record->archiveMetadata()->create([
            'identity_document' => $record->rrsp_no,
            'archived_from' => 'Assets > RRSP Monitoring',
            'archived_by' => $request->user()?->id,
        ]);

        $record->delete();

        return back()->with('success', 'RRSP record archived successfully.');
    }

    public function areas(Request $request)
    {
        $perPage = $request->integer('per_page', 10);
        $query = \App\Models\RrspItem::with('rrsp');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('item_description', 'like', "%{$search}%")
                  ->orWhere('item_name', 'like', "%{$search}%")
                  ->orWhere('property_no', 'like', "%{$search}%")
                  ->orWhereHas('rrsp', function ($q2) use ($search) {
                      $q2->where('rrsp_no', 'like', "%{$search}%")
                         ->orWhere('end_user_name', 'like', "%{$search}%");
                  });
            });
        }

        if ($request->filled('area')) {
            $query->where('area', $request->area);
        }

        $items = $query->latest()
            ->paginate($perPage)
            ->withQueryString()
            ->through(function ($i) {
                return [
                    'id' => $i->id,
                    'rrsp_monitoring_id' => $i->rrsp_monitoring_id,
                    'rrsp_no' => optional($i->rrsp)->rrsp_no,
                    'date_received' => optional($i->rrsp)->date_received?->toDateString(),
                    'end_user_name' => optional($i->rrsp)->end_user_name,
                    'item_name' => $i->item_name,
                    'item_description' => $i->item_description,
                    'quantity' => $i->quantity,
                    'property_no' => $i->property_no,
                    'area' => $i->area,
                    'cost' => $i->cost,
                    'status' => $i->status,
                ];
            });

        $areas = \App\Models\RrspItem::whereNotNull('area')
            ->distinct()
            ->pluck('area')
            ->sort()
            ->values();

        return Inertia::render('rrsp-monitoring/areas', [
            'items' => $items,
            'filters' => [
                'search' => $request->search,
                'area' => $request->area,
            ],
            'areas' => $areas,
        ]);
    }

    public function storeAttachment(Request $request, $rrsp)
    {
        $record = RrspMonitoring::where('id', $rrsp)->orWhere('rrsp_no', $rrsp)->firstOrFail();

        $request->validate([
            'files' => 'required|array',
            'files.*' => 'file|max:10240',
        ]);

        foreach ($request->file('files') as $file) {
            $path = $file->store('rrsp-attachments', 'public');
            $record->attachments()->create([
                'original_name' => $file->getClientOriginalName(),
                'file_path' => $path,
                'mime_type' => $file->getMimeType(),
                'file_size' => $file->getSize(),
            ]);
        }

        return back()->with('success', 'Attachment(s) uploaded successfully.');
    }
}