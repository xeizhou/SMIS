<?php

namespace App\Models;

use App\Traits\SerializesDatesWithoutTimezoneShift;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DeliveryDocument extends Model
{
    use SerializesDatesWithoutTimezoneShift;

    protected $table = 'delivery_documents';

    protected $fillable = [
        'document_type',
        'document_number',
        'document_date',
    ];

    protected $casts = [
        'document_date' => 'date',
    ];

    public function delivery(): BelongsTo
    {
        return $this->belongsTo(Delivery::class, 'delivery_id', 'delivery_id');
    }
}
