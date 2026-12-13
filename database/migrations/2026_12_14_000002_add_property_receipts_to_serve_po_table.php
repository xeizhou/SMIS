<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('serve_po', function (Blueprint $table) {
            $table->json('property_receipts')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('serve_po', function (Blueprint $table) {
            $table->dropColumn('property_receipts');
        });
    }
};
