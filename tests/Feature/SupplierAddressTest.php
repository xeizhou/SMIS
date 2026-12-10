<?php

use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\UploadedFile;

it('stores and updates a supplier address', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post('/supplier', [
        'supplier_name' => 'Addressable Supplier',
        'address' => '10 Market Street',
        'status' => 'active',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $supplier = Supplier::where('supplier_name', 'Addressable Supplier')->firstOrFail();
    expect($supplier->address)->toBe('10 Market Street');

    $this->actingAs($user)->put("/supplier/{$supplier->supplier_id}", [
        'supplier_name' => 'Addressable Supplier',
        'address' => '20 Market Street',
        'status' => 'active',
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect($supplier->fresh()->address)->toBe('20 Market Street');
});

it('imports supplier addresses from the standard directory CSV column', function () {
    $user = User::factory()->create();
    $csv = UploadedFile::fake()->createWithContent(
        'suppliers.csv',
        "SUPPLIER NAME,ADDRESS,EMAIL,CONTACT NO.,CONTACT PERSON,POSITION\n"
            ."Imported Supplier,10 Market Street,contact@example.com,09171234567,Juan Dela Cruz,Sales Representative\n"
    );

    $this->actingAs($user)
        ->post(route('supplier.import'), ['file' => $csv])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $supplier = Supplier::where('supplier_name', 'Imported Supplier')->firstOrFail();
    expect($supplier->address)->toBe('10 Market Street');
});
