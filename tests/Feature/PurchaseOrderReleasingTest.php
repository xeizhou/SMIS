<?php

use App\Mail\DvReminderMail;
use App\Mail\OfficeNotificationMail;
use App\Models\ServePo;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Mail;

it('supports multiple end-user release notices without overwriting previous notices', function () {
    Mail::fake();
    $user = User::factory()->create();

    $po = ServePo::create([
        'po_number' => '2026-11-0001',
        'pr_number' => '2026-11-0001',
        'pr_date' => '2026-11-01',
        'po_date' => '2026-11-05',
        'ors_burs_date' => '2026-11-05',
        'total_amount_po' => 45000,
    ]);

    // 1st Notice: Emailed on 2026-11-20
    $resp1 = $this->actingAs($user)->postJson('/purchase-orders/'.$po->po_number.'/notify-release', [
        'email' => 'enduser@smu.edu.ph',
        'method' => 'Email',
        'date' => '2026-11-20',
    ]);

    $resp1->assertOk();
    $resp1->assertJsonFragment([
        'success' => true,
    ]);

    $po->refresh();
    expect($po->release_notices)->toHaveCount(1);
    expect($po->release_notices[0]['date'])->toBe('2026-11-20');
    expect($po->release_notices[0]['method'])->toBe('Email');
    expect($po->release_notices[0]['contact'])->toBe('enduser@smu.edu.ph');
    expect($po->receipt_claimed_notified_date->toDateString())->toBe('2026-11-20');

    // 2nd Notice: Follow-up phoned on 2026-11-24
    $resp2 = $this->actingAs($user)->postJson('/purchase-orders/'.$po->po_number.'/notify-release', [
        'contact' => '0917-123-4567',
        'method' => 'Phone Number',
        'date' => '2026-11-24',
    ]);

    $resp2->assertOk();

    $po->refresh();
    expect($po->release_notices)->toHaveCount(2);
    // 1st notice is retained!
    expect($po->release_notices[0]['date'])->toBe('2026-11-20');
    expect($po->release_notices[0]['method'])->toBe('Email');
    expect($po->release_notices[0]['contact'])->toBe('enduser@smu.edu.ph');
    // 2nd notice is logged!
    expect($po->release_notices[1]['date'])->toBe('2026-11-24');
    expect($po->release_notices[1]['method'])->toBe('Phone Number');
    expect($po->release_notices[1]['contact'])->toBe('0917-123-4567');
    // Latest date is updated
    expect($po->receipt_claimed_notified_date->toDateString())->toBe('2026-11-24');
    Mail::assertSentTimes(OfficeNotificationMail::class, 1);
});

it('sends the release notification and schedules a DV follow-up three working days later', function () {
    Mail::fake();
    $this->travelTo(Carbon::parse('2026-12-06 15:00:00'));

    $user = User::factory()->create();
    $po = ServePo::create([
        'po_number' => '2026-12-0001',
        'pr_number' => '2026-12-0001',
        'pr_date' => '2026-12-01',
        'po_date' => '2026-12-02',
        'ors_burs_date' => '2026-12-02',
        'total_amount_po' => 45000,
    ]);

    $response = $this->actingAs($user)->postJson('/purchase-orders/'.$po->po_number.'/notify-release', [
        'email' => 'enduser@smu.edu.ph',
        'method' => 'Email',
        'date' => '2026-12-06',
    ]);

    $response->assertOk()
        ->assertJsonFragment(['success' => true]);
    Mail::assertSent(
        OfficeNotificationMail::class,
        fn (OfficeNotificationMail $mail) => $mail->servePo->is($po)
            && $mail->notificationType === 'release'
            && str_contains($mail->render(), '2:30 PM to 5:00 PM')
    );

    $notice = $po->fresh()->release_notices[0];
    expect(Carbon::parse($notice['dv_reminder_at'])->equalTo(now()->addWeekdays(3)))->toBeTrue()
        ->and($notice['dv_reminder_sent_at'] ?? null)->toBeNull();
});

it('sends the matching ready-to-claim email from PO From VPAD', function () {
    Mail::fake();
    $user = User::factory()->create();
    $po = ServePo::create([
        'po_number' => '2026-12-0010',
        'pr_number' => '2026-12-0010',
        'pr_date' => '2026-12-01',
        'po_date' => '2026-12-02',
        'ors_burs_date' => '2026-12-02',
        'total_amount_po' => 45000,
    ]);

    $this->actingAs($user)->post('/purchase-orders/'.$po->po_number.'/notify-office', [
        'email' => 'enduser@smu.edu.ph',
    ])->assertSessionHas('success');

    Mail::assertSent(
        OfficeNotificationMail::class,
        fn (OfficeNotificationMail $mail) => $mail->notificationType === 'vpad'
            && str_contains($mail->render(), 'Purchase Order Ready to Claim')
            && str_contains($mail->render(), $po->po_number)
    );
});

it('sends the COA-stamped email from the PO workflow', function () {
    Mail::fake();
    $user = User::factory()->create();
    $po = ServePo::create([
        'po_number' => '2026-12-0011',
        'pr_number' => '2026-12-0011',
        'pr_date' => '2026-12-01',
        'po_date' => '2026-12-02',
        'ors_burs_date' => '2026-12-02',
        'total_amount_po' => 45000,
    ]);

    $this->actingAs($user)->post('/purchase-orders/'.$po->po_number.'/notify-coa', [
        'email' => 'enduser@smu.edu.ph',
    ])->assertSessionHas('success');

    Mail::assertSent(
        OfficeNotificationMail::class,
        fn (OfficeNotificationMail $mail) => $mail->notificationType === 'coa'
            && str_contains($mail->render(), 'officially stamped by the')
            && str_contains($mail->render(), 'smu.obrero@usep.edu.ph')
    );
});

it('sends a due DV follow-up once unless the DV workflow step is complete', function () {
    Mail::fake();
    $this->travelTo(Carbon::parse('2026-12-10 09:00:00'));

    $dueNotice = [
        'date' => '2026-12-06',
        'method' => 'Email',
        'contact' => 'enduser@smu.edu.ph',
        'created_at' => '2026-12-06 09:00:00',
        'dv_reminder_at' => now()->subMinute()->toIso8601String(),
    ];

    $pendingPo = ServePo::create([
        'po_number' => '2026-12-0002',
        'pr_number' => '2026-12-0002',
        'pr_date' => '2026-12-01',
        'po_date' => '2026-12-02',
        'ors_burs_date' => '2026-12-02',
        'total_amount_po' => 45000,
        'locked_steps' => ['release_notices' => [$dueNotice]],
    ]);
    $completedPo = ServePo::create([
        'po_number' => '2026-12-0003',
        'pr_number' => '2026-12-0003',
        'pr_date' => '2026-12-01',
        'po_date' => '2026-12-02',
        'ors_burs_date' => '2026-12-02',
        'total_amount_po' => 45000,
        'locked_steps' => [
            'Disbursement Voucher' => '2026-12-09T09:00:00Z',
            'release_notices' => [$dueNotice],
        ],
    ]);

    Artisan::call('purchase-orders:send-dv-reminders');
    Artisan::call('purchase-orders:send-dv-reminders');

    Mail::assertSentTimes(DvReminderMail::class, 1);
    Mail::assertSent(
        DvReminderMail::class,
        fn (DvReminderMail $mail) => $mail->servePo->is($pendingPo)
            && $mail->followUp
            && str_contains($mail->render(), 'still incomplete')
    );

    $sentNotice = $pendingPo->fresh()->release_notices[0];
    expect($sentNotice['dv_reminder_sent_at'])->not->toBeEmpty()
        ->and($completedPo->fresh()->release_notices[0]['dv_reminder_sent_at'] ?? null)->toBeNull();
});

it('preserves existing release notices when workflow step is updated', function () {
    $user = User::factory()->create();

    $po = ServePo::create([
        'po_number' => '2026-11-0002',
        'pr_number' => '2026-11-0002',
        'pr_date' => '2026-11-01',
        'po_date' => '2026-11-05',
        'ors_burs_date' => '2026-11-05',
        'total_amount_po' => 250000,
        'locked_steps' => [
            'release_notices' => [
                [
                    'date' => '2026-11-22',
                    'method' => 'Email',
                    'contact' => 'officer@smu.edu.ph',
                    'created_at' => '2026-11-22 09:00:00',
                ],
            ],
            'For Release' => '2026-11-22T09:00:00Z',
        ],
    ]);

    // Updating PO step to Disbursement Voucher with locked_steps array
    $response = $this->actingAs($user)->put('/purchase-orders/'.$po->po_number, [
        'po_number' => $po->po_number,
        'po_step' => 'Disbursement Voucher',
        'locked_steps' => [
            'PO From VPAD' => '2026-11-22T08:00:00Z',
            'For Release' => '2026-11-22T09:00:00Z',
        ],
        'receipt_receiving_date' => '2026-11-22',
        'receipt_claimed_by' => 'John Doe',
        'par_ics_number' => '2026-0001',
    ]);

    $response->assertSessionHasNoErrors();
    $po->refresh();

    expect($po->release_notices)->toHaveCount(1);
    expect($po->release_notices[0]['contact'])->toBe('officer@smu.edu.ph');
    expect($po->par_ics_number)->toBe('2026-0001');
    expect($po->receipt_receiving_date->toDateString())->toBe('2026-11-22');
});

it('saves inspection entries and property slip details for release', function () {
    $user = User::factory()->create();

    $po = ServePo::create([
        'po_number' => '2026-11-0003',
        'pr_number' => '2026-11-0003',
        'pr_date' => '2026-11-01',
        'po_date' => '2026-11-05',
        'ors_burs_date' => '2026-11-05',
        'total_amount_po' => 38000,
    ]);

    $response = $this->actingAs($user)->put('/purchase-orders/'.$po->po_number, [
        'po_number' => $po->po_number,
        'po_step' => 'For Release',
        'receipt_receiving_date' => '2026-11-25',
        'receipt_claimed_by' => 'Jane Smith',
        'par_ics_number' => '2026-0042',
        'ris_number' => '2026-0015',
        'inspection_entries' => [
            [
                'iar_number' => '2026110001',
                'inspected_by' => 'Inspector Gomez',
                'inspection_date' => '2026-11-25',
            ],
        ],
    ]);

    $response->assertSessionHasNoErrors();
    $po->refresh();

    expect($po->receipt_receiving_date->toDateString())->toBe('2026-11-25');
    expect($po->receipt_claimed_by)->toBe('Jane Smith');
    expect($po->par_ics_number)->toBe('2026-0042');
    expect($po->ris_number)->toBe('2026-0015');

    $po->load('inspectionEntries');
    expect($po->inspectionEntries)->toHaveCount(1);
    expect($po->inspectionEntries->first()->iar_number)->toBe('2026110001');
    expect($po->inspectionEntries->first()->inspected_by)->toBe('Inspector Gomez');
});

it('accepts multi-item dot-x PAR ICS RIS references, optional PAR ICS, Inspection Flow, and DV before Forwarded to Finance', function () {
    $user = User::factory()->create();

    $po = ServePo::create([
        'po_number' => '2026-11-0004',
        'pr_number' => '2026-11-0004',
        'pr_date' => '2026-11-01',
        'po_date' => '2026-11-05',
        'ors_burs_date' => '2026-11-05',
        'total_amount_po' => 55000,
    ]);

    $po->inspectionEntries()->create([
        'iar_number' => '2026110099',
        'inspected_by' => 'Delivery Inspector',
        'inspection_date' => '2026-11-18',
    ]);

    $this->actingAs($user)->put('/purchase-orders/'.$po->po_number, [
        'po_number' => $po->po_number,
        'po_step' => 'Inspection Flow',
    ])->assertSessionHasNoErrors();

    expect($po->fresh()->po_step)->toBe('Inspection Flow');

    // Allows .x sub-numbers without overwriting Delivery IAR records when inspection_entries is omitted
    $this->actingAs($user)->put('/purchase-orders/'.$po->po_number, [
        'po_number' => $po->po_number,
        'po_step' => 'For Release',
        'receipt_receiving_date' => '2026-11-26',
        'receipt_claimed_by' => 'Maria Clara',
        'par_ics_number' => 'PAR-01.1; ICS-02.a',
        'ris_number' => 'RIS-01.1 / RIS-02.b',
    ])->assertSessionHasNoErrors();

    $po->refresh()->load('inspectionEntries');
    expect($po->par_ics_number)->toBe('PAR-01.1; ICS-02.a')
        ->and($po->ris_number)->toBe('RIS-01.1 / RIS-02.b')
        ->and($po->inspectionEntries)->toHaveCount(1)
        ->and($po->inspectionEntries->first()->iar_number)->toBe('2026110099');

    // Allows advancing to Disbursement Voucher and then Forwarded to Finance
    $this->actingAs($user)->put('/purchase-orders/'.$po->po_number, [
        'po_number' => $po->po_number,
        'po_step' => 'Disbursement Voucher',
    ])->assertSessionHasNoErrors();
    expect($po->fresh()->po_step)->toBe('Disbursement Voucher');

    $this->actingAs($user)->put('/purchase-orders/'.$po->po_number, [
        'po_number' => $po->po_number,
        'po_step' => 'Forwarded to Finance',
        'date_forwarded_to_finance' => '2026-11-28',
    ])->assertSessionHasNoErrors();
    expect($po->fresh()->po_step)->toBe('Forwarded to Finance');
});
