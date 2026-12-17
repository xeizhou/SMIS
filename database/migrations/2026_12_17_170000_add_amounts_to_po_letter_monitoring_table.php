<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('po_letter_monitoring', function (Blueprint $table) {
            $table->decimal('waiver_balance', 15, 2)->nullable();
            $table->decimal('waived_amount', 15, 2)->nullable();
            $table->decimal('cancelled_amount', 15, 2)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('po_letter_monitoring', function (Blueprint $table) {
            $table->dropColumn(['waiver_balance', 'waived_amount', 'cancelled_amount']);
        });
    }
};
