<?php

namespace App\Mail;

use App\Models\ServePo;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DvReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public ServePo $servePo,
        public bool $followUp = false
    ) {}

    public function envelope(): Envelope
    {
        $prefix = $this->followUp ? 'Follow-up: ' : '';

        return new Envelope(
            subject: $prefix.'Disbursement Voucher Reminder: '.$this->servePo->po_number,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.dv-reminder',
        );
    }
}
