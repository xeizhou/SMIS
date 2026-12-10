<?php

use App\Models\Import;
use App\Models\ServePo;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Support\Facades\DB;

it('requires an exact confirmation before clearing a module', function () {
    $user = User::factory()->create(['email_verified_at' => now()]);
    $supplier = Supplier::create([
        'supplier_name' => 'Protected Supplier',
        'status' => 'active',
    ]);
    $po = ServePo::create([
        'po_number' => 'PO-KEEP-001',
        'supplier_id' => $supplier->supplier_id,
    ]);

    $this->actingAs($user)
        ->delete(route('imports.clear', 'purchase-orders'), [
            'confirmation' => 'rrsp',
            'current_password' => 'password',
        ])
        ->assertSessionHasErrors('confirmation');

    $this->actingAs($user)
        ->delete(route('imports.clear', 'purchase-orders'), [
            'confirmation' => 'purchase-orders',
            'current_password' => 'wrong-password',
        ])
        ->assertSessionHasErrors('current_password');

    expect(ServePo::whereKey($po->po_number)->exists())->toBeTrue();
});

it('clears purchase orders and all linked procurement records after confirmation', function () {
    $user = User::factory()->create(['email_verified_at' => now()]);
    $supplier = Supplier::create([
        'supplier_name' => 'Cascade Supplier',
        'status' => 'active',
    ]);
    $po = ServePo::create([
        'po_number' => 'PO-CLEAR-001',
        'supplier_id' => $supplier->supplier_id,
    ]);
    $now = now();

    DB::table('delivery')->insert([
        'delivery_id' => 'DEL-CLEAR-001',
        'po_number' => $po->po_number,
        'supplier_id' => $supplier->supplier_id,
        'data_entry_timestamp' => $now,
    ]);
    DB::table('delivery_dates')->insert([
        'delivery_id' => 'DEL-CLEAR-001',
        'delivery_date' => '2026-01-15',
        'created_at' => $now,
        'updated_at' => $now,
    ]);
    DB::table('delivery_documents')->insert([
        'delivery_id' => 'DEL-CLEAR-001',
        'document_type' => 'invoice',
        'document_number' => 'INV-001',
        'document_date' => '2026-01-15',
        'created_at' => $now,
        'updated_at' => $now,
    ]);
    DB::table('pir_monitoring')->insert([
        'supplier_id' => $supplier->supplier_id,
        'po_number' => $po->po_number,
        'unit_office' => 'SSU',
        'created_at' => $now,
        'updated_at' => $now,
    ]);
    DB::table('po_letter_monitoring')->insert([
        'supplier_id' => $supplier->supplier_id,
        'po_number' => $po->po_number,
        'po_date' => '2026-01-15',
        'office_end_user' => 'SSU',
        'type_of_letter' => 'EXTENSION',
        'status_of_the_letter' => 'PENDING',
        'created_at' => $now,
        'updated_at' => $now,
    ]);
    DB::table('rrsp_monitoring')->insert([
        'rrsp_no' => 'RRSP-CLEAR-001',
        'po_number' => $po->po_number,
        'date_received' => '2026-01-15',
        'created_at' => $now,
        'updated_at' => $now,
    ]);
    DB::table('po_inspection_entries')->insert([
        'po_number' => $po->po_number,
        'iar_number' => 'IAR-CLEAR-001',
        'created_at' => $now,
        'updated_at' => $now,
    ]);
    DB::table('tasks')->insert([
        'title' => 'PO follow-up',
        'po_number' => $po->po_number,
        'assigned_to' => $user->id,
        'created_at' => $now,
        'updated_at' => $now,
    ]);

    $this->actingAs($user)
        ->delete(route('imports.clear', 'purchase-orders'), [
            'confirmation' => 'purchase-orders',
            'current_password' => 'password',
        ])
        ->assertRedirect()
        ->assertSessionHas('success')
        ->assertSessionHasNoErrors();

    expect(ServePo::whereKey($po->po_number)->exists())->toBeFalse();
    expect(DB::table('delivery')->where('delivery_id', 'DEL-CLEAR-001')->exists())->toBeFalse();
    expect(DB::table('delivery_dates')->where('delivery_id', 'DEL-CLEAR-001')->exists())->toBeFalse();
    expect(DB::table('delivery_documents')->where('delivery_id', 'DEL-CLEAR-001')->exists())->toBeFalse();
    expect(DB::table('pir_monitoring')->where('po_number', $po->po_number)->exists())->toBeFalse();
    expect(DB::table('po_letter_monitoring')->where('po_number', $po->po_number)->exists())->toBeFalse();
    expect(DB::table('rrsp_monitoring')->where('rrsp_no', 'RRSP-CLEAR-001')->exists())->toBeFalse();
    expect(DB::table('po_inspection_entries')->where('po_number', $po->po_number)->exists())->toBeFalse();
    expect(DB::table('tasks')->where('po_number', $po->po_number)->exists())->toBeFalse();
});

it('does not clear a module while its import is still running', function () {
    $user = User::factory()->create(['email_verified_at' => now()]);
    $supplier = Supplier::create([
        'supplier_name' => 'Running Import Supplier',
        'status' => 'active',
    ]);
    $po = ServePo::create([
        'po_number' => 'PO-RUNNING-001',
        'supplier_id' => $supplier->supplier_id,
    ]);
    Import::create([
        'user_id' => $user->id,
        'file_path' => 'imports/purchase-orders/active.csv',
        'status' => 'processing',
    ]);

    $this->actingAs($user)
        ->delete(route('imports.clear', 'purchase-orders'), [
            'confirmation' => 'purchase-orders',
            'current_password' => 'password',
        ])
        ->assertSessionHasErrors('module');

    expect(ServePo::whereKey($po->po_number)->exists())->toBeTrue();
});
