<?php

/*
|--------------------------------------------------------------------------
| Official Report Header / Signatories
|--------------------------------------------------------------------------
|
| Text printed on the header and signature block of generated reports
| (currently the Bona Vida Monthly / Yearly Consumption Report).
|
| Only wording that already appears elsewhere in this repository has been
| filled in. Entries marked TODO must be confirmed by the Supply Management
| Unit before use; a null value is simply omitted from the printout.
|
*/

return [

    'header' => [
        'country' => 'Republic of the Philippines',
        'university' => 'University of Southeastern Philippines',

        // TODO: confirm the campus name (e.g. as printed on official SMU letterheads).
        'campus' => env('REPORT_HEADER_CAMPUS'),

        // Office name as used on the existing WMR printout.
        'office' => 'Supply Management Unit',

        // TODO: confirm the official address line, if one should be printed.
        'address' => env('REPORT_HEADER_ADDRESS'),

        // Logo served from public/usep-logo.png (same asset used by WMR / stock card printouts).
        'logo' => 'usep-logo.png',
    ],

];
