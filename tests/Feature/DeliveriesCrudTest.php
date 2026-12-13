<?php

use App\Models\Delivery;
use App\Models\ServePo;
use App\Models\Supplier;
use App\Models\User;

it('stores and updates a delivery record linked to a purchase order', function () {
    $user = User::factory()->create();

    $supplier = Supplier::create([
        'supplier_name' => 'Test Supplier',
        'contact_number' => '1234',
        'email_address' => 'supplier@example.com',
        'status' => 'active',
    ]);

    ServePo::create([
        'po_number' => 'PO-1001',
        'po_date' => '2026-01-15',
        'po_received_date' => '2026-01-16',
        'due_date' => '2026-01-30',
        'total_amount_po' => 5000.00,
        'supplier_id' => $supplier->supplier_id,
    ]);

    $response = $this->actingAs($user)->post(route('deliveries.store'), [
        'po_number' => 'PO-1001',
        'supplier_id' => $supplier->supplier_id,
        'delivery_date' => '2026-01-20',
        'po_date_received' => '2026-01-16',
        'delivery_term' => 14,
        'due_date' => '2026-01-30',
        'no_of_days_ld' => 0,
        'received_by_1' => 'Alvin',
        'received_by_2' => 'Bacalso',
        'end_user' => 'Office A',
        'place_of_delivery' => 'GHQ',
        'status' => 'PARTIAL',
        'remarks' => 'Partial delivery',
        'total_amount_delivered' => 2500.00,
        'po_total_amount' => 5000.00,
        'folder_link' => 'https://example.com/folder',
    ]);

    $response->assertRedirect();

    $delivery = Delivery::latest('delivery_id')->first();

    expect($delivery)->not->toBeNull();
    expect($delivery->po_number)->toBe('PO-1001');
    expect($delivery->supplier_id)->toBe($supplier->supplier_id);

    $updateResponse = $this->actingAs($user)->put(route('deliveries.update', $delivery), [
        'po_number' => 'PO-1001',
        'supplier_id' => $supplier->supplier_id,
        'delivery_date' => '2026-01-22',
        'po_date_received' => '2026-01-16',
        'delivery_term' => 14,
        'due_date' => '2026-01-30',
        'no_of_days_ld' => 0,
        'received_by_1' => 'Alvin',
        'received_by_2' => 'Bacalso',
        'end_user' => 'Office A',
        'place_of_delivery' => 'GHQ',
        'status' => 'COMPLETED',
        'remarks' => 'Completed delivery',
        'total_amount_delivered' => 5000.00,
        'po_total_amount' => 5000.00,
        'folder_link' => 'https://example.com/folder',
    ]);

    $updateResponse->assertRedirect();

    $delivery->refresh();
    expect($delivery->status)->toBe('COMPLETE');
    expect($delivery->remarks)->toBe('Completed delivery');
});

it('marks a delivery complete when cumulative delivered amounts reach the PO total', function () {
    $user = User::factory()->create();
    $po = ServePo::create([
        'po_number' => 'PO-2002',
        'total_amount_po' => 1000,
    ]);

    $firstResponse = $this->actingAs($user)->post(route('deliveries.store'), [
        'po_number' => $po->po_number,
        'delivery_dates' => ['2026-03-01'],
        'total_amount_delivered' => 600,
    ]);
    $firstResponse->assertRedirect();

    $firstDelivery = Delivery::where('po_number', $po->po_number)->firstOrFail();
    expect($firstDelivery->status)->toBe('PARTIAL');
    expect($po->fresh()->date_completed)->toBeNull();

    $secondResponse = $this->actingAs($user)->post(route('deliveries.store'), [
        'po_number' => $po->po_number,
        'delivery_dates' => ['2026-03-02'],
        'total_amount_delivered' => 400,
    ]);
    $secondResponse->assertRedirect();

    $secondDelivery = Delivery::where('po_number', $po->po_number)
        ->where('delivery_id', '<>', $firstDelivery->delivery_id)
        ->firstOrFail();

    expect($secondDelivery->status)->toBe('COMPLETE')
        ->and($po->fresh()->date_completed?->format('Y-m-d'))->toBe(today()->toDateString());
});

it('stores and updates multiple dated receipts and invoices on a delivery', function () {
    $user = User::factory()->create();
    $po = ServePo::create([
        'po_number' => '2026-2003',
        'total_amount_po' => 1000,
    ]);

    $this->actingAs($user)->post(route('deliveries.store'), [
        'po_number' => $po->po_number,
        'delivery_receipts' => [
            ['number' => 'DR-001', 'date' => '2026-03-01'],
            ['number' => 'DR-002', 'date' => '2026-03-02'],
        ],
        'invoices' => [
            ['number' => 'INV-001', 'date' => '2026-03-03'],
            ['number' => 'INV-002', 'date' => '2026-03-04'],
        ],
    ])->assertRedirect()->assertSessionHasNoErrors();

    $delivery = Delivery::where('po_number', $po->po_number)->firstOrFail();
    expect($delivery->deliveryDocuments()->count())->toBe(4)
        ->and($delivery->deliveryDocuments()
            ->where('document_type', 'delivery_receipt')
            ->orderBy('document_number')
            ->get()
            ->map(fn ($document) => [$document->document_number, $document->document_date->format('Y-m-d')])
            ->all())->toBe([
                ['DR-001', '2026-03-01'],
                ['DR-002', '2026-03-02'],
            ])
        ->and($delivery->deliveryDocuments()
            ->where('document_type', 'invoice')
            ->orderBy('document_number')
            ->get()
            ->map(fn ($document) => [$document->document_number, $document->document_date->format('Y-m-d')])
            ->all())->toBe([
                ['INV-001', '2026-03-03'],
                ['INV-002', '2026-03-04'],
            ]);

    $this->actingAs($user)->put(route('deliveries.update', $delivery), [
        'po_number' => $po->po_number,
        'delivery_receipts' => [
            ['number' => 'DR-003', 'date' => '2026-03-05'],
        ],
        'invoices' => [
            ['number' => 'INV-003', 'date' => '2026-03-06'],
        ],
    ])->assertRedirect()->assertSessionHasNoErrors();

    $delivery->refresh();
    expect($delivery->deliveryDocuments()->count())->toBe(2)
        ->and($delivery->deliveryDocuments()->orderBy('document_type')->get()
            ->map(fn ($document) => [$document->document_type, $document->document_number, $document->document_date->format('Y-m-d')])
            ->all())->toBe([
                ['delivery_receipt', 'DR-003', '2026-03-05'],
                ['invoice', 'INV-003', '2026-03-06'],
            ]);

    $this->actingAs($user)
        ->get(route('purchase-orders.delivery-documents', $po))
        ->assertOk()
        ->assertJsonCount(2, 'documents')
        ->assertJsonFragment([
            'delivery_id' => $delivery->delivery_id,
            'document_type' => 'delivery_receipt',
            'document_number' => 'DR-003',
            'document_date' => '2026-03-05',
        ])
        ->assertJsonFragment([
            'delivery_id' => $delivery->delivery_id,
            'document_type' => 'invoice',
            'document_number' => 'INV-003',
            'document_date' => '2026-03-06',
        ]);
});

it('does not auto-generate a delivery receipt on the purchase order', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('purchase-orders.store'), [
        'po_number' => '2026-3001',
    ])->assertRedirect();

    $po = ServePo::findOrFail('2026-3001');
    expect($po->delivery_receipt)->toBeNull()
        ->and($po->invoice_number)->toBeNull();

    $this->actingAs($user)->put(route('purchase-orders.update', $po), [
        'po_number' => $po->po_number,
        'workflow_step' => 'Disbursement Voucher',
        'invoice_number' => 'INV-001',
        'invoice_date' => '2026-03-06',
        'delivery_receipt' => 'DR-001',
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect($po->fresh()->delivery_receipt)->toBeNull()
        ->and($po->fresh()->invoice_number)->toBeNull();
});

it('syncs inspection entries from delivery monitoring and exposes them to PO delivery documents', function () {
    $user = User::factory()->create();
    $po = ServePo::create([
        'po_number' => '2026-4001',
        'total_amount_po' => 65000,
    ]);

    $this->actingAs($user)->post(route('deliveries.store'), [
        'po_number' => $po->po_number,
        'delivery_dates' => ['2026-04-01'],
        'total_amount_delivered' => 65000,
        'inspection_entries' => [
            [
                'iar_number' => '2026040001',
                'inspected_by' => 'Inspector Santos',
                'inspection_date' => '2026-04-02',
            ],
        ],
    ])->assertRedirect()->assertSessionHasNoErrors();

    $po->load('inspectionEntries');
    expect($po->inspectionEntries)->toHaveCount(1)
        ->and($po->inspectionEntries->first()->iar_number)->toBe('2026040001')
        ->and($po->inspectionEntries->first()->inspected_by)->toBe('Inspector Santos');

    $delivery = Delivery::where('po_number', $po->po_number)->firstOrFail();

    $this->actingAs($user)->put(route('deliveries.update', $delivery), [
        'po_number' => $po->po_number,
        'delivery_dates' => ['2026-04-01'],
        'total_amount_delivered' => 65000,
        'inspection_entries' => [
            [
                'iar_number' => '2026040002',
                'inspected_by' => 'Inspector Reyes',
                'inspection_date' => '2026-04-03',
            ],
        ],
    ])->assertRedirect()->assertSessionHasNoErrors();

    $this->actingAs($user)
        ->get(route('purchase-orders.delivery-documents', $po))
        ->assertOk()
        ->assertJsonCount(1, 'inspection_entries')
        ->assertJsonFragment([
            'iar_number' => '2026040002',
            'inspected_by' => 'Inspector Reyes',
        ])
        ->assertJsonStructure([
            'documents',
            'delivery_attachments',
            'inspection_entries',
        ]);
});
