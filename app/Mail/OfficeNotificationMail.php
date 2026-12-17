<?php

namespace App\Mail;

use App\Models\ServePo;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OfficeNotificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public ServePo $servePo;
    public string $notificationType;

    /**
     * Create a new message instance.
     */
    public function __construct(ServePo $servePo, string $notificationType = 'vpad')
    {
        $this->servePo = $servePo;
        $this->notificationType = $notificationType;
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        $subject = match ($this->notificationType) {
            'coa' => sprintf(
                'System-Generated Notification: PO No. %s has been received by COA',
                $this->servePo->po_number,
            ),
            'release' => sprintf(
                'System-Generated Notification: Delivery from %s (PO No. %s) is Ready for Claiming',
                $this->servePo->supplier->supplier_name ?? '',
                $this->servePo->po_number,
            ),
            default => sprintf(
                'System-Generated Notification: (PO No. / PR No. %s) is Ready to Claim',
                $this->servePo->po_number,
            ),
        };

        return new Envelope(
            subject: $subject,
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        $view = match ($this->notificationType) {
            'coa' => 'emails.pir-coa-received',
            'release' => 'emails.pir-completed',
            default => 'emails.pir-created',
        };

        return new Content(
            view: $view,
            with: [
                'poNumber' => $this->servePo->po_number,
                'supplierName' => $this->servePo->supplier->supplier_name ?? '',
            ],
        );
    }

    /**
     * Get the attachments for the message.
     *
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        return [];
    }
}
