<?php

namespace Database\Seeders;

use App\Models\SystemDocument;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SystemDocumentSeeder extends Seeder
{
    public function run(): void
    {
        $sourceDir = database_path('seeders/files/system-documentation');

        if (! File::isDirectory($sourceDir)) {
            return;
        }

        $pdfFiles = collect(File::files($sourceDir))
            ->filter(fn ($file) => strtolower($file->getExtension()) === 'pdf')
            ->sortBy(fn ($file) => $file->getFilename());

        $adminId = User::where('role', User::ROLE_ADMIN)->value('id');

        foreach ($pdfFiles as $file) {
            $originalName = $file->getFilename();

            if (SystemDocument::where('original_name', $originalName)->exists()) {
                continue;
            }

            $targetPath = 'system-documentation/' . $originalName;
            Storage::disk('public')->put($targetPath, File::get($file->getRealPath()));

            $title = Str::of($file->getFilenameWithoutExtension())
                ->replace(['-', '_'], ' ')
                ->squish()
                ->toString();

            SystemDocument::create([
                'title' => $title,
                'version' => 'v1.0',
                'description' => 'Pre-bundled system documentation.',
                'file_path' => $targetPath,
                'original_name' => $originalName,
                'file_size' => $file->getSize(),
                'uploaded_by' => $adminId,
            ]);
        }
    }
}
