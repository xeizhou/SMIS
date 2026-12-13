<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // The Payment Processing workflow step was removed; its records move to the next step.
        DB::table('serve_po')
            ->where('po_step', 'Payment Processing')
            ->update(['po_step' => 'Disbursement Voucher']);
    }

    public function down(): void
    {
        // Not reversible: moved records can't be told apart from existing Disbursement Voucher ones.
    }
};
