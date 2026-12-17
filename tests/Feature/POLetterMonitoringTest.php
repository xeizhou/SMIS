<?php

use App\Models\ServePo;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

it('renders the po letter monitoring page with paginated data and filters', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-001',
        'po_date' => '2026-11-10',
    ]);

    $response = $this->actingAs($user)->get(route('po-letter-monitoring.index'));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('po-letter-monitoring/index')
            ->where('filters.search', null)
            ->where('filters.status', null)
            ->where('filters.type', null)
            ->where('poNumbers.0.po_number', 'PO-2026-001')
            ->where('poNumbers.0.po_date', '2026-11-10')
            ->where('poLetters.data', [])
        );
});

it('shows linked PO letter types in purchase order and delivery monitoring', function () {
    $user = User::factory()->create();
    $supplier = Supplier::create([
        'supplier_name' => 'Letter Test Supplier',
        'contact_number' => '1234',
        'email_address' => 'letter@example.com',
        'status' => 'active',
    ]);

    ServePo::create([
        'po_number' => 'PO-LETTER-001',
        'po_date' => '2026-11-10',
        'supplier_id' => $supplier->supplier_id,
    ]);

    DB::table('po_letter_monitoring')->insert([
        'supplier_id' => $supplier->supplier_id,
        'po_number' => 'PO-LETTER-001',
        'po_date' => '2026-11-10',
        'office_end_user' => 'Office A',
        'type_of_letter' => 'EXTENSION',
        'status_of_the_letter' => 'PENDING',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    DB::table('delivery')->insert([
        'delivery_id' => 'DELIVERY-LETTER-001',
        'po_number' => 'PO-LETTER-001',
        'supplier_id' => $supplier->supplier_id,
        'status' => 'PENDING',
        'data_entry_timestamp' => now(),
    ]);

    $this->actingAs($user)->get(route('purchase-orders.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('purchaseOrders.data.0.letter_monitorings.0.type_of_letter', 'EXTENSION')
        );

    $this->actingAs($user)->get(route('deliveries.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('deliveries.data.0.serve_po.letter_monitorings.0.type_of_letter', 'EXTENSION')
        );
});

it('creates a letter from only its PO number and letter type and enforces workflow order', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-002',
        'po_date' => '2026-11-10',
        'total_amount_po' => 150000,
    ]);
    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-PO-2026-002',
        'po_number' => 'PO-2026-002',
        'status' => 'PARTIAL',
        'total_amount_delivered' => 100000,
        'data_entry_timestamp' => now(),
    ]);

    $this->actingAs($user)
        ->post(route('po-letter-monitoring.store'), [
            'po_number' => 'PO-2026-002',
            'type_of_letter' => 'WAIVER',
            'waived_amount' => 50000,
        ])
        ->assertRedirect();

    $letterId = DB::table('po_letter_monitoring')
        ->where('po_number', 'PO-2026-002')
        ->value('id');

    $this->assertDatabaseHas('po_letter_monitoring', [
        'id' => $letterId,
        'po_number' => 'PO-2026-002',
        'supplier_id' => null,
        'office_end_user' => null,
        'status_of_the_letter' => 'PENDING',
        'waiver_balance' => 50000,
        'waived_amount' => 50000,
        'cancellation_balance' => null,
        'cancelled_amount' => null,
    ]);
    expect(substr((string) DB::table('po_letter_monitoring')->where('id', $letterId)->value('po_date'), 0, 10))
        ->toBe('2026-11-10');

    $workflowUrl = route('po-letter-monitoring.workflow.update', $letterId);

    $this->put($workflowUrl, [
        'step' => 'date_forwarded_to_ovpad',
        'value' => '2026-11-12',
    ])->assertSessionHasErrors('step');

    $this->put($workflowUrl, [
        'step' => 'date_received_by_smu',
        'value' => '2026-11-11',
    ])->assertRedirect();

    $this->put($workflowUrl, [
        'step' => 'date_forwarded_to_ovpad',
        'value' => '2026-11-12',
    ])->assertRedirect();

    $this->put($workflowUrl, [
        'step' => 'final_section',
        'value' => [
            'date_forwarded_to_end_user' => '2026-11-13',
            'status_of_the_letter' => 'APPROVED',
            'remarks' => 'Forwarded for action.',
        ],
    ])->assertRedirect();

    $letter = DB::table('po_letter_monitoring')->where('id', $letterId)->first();
    expect(substr((string) $letter->date_received_by_smu, 0, 10))->toBe('2026-11-11')
        ->and(substr((string) $letter->date_forwarded_to_ovpad, 0, 10))->toBe('2026-11-12')
        ->and($letter->status_of_the_letter)->toBe('APPROVED')
        ->and(substr((string) $letter->date_forwarded_to_end_user, 0, 10))->toBe('2026-11-13')
        ->and($letter->remarks)->toBe('Forwarded for action.');

    expect(DB::table('delivery')->where('po_number', 'PO-2026-002')->value('status'))
        ->toBe('COMPLETE');
});

it('rejects a waived amount larger than the remaining PO balance', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-003',
        'po_date' => '2026-11-10',
        'total_amount_po' => 150000,
    ]);
    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-PO-2026-003',
        'po_number' => 'PO-2026-003',
        'status' => 'PARTIAL',
        'total_amount_delivered' => 100000,
        'data_entry_timestamp' => now(),
    ]);

    $this->actingAs($user)
        ->from(route('po-letter-monitoring.index'))
        ->post(route('po-letter-monitoring.store'), [
            'po_number' => 'PO-2026-003',
            'type_of_letter' => 'WAIVER',
            'waived_amount' => 50001,
        ])
        ->assertSessionHasErrors(['waived_amount']);

    $this->assertDatabaseMissing('po_letter_monitoring', [
        'po_number' => 'PO-2026-003',
    ]);
});

it('allows waiver and cancellation amounts equal to a fractional-cent balance', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-008',
        'po_date' => '2026-11-10',
        'total_amount_po' => 500000,
    ]);
    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-PO-2026-008',
        'po_number' => 'PO-2026-008',
        'status' => 'PARTIAL',
        'total_amount_delivered' => 192416.31,
        'data_entry_timestamp' => now(),
    ]);

    foreach (['WAIVER', 'CANCELLATION'] as $type) {
        $this->actingAs($user)->post(route('po-letter-monitoring.store'), [
            'po_number' => 'PO-2026-008',
            'type_of_letter' => $type,
            'waived_amount' => $type === 'WAIVER' ? 307583.69 : null,
            'cancelled_amount' => $type === 'CANCELLATION' ? 307583.69 : null,
        ])->assertRedirect();
    }

    $this->assertDatabaseHas('po_letter_monitoring', [
        'po_number' => 'PO-2026-008',
        'waiver_balance' => 307583.69,
        'waived_amount' => 307583.69,
    ]);
    $this->assertDatabaseHas('po_letter_monitoring', [
        'po_number' => 'PO-2026-008',
        'cancellation_balance' => 307583.69,
        'cancelled_amount' => 307583.69,
    ]);
});

it('limits cancelled amount to the remaining balance and cancels deliveries when approved', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-004',
        'po_date' => '2026-11-10',
        'total_amount_po' => 150000,
    ]);
    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-PO-2026-004',
        'po_number' => 'PO-2026-004',
        'status' => 'PARTIAL',
        'total_amount_delivered' => 100000,
        'data_entry_timestamp' => now(),
    ]);

    $storeUrl = route('po-letter-monitoring.store');
    $this->actingAs($user)
        ->from(route('po-letter-monitoring.index'))
        ->post($storeUrl, [
            'po_number' => 'PO-2026-004',
            'type_of_letter' => 'CANCELLATION',
            'cancelled_amount' => 50001,
        ])
        ->assertSessionHasErrors(['cancelled_amount']);

    $this->actingAs($user)
        ->post($storeUrl, [
            'po_number' => 'PO-2026-004',
            'type_of_letter' => 'CANCELLATION',
            'cancelled_amount' => 50000,
        ])
        ->assertRedirect();

    $letterId = DB::table('po_letter_monitoring')
        ->where('po_number', 'PO-2026-004')
        ->value('id');
    $workflowUrl = route('po-letter-monitoring.workflow.update', $letterId);

    $this->put($workflowUrl, [
        'step' => 'date_received_by_smu',
        'value' => '2026-11-11',
    ])->assertRedirect();
    $this->put($workflowUrl, [
        'step' => 'date_forwarded_to_ovpad',
        'value' => '2026-11-12',
    ])->assertRedirect();
    $this->put($workflowUrl, [
        'step' => 'final_section',
        'value' => [
            'date_forwarded_to_end_user' => '2026-11-13',
            'status_of_the_letter' => 'APPROVED',
        ],
    ])->assertRedirect();

    expect(DB::table('delivery')->where('po_number', 'PO-2026-004')->value('status'))
        ->toBe('CANCELLED');
    $this->assertDatabaseHas('po_letter_monitoring', [
        'id' => $letterId,
        'cancellation_balance' => 50000,
        'cancelled_amount' => 50000,
    ]);
});

it('recalculates deliveries when an approved waiver letter is archived', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-005',
        'po_date' => '2026-11-10',
        'total_amount_po' => 150000,
    ]);
    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-PO-2026-005',
        'po_number' => 'PO-2026-005',
        'status' => 'PARTIAL',
        'delivery_date' => '2026-11-15',
        'total_amount_delivered' => 100000,
        'data_entry_timestamp' => now(),
    ]);

    $this->actingAs($user)->post(route('po-letter-monitoring.store'), [
        'po_number' => 'PO-2026-005',
        'type_of_letter' => 'WAIVER',
        'waived_amount' => 50000,
    ])->assertRedirect();

    $letterId = DB::table('po_letter_monitoring')
        ->where('po_number', 'PO-2026-005')
        ->value('id');
    $workflowUrl = route('po-letter-monitoring.workflow.update', $letterId);

    $this->put($workflowUrl, [
        'step' => 'date_received_by_smu',
        'value' => '2026-11-11',
    ])->assertRedirect();
    $this->put($workflowUrl, [
        'step' => 'date_forwarded_to_ovpad',
        'value' => '2026-11-12',
    ])->assertRedirect();
    $this->put($workflowUrl, [
        'step' => 'final_section',
        'value' => [
            'date_forwarded_to_end_user' => '2026-11-13',
            'status_of_the_letter' => 'APPROVED',
        ],
    ])->assertRedirect();

    $this->assertDatabaseHas('delivery', [
        'delivery_id' => 'DEL-PO-2026-005',
        'status' => 'COMPLETE',
    ]);

    $this->actingAs($user)
        ->delete(route('po-letter-monitoring.destroy', $letterId))
        ->assertRedirect();

    $this->assertDatabaseHas('delivery', [
        'delivery_id' => 'DEL-PO-2026-005',
        'status' => 'PARTIAL',
    ]);
});

it('allows editing a waived amount without exceeding its stored balance', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-006',
        'po_date' => '2026-11-10',
        'total_amount_po' => 150000,
    ]);
    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-PO-2026-006',
        'po_number' => 'PO-2026-006',
        'status' => 'PARTIAL',
        'total_amount_delivered' => 100000,
        'data_entry_timestamp' => now(),
    ]);

    $this->actingAs($user)->post(route('po-letter-monitoring.store'), [
        'po_number' => 'PO-2026-006',
        'type_of_letter' => 'WAIVER',
        'waived_amount' => 20000,
    ])->assertRedirect();

    $letterId = DB::table('po_letter_monitoring')
        ->where('po_number', 'PO-2026-006')
        ->value('id');
    $payload = [
        'reference_no' => null,
        'supplier_id' => null,
        'po_number' => 'PO-2026-006',
        'po_date' => '2026-11-10',
        'date_received_by_supplier' => null,
        'delivery_term' => 0,
        'due_date' => null,
        'office_end_user' => 'Office A',
        'type_of_letter' => 'WAIVER',
        'waived_amount' => 45000,
        'cancelled_amount' => null,
        'date_received_by_smu' => null,
        'date_forwarded_to_ovpad' => null,
        'status_of_the_letter' => 'PENDING',
        'date_forwarded_to_end_user' => null,
        'remarks' => null,
    ];

    $this->actingAs($user)
        ->put("/po-letter-monitoring/{$letterId}", $payload)
        ->assertRedirect();

    $this->assertDatabaseHas('po_letter_monitoring', [
        'id' => $letterId,
        'waiver_balance' => 50000,
        'waived_amount' => 45000,
    ]);

    $payload['waived_amount'] = 50001;
    $this->actingAs($user)
        ->from(route('po-letter-monitoring.index'))
        ->put("/po-letter-monitoring/{$letterId}", $payload)
        ->assertSessionHasErrors(['waived_amount']);
});

it('allows editing a cancelled amount without exceeding its stored balance', function () {
    $user = User::factory()->create();
    ServePo::create([
        'po_number' => 'PO-2026-007',
        'po_date' => '2026-11-10',
        'total_amount_po' => 150000,
    ]);
    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-PO-2026-007',
        'po_number' => 'PO-2026-007',
        'status' => 'PARTIAL',
        'total_amount_delivered' => 100000,
        'data_entry_timestamp' => now(),
    ]);

    $this->actingAs($user)->post(route('po-letter-monitoring.store'), [
        'po_number' => 'PO-2026-007',
        'type_of_letter' => 'CANCELLATION',
        'cancelled_amount' => 20000,
    ])->assertRedirect();

    $letterId = DB::table('po_letter_monitoring')
        ->where('po_number', 'PO-2026-007')
        ->value('id');
    $payload = [
        'reference_no' => null,
        'supplier_id' => null,
        'po_number' => 'PO-2026-007',
        'po_date' => '2026-11-10',
        'date_received_by_supplier' => null,
        'delivery_term' => 0,
        'due_date' => null,
        'office_end_user' => 'Office A',
        'type_of_letter' => 'CANCELLATION',
        'waived_amount' => null,
        'cancelled_amount' => 40000,
        'date_received_by_smu' => null,
        'date_forwarded_to_ovpad' => null,
        'status_of_the_letter' => 'PENDING',
        'date_forwarded_to_end_user' => null,
        'remarks' => null,
    ];

    $this->actingAs($user)
        ->put("/po-letter-monitoring/{$letterId}", $payload)
        ->assertRedirect();

    $this->assertDatabaseHas('po_letter_monitoring', [
        'id' => $letterId,
        'cancellation_balance' => 50000,
        'cancelled_amount' => 40000,
    ]);

    $payload['cancelled_amount'] = 50001;
    $this->actingAs($user)
        ->from(route('po-letter-monitoring.index'))
        ->put("/po-letter-monitoring/{$letterId}", $payload)
        ->assertSessionHasErrors(['cancelled_amount']);
});
