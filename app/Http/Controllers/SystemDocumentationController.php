<?php

namespace App\Http\Controllers;

use App\Models\SystemDocument;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class SystemDocumentationController extends Controller
{
    public function index(Request $request): Response
    {
        $documents = SystemDocument::with('uploader:id,name')
            ->latest('id')
            ->get()
            ->map(fn (SystemDocument $doc) => [
                'id' => $doc->id,
                'title' => $doc->title,
                'version' => $doc->version,
                'description' => $doc->description,
                'original_name' => $doc->original_name,
                'file_size' => $doc->file_size,
                'uploaded_by' => $doc->uploader?->name ?? 'Admin',
                'updated_at' => $doc->updated_at?->format('M d, Y g:i A'),
                'view_url' => route('system-documentation.file', [
                    'systemDocument' => $doc->id,
                    'v' => $doc->updated_at?->timestamp,
                ]),
                'download_url' => route('system-documentation.download', [
                    'systemDocument' => $doc->id,
                ]),
            ]);

        return Inertia::render('system-documentation/index', [
            'documents' => $documents,
            'canManage' => $request->user()?->isAdmin() ?? false,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:pdf', 'max:51200'],
            'title' => ['nullable', 'string', 'max:255'],
            'version' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $file = $request->file('file');
        $path = $file->store('system-documentation', 'public');

        SystemDocument::create([
            'title' => filled($validated['title'] ?? null)
                ? trim($validated['title'])
                : pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
            'version' => $validated['version'] ?? null,
            'description' => $validated['description'] ?? null,
            'file_path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'file_size' => $file->getSize(),
            'uploaded_by' => $request->user()?->id,
        ]);

        return redirect()->back()->with('success', 'System documentation PDF uploaded successfully.');
    }

    public function update(Request $request, SystemDocument $systemDocument): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'file' => ['nullable', 'file', 'mimes:pdf', 'max:51200'],
            'title' => ['required', 'string', 'max:255'],
            'version' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $updates = [
            'title' => trim($validated['title']),
            'version' => $validated['version'] ?? null,
            'description' => $validated['description'] ?? null,
        ];

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $newPath = $file->store('system-documentation', 'public');

            if ($systemDocument->file_path && Storage::disk('public')->exists($systemDocument->file_path)) {
                Storage::disk('public')->delete($systemDocument->file_path);
            }

            $updates['file_path'] = $newPath;
            $updates['original_name'] = $file->getClientOriginalName();
            $updates['file_size'] = $file->getSize();
            $updates['uploaded_by'] = $request->user()?->id;
        }

        $systemDocument->update($updates);

        return redirect()->back()->with('success', 'System documentation updated successfully.');
    }

    public function file(SystemDocument $systemDocument)
    {
        abort_unless(Storage::disk('public')->exists($systemDocument->file_path), 404);

        return response()->file(
            Storage::disk('public')->path($systemDocument->file_path),
            [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="' . addslashes($systemDocument->original_name) . '"',
            ]
        );
    }

    public function download(SystemDocument $systemDocument)
    {
        abort_unless(Storage::disk('public')->exists($systemDocument->file_path), 404);

        return Storage::disk('public')->download($systemDocument->file_path, $systemDocument->original_name);
    }

    public function destroy(Request $request, SystemDocument $systemDocument): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        if ($systemDocument->file_path && Storage::disk('public')->exists($systemDocument->file_path)) {
            Storage::disk('public')->delete($systemDocument->file_path);
        }

        $systemDocument->delete();

        return redirect()->back()->with('success', 'System documentation PDF removed successfully.');
    }
}
