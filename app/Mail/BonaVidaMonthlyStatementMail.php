<?php

namespace App\Mail;

use App\Models\Office;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Collection;

/**
 * Monthly Bona Vida consumption statement sent to a single university office.
 */
class BonaVidaMonthlyStatementMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  Collection<int, \App\Models\BonaVidaMonitoring>  $records  The office's records for the month.
     */
    public function __construct(
        public Office $office,
        public string $periodLabel,
        public Collection $records,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Bona Vida Consumption Statement – {$this->periodLabel}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.bona-vida-monthly-statement',
            with: [
                'totalQty' => (int) $this->records->sum('qty'),
                'totalAmount' => (float) $this->records->sum('total_amount'),
            ],
        );
    }
}
