<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>{{ $report['title'] }} — {{ $report['period_label'] }}</title>
    @php
        $peso = fn ($n) => '₱'.number_format((float) $n, 2);
        $num = fn ($n) => number_format((int) $n);
        $pct = fn ($part, $whole) => $whole > 0 ? number_format($part / $whole * 100, 1).'%' : '—';
        $totals = $report['totals'];
        $isMonthly = $report['type'] === 'monthly';
        $isEmpty = $totals['deliveries'] === 0;
        // Header height grows with the number of optional lines that are configured.
        $headerLines = collect([$header['country'], $header['university'], $header['campus'], $header['office'], $header['address']])->filter()->count();
        $headerHeight = 24 + $headerLines * 4.5;
    @endphp
    <style>
        @page { size: A4 portrait; margin: {{ $headerHeight + 9 }}mm 12mm 16mm 12mm; }
        body { margin: 0; color: #000; font-family: DejaVu Sans, Arial, sans-serif; font-size: 8.5pt; line-height: 1.3; }

        /* Fixed elements are repeated by dompdf on every page. */
        .page-header { position: fixed; top: -{{ $headerHeight + 3 }}mm; left: 0; right: 0; height: {{ $headerHeight }}mm; border-bottom: 1.5pt solid #000; }
        .page-header table { width: 100%; border-collapse: collapse; }
        .page-header td { vertical-align: middle; padding: 0; }
        .page-header .side { width: 22mm; }
        .page-header .logo { width: 20mm; height: 20mm; }
        .page-header .text { text-align: center; }
        .page-header p { margin: 0; }
        .country { font-size: 8pt; }
        .university { font-family: DejaVu Serif, Georgia, serif; font-size: 12.5pt; font-weight: bold; text-transform: uppercase; }
        .campus, .office { font-size: 8.5pt; }
        .address { font-size: 7.5pt; font-style: italic; }
        .title { margin-top: 1.5mm !important; font-size: 10pt; font-weight: bold; text-transform: uppercase; }
        .period { font-size: 8.5pt; }

        h2 { margin: 0 0 1.5mm; font-size: 8.5pt; font-weight: bold; text-transform: uppercase; page-break-after: avoid; }
        .section { margin-bottom: 4mm; }

        .summary { width: 100%; border-collapse: collapse; }
        .summary td { width: 25%; border: 0.75pt solid #000; padding: 1.5mm 2mm; vertical-align: top; }
        .summary .label { font-size: 6.5pt; text-transform: uppercase; }
        .summary .value { font-size: 11pt; font-weight: bold; }

        .grid { width: 100%; border-collapse: collapse; }
        .grid th, .grid td { border: 0.75pt solid #000; padding: 0.7mm 1.5mm; vertical-align: top; }
        .grid thead th { background: #e6e6e6; font-size: 7pt; text-transform: uppercase; text-align: center; }
        .grid tr { page-break-inside: avoid; }
        .num { text-align: right; white-space: nowrap; }
        .ctr { text-align: center; }
        .total td { font-weight: bold; border-top: 2.25pt double #000; }

        .empty { border: 0.75pt dashed #000; padding: 10mm 6mm; text-align: center; }
        .empty strong { display: block; font-size: 10pt; margin-bottom: 1mm; }

        .footer { margin-top: 5mm; page-break-inside: avoid; }
        .generated { margin: 0 0 6mm; font-size: 8pt; }
    </style>
</head>
<body>
    <div class="page-header">
        <table>
            <tr>
                <td class="side"><img class="logo" src="{{ $header['logo'] }}" alt="USeP Logo"></td>
                <td class="text">
                    @if($header['country'])<p class="country">{{ $header['country'] }}</p>@endif
                    @if($header['university'])<p class="university">{{ $header['university'] }}</p>@endif
                    @if($header['campus'])<p class="campus">{{ $header['campus'] }}</p>@endif
                    @if($header['office'])<p class="office">{{ $header['office'] }}</p>@endif
                    @if($header['address'])<p class="address">{{ $header['address'] }}</p>@endif
                    <p class="title">{{ $report['title'] }}</p>
                    <p class="period">{{ $report['period_label'] }}</p>
                </td>
                <td class="side"></td>
            </tr>
        </table>
    </div>

    @if($isEmpty)
        <div class="section empty">
            <strong>No Bona Vida records for this period.</strong>
            No deliveries were recorded {{ preg_replace('/^For/', 'for', $report['period_label']) }}.
            Total quantity: 0 · Total amount: {{ $peso(0) }}.
        </div>
    @else
        <div class="section">
            <h2>Summary</h2>
            <table class="summary">
                <tr>
                    <td><div class="label">Total Quantity</div><div class="value">{{ $num($totals['qty']) }}</div></td>
                    <td><div class="label">Total Amount</div><div class="value">{{ $peso($totals['amount']) }}</div></td>
                    <td><div class="label">Deliveries / Invoices</div><div class="value">{{ $num($totals['deliveries']) }} / {{ $num($totals['invoices']) }}</div></td>
                    <td>
                        <div class="label">Offices Served · {{ $isMonthly ? 'Days' : 'Months' }} Active</div>
                        <div class="value">
                            {{ $num($totals['offices']) }} ·
                            {{ $num(collect($isMonthly ? $report['daily'] : $report['months'])->where('deliveries', '>', 0)->count()) }}
                        </div>
                    </td>
                </tr>
            </table>
        </div>

        @if($isMonthly)
            <div class="section">
                <h2>Detailed Deliveries</h2>
                <table class="grid">
                    <thead>
                        <tr>
                            <th style="width: 6%">No.</th>
                            <th style="width: 14%">Date Received</th>
                            <th style="width: 15%">Invoice No.</th>
                            <th>Office</th>
                            <th style="width: 8%">Qty</th>
                            <th style="width: 14%">Unit Price</th>
                            <th style="width: 16%">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($report['entries'] as $i => $e)
                            <tr>
                                <td class="ctr">{{ $i + 1 }}</td>
                                <td class="ctr">{{ \Illuminate\Support\Carbon::parse($e['date'])->format('M j, Y') }}</td>
                                <td>{{ $e['invoice_no'] }}</td>
                                <td>{{ $e['office_name'] }}</td>
                                <td class="num">{{ $num($e['qty']) }}</td>
                                <td class="num">{{ $peso($e['price']) }}</td>
                                <td class="num">{{ $peso($e['amount']) }}</td>
                            </tr>
                        @endforeach
                        <tr class="total">
                            <td colspan="4">TOTAL ({{ $num($totals['deliveries']) }} deliveries)</td>
                            <td class="num">{{ $num($totals['qty']) }}</td>
                            <td></td>
                            <td class="num">{{ $peso($totals['amount']) }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        @else
            <div class="section">
                <h2>Month-by-Month Breakdown</h2>
                <table class="grid">
                    <thead>
                        <tr>
                            <th>Month</th>
                            <th style="width: 13%">Deliveries</th>
                            <th style="width: 14%">Offices Served</th>
                            <th style="width: 13%">Quantity</th>
                            <th style="width: 20%">Amount</th>
                            <th style="width: 11%">% of Year</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($report['months'] as $m)
                            <tr>
                                <td>{{ $m['label'] }}</td>
                                <td class="num">{{ $m['deliveries'] ? $num($m['deliveries']) : '—' }}</td>
                                <td class="num">{{ $m['offices'] ? $num($m['offices']) : '—' }}</td>
                                <td class="num">{{ $m['qty'] ? $num($m['qty']) : '—' }}</td>
                                <td class="num">{{ $m['amount'] ? $peso($m['amount']) : '—' }}</td>
                                <td class="num">{{ $m['amount'] ? $pct($m['amount'], $totals['amount']) : '—' }}</td>
                            </tr>
                        @endforeach
                        <tr class="total">
                            <td>TOTAL ({{ $report['year'] }})</td>
                            <td class="num">{{ $num($totals['deliveries']) }}</td>
                            <td class="num">{{ $num($totals['offices']) }}</td>
                            <td class="num">{{ $num($totals['qty']) }}</td>
                            <td class="num">{{ $peso($totals['amount']) }}</td>
                            <td class="num">100.0%</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        @endif

        <div class="section">
            <h2>Consumption by Office</h2>
            <table class="grid">
                <thead>
                    <tr>
                        <th style="width: 6%">No.</th>
                        <th>Office</th>
                        <th style="width: 12%">Deliveries</th>
                        <th style="width: 12%">Quantity</th>
                        <th style="width: 20%">Amount</th>
                        <th style="width: 11%">% Share</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($report['by_office'] as $i => $o)
                        <tr>
                            <td class="ctr">{{ $i + 1 }}</td>
                            <td>{{ $o['office_name'] }}@if($o['office_name'] !== $o['office_code']) ({{ $o['office_code'] }})@endif</td>
                            <td class="num">{{ $num($o['deliveries']) }}</td>
                            <td class="num">{{ $num($o['qty']) }}</td>
                            <td class="num">{{ $peso($o['amount']) }}</td>
                            <td class="num">{{ $pct($o['amount'], $totals['amount']) }}</td>
                        </tr>
                    @endforeach
                    <tr class="total">
                        <td colspan="2">TOTAL</td>
                        <td class="num">{{ $num($totals['deliveries']) }}</td>
                        <td class="num">{{ $num($totals['qty']) }}</td>
                        <td class="num">{{ $peso($totals['amount']) }}</td>
                        <td class="num">100.0%</td>
                    </tr>
                </tbody>
            </table>
        </div>
    @endif

    <div class="footer">
        <p class="generated"><strong>Date generated:</strong> {{ $generatedAt->format('F j, Y \a\t g:i A') }}</p>
    </div>
</body>
</html>
