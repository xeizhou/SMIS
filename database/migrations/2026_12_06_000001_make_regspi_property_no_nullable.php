<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * ICS No. and Semi-Expendable Property No. are now optional in RegSPI monitoring.
     * The unique (month_year, property_no) index is kept: NULLs never collide with each other.
     */
    public function up(): void
    {
        Schema::table('regspi_monitoring', function (Blueprint $table) {
            $table->string('semi_expendable_property_no', 100)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('regspi_monitoring', function (Blueprint $table) {
            $table->string('semi_expendable_property_no', 100)->nullable(false)->change();
        });
    }
};
