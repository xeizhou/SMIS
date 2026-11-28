<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wmr_monitoring', function (Blueprint $table) {
            $table->boolean('is_vehicle')->nullable()->after('model');
        });
    }

    public function down(): void
    {
        Schema::table('wmr_monitoring', function (Blueprint $table) {
            $table->dropColumn('is_vehicle');
        });
    }
};
