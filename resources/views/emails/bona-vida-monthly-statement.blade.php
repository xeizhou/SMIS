<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bona Vida Consumption Statement</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f4f5; font-family: Arial, Helvetica, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5; padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:8px; overflow:hidden; box-shadow:0 1px 3px rgba(0,0,0,0.08);">

                    {{-- Header --}}
                    <tr>
                        <td style="background-color:#612A35; padding:24px 32px;">
                            <p style="margin:0; color:#ffffff; font-size:12px; letter-spacing:0.5px; text-transform:uppercase; opacity:0.85;">
                                Supply Management Unit
                            </p>
                            <p style="margin:4px 0 0; color:#ffffff; font-size:20px; font-weight:600;">
                                Bona Vida Consumption Statement
                            </p>
                        </td>
                    </tr>

                    {{-- Body --}}
                    <tr>
                        <td style="padding:32px;">
                            <p style="margin:0 0 16px; color:#1f2937; font-size:15px; line-height:1.6;">
                                Dear {{ $office->office_head ?: $office->office_name }},
                            </p>

                            <p style="margin:0 0 24px; color:#374151; font-size:15px; line-height:1.6;">
                                Below is the Bona Vida water consumption statement of <strong style="color:#111827;">{{ $office->office_name }}</strong>
                                for <strong style="color:#111827;">{{ $periodLabel }}</strong>.
                            </p>

                            {{-- Totals --}}
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border:1px solid #e5e7eb; border-radius:6px; margin-bottom:24px;">
                                <tr>
                                    <td style="padding:16px 20px; width:50%;">
                                        <p style="margin:0; color:#6b7280; font-size:12px; text-transform:uppercase;">Total Quantity</p>
                                        <p style="margin:4px 0 0; color:#111827; font-size:20px; font-weight:700;">{{ number_format($totalQty) }}</p>
                                    </td>
                                    <td style="padding:16px 20px; width:50%;">
                                        <p style="margin:0; color:#6b7280; font-size:12px; text-transform:uppercase;">Total Amount</p>
                                        <p style="margin:4px 0 0; color:#111827; font-size:20px; font-weight:700;">&#8369;{{ number_format($totalAmount, 2) }}</p>
                                    </td>
                                </tr>
                            </table>

                            {{-- Detail --}}
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse; margin-bottom:24px; font-size:13px;">
                                <thead>
                                    <tr style="background-color:#f3f4f6;">
                                        <th align="left" style="padding:8px; border:1px solid #e5e7eb; color:#374151;">Date Received</th>
                                        <th align="left" style="padding:8px; border:1px solid #e5e7eb; color:#374151;">Invoice No</th>
                                        <th align="right" style="padding:8px; border:1px solid #e5e7eb; color:#374151;">Qty</th>
                                        <th align="right" style="padding:8px; border:1px solid #e5e7eb; color:#374151;">Price</th>
                                        <th align="right" style="padding:8px; border:1px solid #e5e7eb; color:#374151;">Amount</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach($records as $r)
                                        <tr>
                                            <td style="padding:8px; border:1px solid #e5e7eb; color:#111827;">{{ $r->date_received ? \Carbon\Carbon::parse($r->date_received)->format('M j, Y') : '—' }}</td>
                                            <td style="padding:8px; border:1px solid #e5e7eb; color:#111827;">{{ $r->invoice_no }}</td>
                                            <td align="right" style="padding:8px; border:1px solid #e5e7eb; color:#111827;">{{ number_format($r->qty) }}</td>
                                            <td align="right" style="padding:8px; border:1px solid #e5e7eb; color:#111827;">&#8369;{{ number_format((float) $r->price, 2) }}</td>
                                            <td align="right" style="padding:8px; border:1px solid #e5e7eb; color:#111827;">&#8369;{{ number_format((float) $r->total_amount, 2) }}</td>
                                        </tr>
                                    @endforeach
                                    <tr style="background-color:#f9fafb;">
                                        <td colspan="2" style="padding:8px; border:1px solid #e5e7eb; font-weight:700;">Total</td>
                                        <td align="right" style="padding:8px; border:1px solid #e5e7eb; font-weight:700;">{{ number_format($totalQty) }}</td>
                                        <td style="padding:8px; border:1px solid #e5e7eb;"></td>
                                        <td align="right" style="padding:8px; border:1px solid #e5e7eb; font-weight:700;">&#8369;{{ number_format($totalAmount, 2) }}</td>
                                    </tr>
                                </tbody>
                            </table>

                            <p style="margin:0; color:#374151; font-size:15px; line-height:1.6;">
                                Please contact the Supply Management Unit if you find any discrepancy. Thank you.
                            </p>
                        </td>
                    </tr>

                    {{-- Footer --}}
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
