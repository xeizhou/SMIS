<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Disbursement Voucher Reminder</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f4f5; font-family:Arial, Helvetica, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5; padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:8px; overflow:hidden;">
                    <tr>
                        <td style="background-color:#612A35; padding:24px 32px;">
                            <p style="margin:0; color:#ffffff; font-size:12px; letter-spacing:0.5px; text-transform:uppercase;">
                                Supply Management Unit
                            </p>
                            <p style="margin:4px 0 0; color:#ffffff; font-size:20px; font-weight:600;">
                                Disbursement Voucher Reminder
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px; color:#374151; font-size:15px; line-height:1.6;">
                            <p style="margin:0 0 16px;">Good day,</p>

                            @if ($followUp)
                                <p style="margin:0 0 16px;">
                                    This is a follow-up regarding the Disbursement Voucher (DV) for Purchase Order
                                    <strong style="color:#111827;">{{ $servePo->po_number }}</strong>.
                                    Our records show that the DV workflow step is still incomplete. Please submit or coordinate the completed DV as soon as possible.
                                </p>
                            @else
                                <p style="margin:0 0 16px;">
                                    Please prepare and submit the Disbursement Voucher (DV) for Purchase Order
                                    <strong style="color:#111827;">{{ $servePo->po_number }}</strong>
                                    within three working days. A follow-up email will be sent if the DV workflow step remains incomplete.
                                </p>
                            @endif

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border:1px solid #e5e7eb; border-radius:6px; margin-bottom:24px;">
                                <tr>
                                    <td style="padding:16px 20px;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td style="padding:4px 0; color:#6b7280; font-size:13px; width:140px;">Purchase Order No.</td>
                                                <td style="padding:4px 0; color:#111827; font-size:13px; font-weight:600;">{{ $servePo->po_number }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0; color:#6b7280; font-size:13px;">Supplier</td>
                                                <td style="padding:4px 0; color:#111827; font-size:13px; font-weight:600;">{{ $servePo->supplier->supplier_name ?? 'N/A' }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0; color:#6b7280; font-size:13px; vertical-align:top;">Description</td>
                                                <td style="padding:4px 0; color:#111827; font-size:13px; font-weight:600;">{{ $servePo->item_description ?? 'N/A' }}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0; color:#374151;">
                                Best regards,<br>
                                SMIS System
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:20px 32px; background-color:#f9fafb; border-top:1px solid #e5e7eb;">
                            <p style="margin:0 0 4px; color:#111827; font-size:13px; font-weight:600;">Supply Management Unit</p>
                            <p style="margin:0 0 12px; color:#6b7280; font-size:13px;">University of Southeastern Philippines</p>
                            <p style="margin:0; color:#9ca3af; font-size:11px; line-height:1.5;">
                                This is a system-generated email. Please do not reply directly to this message.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
