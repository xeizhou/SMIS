<?php

namespace App\Models;

use App\Traits\LogsActivity;
use App\Traits\SerializesDatesWithoutTimezoneShift;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class ServePo extends Model
{
    use HasFactory, LogsActivity, SerializesDatesWithoutTimezoneShift, SoftDeletes;

    protected $table = 'serve_po';

    const LOG_NAME = 'Purchase Orders';

    protected $primaryKey = 'po_number';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $appends = [
        'has_delivery_record',
        'has_cancelled_delivery',
        'has_po_letter_record',
        'release_notices',
    ];

    protected $fillable = [
        'po_number',
        'item_description',
        'operational_impact',
        'status',
        'po_date',
        'po_received_date',
        'inclusive_date',
        'delivery_term',
        'pr_number',
        'pr_date',
        'philgeps_reference_no',
        'procurement_type',
        'mode_of_procurement',
        'total_amount_abc',
        'total_amount_po',
        'total_amount_diff',
        'fund_cluster_id',
        'ors_burs_no',
        'ors_burs_date',
        'responsibility_center',
        'uacs_object_code',
        'supplier_id',
        'end_user',
        'date_forwarded_to_smu',
        'coa_processed_date',
        'date_forwarded_frontdesk',

        // Workflow fields
        'po_step',
        'date_forwarded_to_end_user',
        'end_user_forwarded_by',
        'po_received_date',
        'po_vpad_forwarded_by',
        'date_forwarded_supplier',
        'forwarded_by_supplier',
        'claimed_by_supplier',
        'supplier_signature_date',
        'date_forwarded_coa',
        'forwarded_by_coa',
        'date_returned_from_coa',
        'coa_date',
        'claim_date',
        'claimed_by_coa',
        'date_received_by_supplier',
        'receipt_receiving_date',
        'receipt_claimed_by',
        'items_receiving_date',
        'items_claimed_by',
        'payment_status',
        'ld_amount',
        'retention_amount',
        'dv_template',
        'workflow_remarks',
        'invoice_number',
        'invoice_date',
        'delivery_receipt',
        'par_ics_number',
        'ris_number',
        'property_receipts',
        'date_completed',
        'date_forwarded_to_finance',
        'finance_forwarded_by',
        'po_vpad_notified_date',
        'po_vpad_notified_via',
        'coa_stamp_notified_date',
        'coa_stamp_notified_via',
        'receipt_claimed_notified_date',
        'receipt_claimed_notified_via',
        'locked_steps',
    ];

    protected $casts = [
        'locked_steps' => 'array',
        'property_receipts' => 'array',
        'po_date' => 'date',
        'po_received_date' => 'date',
        'pr_date' => 'date',
        'ors_burs_date' => 'date',
        'date_forwarded_to_smu' => 'date',
        'coa_processed_date' => 'date',
        'date_forwarded_frontdesk' => 'date',
        'date_forwarded_to_end_user' => 'date',
        'date_forwarded_supplier' => 'date',
        'supplier_signature_date' => 'date',
        'date_forwarded_coa' => 'date',
        'date_returned_from_coa' => 'date',
        'coa_date' => 'date',
        'claim_date' => 'date',
        'date_received_by_supplier' => 'date',
        'receipt_receiving_date' => 'date',
        'items_receiving_date' => 'date',
        'invoice_date' => 'date',
        'date_completed' => 'date',
        'date_forwarded_to_finance' => 'date',
        'po_vpad_notified_date' => 'date',
        'coa_stamp_notified_date' => 'date',
        'receipt_claimed_notified_date' => 'date',
        'delivery_term' => 'integer',
        'total_amount_abc' => 'decimal:2',
        'total_amount_po' => 'decimal:2',
        'total_amount_diff' => 'decimal:2',
        'ld_amount' => 'decimal:2',
    ];

    public function fundCluster(): BelongsTo
    {
        return $this->belongsTo(FundCluster::class, 'fund_cluster_id', 'fund_cluster_id');
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function deliveries(): HasMany
    {
        return $this->hasMany(Delivery::class, 'po_number', 'po_number');
    }

    public function letterMonitorings(): HasMany
    {
        return $this->hasMany(PoLetterMonitoring::class, 'po_number', 'po_number');
    }

    public function syncDeliveryStatusFromApprovedLetters(): bool
    {
        $approvedLetters = $this->letterMonitorings()
            ->where('status_of_the_letter', 'APPROVED');

        if ((clone $approvedLetters)->where('type_of_letter', 'CANCELLATION')->exists()) {
            $this->deliveries()->get()->each(fn (Delivery $delivery) => $delivery->update(['status' => 'CANCELLED']));

            return true;
        }

        if ((clone $approvedLetters)->where('type_of_letter', 'WAIVER')->exists()) {
            $this->deliveries()->get()->each(function (Delivery $delivery) {
                if (strtoupper((string) $delivery->status) !== 'CANCELLED') {
                    $delivery->update(['status' => 'COMPLETE']);
                }
            });

            return true;
        }

        return false;
    }

    public function recalculateDeliveryStatusesFromActuals(): void
    {
        $deliveries = $this->deliveries()->get();
        if ($deliveries->isEmpty()) {
            return;
        }

        $poAmount = (float) ($this->total_amount_po ?? 0);
        $deliveredAmount = (float) $deliveries->sum(fn (Delivery $delivery) => (float) $delivery->total_amount_delivered);
        $isComplete = $poAmount > 0 && $deliveredAmount >= $poAmount;
        $latestDeliveryId = $this->deliveries()
            ->orderByDesc('data_entry_timestamp')
            ->orderByDesc('delivery_date')
            ->value('delivery_id');

        $deliveries->each(function (Delivery $delivery) use ($isComplete, $latestDeliveryId) {
            $status = $isComplete && $delivery->delivery_id === $latestDeliveryId
                ? 'COMPLETE'
                : ($delivery->delivery_date ? 'PARTIAL' : 'PENDING');

            if ($delivery->status !== $status) {
                $delivery->update(['status' => $status]);
            }
        });

        if ($isComplete && ! $this->date_completed) {
            $this->update(['date_completed' => now()->toDateString()]);
        }
    }

    public function inspectionEntries(): HasMany
    {
        return $this->hasMany(PoInspectionEntry::class, 'po_number', 'po_number');
    }

    public function office(): BelongsTo
    {
        return $this->belongsTo(Office::class, 'end_user', 'office_code');
    }

    public function items(): BelongsToMany
    {
        return $this->belongsToMany(
            StockItem::class,
            'serve_po_items',
            'po_number',
            'stock_no',
            'po_number',
            'stock_no'
        )->withTimestamps();
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable');
    }

    public function getActivityUrl()
    {
        return route('purchase-orders.index').'?highlight_id='.$this->po_number;
    }

    public function archiveMetadata(): MorphOne
    {
        return $this->morphOne(Archive::class, 'archivable');
    }

    /**
     * Check whether this PO has an existing record in Delivery Monitoring.
     */
    public function hasDeliveryRecord(): bool
    {
        if (array_key_exists('deliveries_exists', $this->attributes)) {
            return (bool) $this->attributes['deliveries_exists'];
        }

        if ($this->relationLoaded('deliveries')) {
            return $this->deliveries->isNotEmpty();
        }

        return $this->deliveries()->exists();
    }

    /**
     * Accessor for 'has_delivery_record' attribute.
     */
    public function getHasDeliveryRecordAttribute(): bool
    {
        return $this->hasDeliveryRecord();
    }

    /**
     * Check whether this PO has any cancelled delivery record in Delivery Monitoring.
     */
    public function hasCancelledDelivery(): bool
    {
        if (array_key_exists('has_cancelled_delivery', $this->attributes)) {
            return (bool) $this->attributes['has_cancelled_delivery'];
        }

        if ($this->relationLoaded('deliveries')) {
            return $this->deliveries->contains(fn ($d) => strtoupper((string) $d->status) === 'CANCELLED');
        }

        return $this->deliveries()
            ->whereNull('deleted_at')
            ->whereRaw("UPPER(COALESCE(status, '')) = 'CANCELLED'")
            ->exists();
    }

    /**
     * Accessor for 'has_cancelled_delivery' attribute.
     */
    public function getHasCancelledDeliveryAttribute(): bool
    {
        return $this->hasCancelledDelivery();
    }

    /**
     * Check whether this PO has an existing record in PO Letter Monitoring.
     */
    public function hasPoLetterRecord(): bool
    {
        if (array_key_exists('letter_monitorings_exists', $this->attributes)) {
            return (bool) $this->attributes['letter_monitorings_exists'];
        }

        if (array_key_exists('has_po_letter_record', $this->attributes)) {
            return (bool) $this->attributes['has_po_letter_record'];
        }

        if ($this->relationLoaded('letterMonitorings')) {
            return $this->letterMonitorings->isNotEmpty();
        }

        return $this->letterMonitorings()
            ->whereNull('deleted_at')
            ->exists();
    }

    /**
     * Accessor for 'has_po_letter_record' attribute.
     */
    public function getHasPoLetterRecordAttribute(): bool
    {
        return $this->hasPoLetterRecord();
    }

    /**
     * Accessor for 'release_notices' attribute.
     * Returns the list of end-user notifications stored in locked_steps['release_notices'].
     */
    public function getReleaseNoticesAttribute(): array
    {
        $locked = is_array($this->locked_steps) ? $this->locked_steps : [];
        $notices = $locked['release_notices'] ?? [];
        if (! is_array($notices)) {
            $notices = [];
        }

        // If there are no notices stored in locked_steps yet, fallback to legacy single notice
        if (empty($notices) && ! empty($this->receipt_claimed_notified_date)) {
            $notices[] = [
                'date' => $this->receipt_claimed_notified_date instanceof \DateTimeInterface
                    ? $this->receipt_claimed_notified_date->format('Y-m-d')
                    : (string) $this->receipt_claimed_notified_date,
                'method' => filter_var($this->receipt_claimed_notified_via, FILTER_VALIDATE_EMAIL) ? 'Email' : 'Phone Number',
                'contact' => (string) $this->receipt_claimed_notified_via,
                'created_at' => $this->receipt_claimed_notified_date instanceof \DateTimeInterface
                    ? $this->receipt_claimed_notified_date->format('Y-m-d H:i:s')
                    : (string) $this->receipt_claimed_notified_date,
            ];
        }

        return $notices;
    }
}
