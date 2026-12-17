<?php

namespace App\Mail;

use App\Models\Office;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class EmailFunction extends Mailable
{
    use Queueable, SerializesModels;

    public const TYPES = ['pir_created', 'pir_for_release', 'pir_coa_received', 'pir_completed'];

    public function __construct(
        public Office $office,
        public string $type = 'pir_created',
        public ?string $poNumber = null,
        public ?string $supplierName = null
    ) {
    }

    public function build()
    {
        $templates = [
            'pir_created' => [
                'subject' => 'PO Issued From OVPAD',
                'view' => 'emails.pir-created',
            ],
            'pir_for_release' => [
                'subject' => 'Delivery Ready for Claiming',
                'view' => 'emails.pir-completed',
            ],
            'pir_coa_received' => [
                'subject' => 'PO Received by COA',
                'view' => 'emails.pir-coa-received',
            ],
            'pir_completed' => [
                'subject' => 'Items Ready for Claiming',
                'view' => 'emails.pir-completed',
            ],
        ];

        $template = $templates[$this->type] ?? $templates['pir_created'];
        $subject = match ($this->type) {
            'pir_created' => sprintf(
                'System-Generated Notification: (PO No. / PR No. %s) is Ready to Claim',
                $this->poNumber ?? '',
            ),
            'pir_coa_received' => sprintf(
                'System-Generated Notification: PO No. %s has been received by COA',
                $this->poNumber ?? '',
            ),
            'pir_for_release', 'pir_completed' => sprintf(
                'System-Generated Notification: Delivery from %s (PO No. %s) is Ready for Claiming',
                $this->supplierName ?? '',
                $this->poNumber ?? '',
            ),
            default => $template['subject'] . ' - ' . $this->office->office_name,
        };

        return $this->subject($subject)
                    ->view($template['view'], [
                        'poNumber' => $this->poNumber,
                        'supplierName' => $this->supplierName,
                    ]);
    }
}