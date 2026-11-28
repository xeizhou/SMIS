<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('delivery_documents', function (Blueprint $table) {
            $table->id();
            $table->string('delivery_id', 50);
            $table->string('document_type', 30);
            $table->string('document_number', 255);
            $table->date('document_date');
            $table->timestamps();

            $table->foreign('delivery_id', 'fk_delivery_documents_delivery_id')
                ->references('delivery_id')->on('delivery')
                ->cascadeOnDelete();
            $table->index(['delivery_id', 'document_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('delivery_documents');
    }
};
