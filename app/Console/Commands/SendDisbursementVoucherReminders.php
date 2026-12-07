<?php

namespace App\Console\Commands;

use App\Mail\DvReminderMail;
use App\Models\ServePo;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;

#[Signature('purchase-orders:send-dv-reminders')]
#[Description('Sends due follow-up emails for incomplete Disbursement Voucher workflow steps')]
class SendDisbursementVoucherReminders extends Command
{
    public function handle(): int
    {
        $sent = 0;
        $failed = 0;

        $purchaseOrders = ServePo::query()
            ->whereNotNull('locked_steps')
            ->get();

        foreach ($purchaseOrders as $purchaseOrder) {
            $lockedSteps = $purchaseOrder->locked_steps ?? [];
            $notices = $lockedSteps['release_notices'] ?? [];

            if (! \is_array($notices) || $notices === []) {
                continue;
            }

            $noticeIndex = array_key_last($notices);
            $notice = $notices[$noticeIndex] ?? null;

            if (
                ! \is_array($notice)
                || ($notice['method'] ?? null) !== 'Email'
                || empty($notice['dv_reminder_at'])
                || ! empty($notice['dv_reminder_sent_at'])
                || ! empty($notice['dv_reminder_cancelled_at'])
                || ! filter_var($notice['contact'] ?? null, FILTER_VALIDATE_EMAIL)
            ) {
                continue;
            }

            if (Carbon::parse($notice['dv_reminder_at'])->isFuture()) {
                continue;
            }

            if (! empty($lockedSteps['Disbursement Voucher'])) {
                $notices[$noticeIndex]['dv_reminder_cancelled_at'] = now()->toIso8601String();
                $lockedSteps['release_notices'] = $notices;
                $purchaseOrder->update(['locked_steps' => $lockedSteps]);

                continue;
            }

            try {
                Mail::to($notice['contact'])->send(new DvReminderMail($purchaseOrder, true));

                $notices[$noticeIndex]['dv_reminder_sent_at'] = now()->toIso8601String();
                $lockedSteps['release_notices'] = $notices;
                $purchaseOrder->update(['locked_steps' => $lockedSteps]);
                $sent++;
            } catch (\Throwable $exception) {
                report($exception);
                $this->error("Failed to send the DV reminder for PO {$purchaseOrder->po_number}: {$exception->getMessage()}");
                $failed++;
            }
        }

        $this->info("Sent {$sent} Disbursement Voucher follow-up email(s).");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
