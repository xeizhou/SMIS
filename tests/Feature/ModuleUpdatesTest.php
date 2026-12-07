<?php

use App\Models\Area;
use App\Models\RRPPEMonitoring;
use App\Models\RrspMonitoring;
use App\Models\Supplier;
use App\Models\User;

it('allows creating and updating RRPPE without property_no and without stock_no', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/rrppe-monitoring', [
        'rrppeNo' => '2026-12-0001',
        'dateReceived' => '2026-12-06',
        'endUserName' => 'Maria Clara',
        'returnBy' => 'Pedro Penduko',
        'items' => [
            [
                'itemName' => 'Office Aircon',
                'itemDescription' => '2.5HP Inverter Split Type',
                'quantity' => 2,
                'propertyNo' => '',
                'cost' => 65000,
                'status' => 'SERVICEABLE',
                'area' => 'Admin Building',
            ],
        ],
    ]);

    $response->assertSessionHasNoErrors();

    $rrppe = RRPPEMonitoring::with('items')->where('rrppe_no', '2026-12-0001')->first();
    expect($rrppe)->not->toBeNull();
    expect($rrppe->items)->toHaveCount(1);
    expect($rrppe->items->first()->stock_no)->toBeNull();
    expect($rrppe->items->first()->property_no)->toBeNull();
    expect($rrppe->items->first()->item_name)->toBe('Office Aircon');

    $updateResponse = $this->actingAs($user)->put('/rrppe-monitoring/' . $rrppe->id, [
        'rrppeNo' => '2026-12-0001',
        'dateReceived' => '2026-12-06',
        'endUserName' => 'Maria Clara',
        'items' => [
            [
                'itemName' => 'Office Aircon Updated',
                'itemDescription' => 'Split Type',
                'quantity' => 1,
                'propertyNo' => null,
                'cost' => 70000,
                'status' => 'SERVICEABLE',
            ],
        ],
    ]);

    $updateResponse->assertSessionHasNoErrors();
    $rrppe->refresh();
    expect($rrppe->items->first()->item_name)->toBe('Office Aircon Updated');
    expect($rrppe->items->first()->property_no)->toBeNull();
});

it('allows creating and updating RRSP without PO number, stock item, or property_no and auto-classifies 50k threshold', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/rrsp-monitoring', [
        'rrspNo' => '2026-12-0002',
        'dateReceived' => '2026-12-06',
        'endUserName' => 'Juan Dela Cruz',
        'items' => [
            [
                'itemName' => 'Monoblock Chair',
                'itemDescription' => 'White plastic chair',
                'quantity' => 10,
                'propertyNo' => '',
                'cost' => 49999.99,
                'kindOfSemiExpendable' => '',
                'status' => 'SERVICEABLE',
                'area' => 'Room 101',
            ],
            [
                'itemName' => 'Heavy Printer',
                'itemDescription' => 'Laser Multifunction',
                'quantity' => 1,
                'propertyNo' => null,
                'cost' => 50000,
                'kindOfSemiExpendable' => 'Low Value', // Should be overridden by >= 50k rule
                'status' => 'SERVICEABLE',
                'area' => 'Room 102',
            ],
        ],
    ]);

    $response->assertSessionHasNoErrors();

    $rrsp = RrspMonitoring::with('items')->where('rrsp_no', '2026-12-0002')->first();
    expect($rrsp)->not->toBeNull();
    expect($rrsp->po_number)->toBeNull();
    expect($rrsp->items)->toHaveCount(2);

    expect($rrsp->items[0]->property_no)->toBeNull();
    expect($rrsp->items[0]->kind_of_semi_expendable)->toBe('Low Value');

    expect($rrsp->items[1]->property_no)->toBeNull();
    expect($rrsp->items[1]->kind_of_semi_expendable)->toBe('High Value');

    // Update threshold check
    $updateResponse = $this->actingAs($user)->put('/rrsp-monitoring/' . $rrsp->id, [
        'rrspNo' => '2026-12-0002',
        'dateReceived' => '2026-12-06',
        'items' => [
            [
                'itemName' => 'Monoblock Chair',
                'itemDescription' => 'White plastic chair',
                'quantity' => 10,
                'propertyNo' => '',
                'cost' => 52000,
                'kindOfSemiExpendable' => 'Low Value',
            ],
        ],
    ]);

    $updateResponse->assertSessionHasNoErrors();
    $rrsp->refresh();
    expect($rrsp->items)->toHaveCount(1);
    expect($rrsp->items[0]->kind_of_semi_expendable)->toBe('High Value');
});

it('allows storing supplier without contact_person', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/supplier', [
        'supplier_name' => 'No Contact Person Trading',
        'contact_number' => '09171234567',
        'email_address' => 'trading@example.com',
        'status' => 'active',
    ]);

    $response->assertSessionHasNoErrors();
    $supplier = Supplier::where('supplier_name', 'No Contact Person Trading')->first();
    expect($supplier)->not->toBeNull();
    expect($supplier->contact_person)->toBeNull();
});

it('serves areas management under /areas route', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/areas', [
        'name' => 'SMU Annex Warehouse',
    ]);

    $response->assertSessionHasNoErrors();
    expect(Area::where('name', 'SMU Annex Warehouse')->exists())->toBeTrue();

    $getResponse = $this->actingAs($user)->get('/areas');
    $getResponse->assertOk();
});
