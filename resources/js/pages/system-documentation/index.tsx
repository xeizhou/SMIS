import { useRef, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    BookOpen,
    Download,
    ExternalLink,
    FileText,
    Maximize2,
    Pencil,
    Plus,
    Trash2,
    Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface SystemDocumentData {
    id: number;
    title: string;
    version: string | null;
    description: string | null;
    original_name: string;
    file_size: number;
    uploaded_by: string;
    updated_at: string | null;
    view_url: string;
    download_url: string;
}

interface Props {
    documents: SystemDocumentData[];
    canManage: boolean;
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isPdfFile(file: File): boolean {
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function filenameToTitle(filename: string): string {
    return filename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
}

export default function SystemDocumentationIndex({ documents, canManage }: Props) {
    const [activeDoc, setActiveDoc] = useState<SystemDocumentData | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [editingDoc, setEditingDoc] = useState<SystemDocumentData | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<SystemDocumentData | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [pageDragging, setPageDragging] = useState(false);
    const [modalDragging, setModalDragging] = useState(false);
    const [dropError, setDropError] = useState<string | null>(null);
    const dragCounterRef = useRef(0);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<{
        file: File | null;
        title: string;
        version: string;
        description: string;
    }>({
        file: null,
        title: '',
        version: '',
        description: '',
    });

    const openAddModal = (prefilledFile?: File | null) => {
        clearErrors();
        setDropError(null);
        setEditingDoc(null);
        setData({
            file: prefilledFile ?? null,
            title: prefilledFile ? filenameToTitle(prefilledFile.name) : '',
            version: '',
            description: '',
        });
        setFormOpen(true);
    };

    const openEditModal = (doc: SystemDocumentData) => {
        clearErrors();
        setDropError(null);
        setEditingDoc(doc);
        setData({
            file: null,
            title: doc.title,
            version: doc.version ?? '',
            description: doc.description ?? '',
        });
        setFormOpen(true);
    };

    const handleFilePicked = (file: File | null) => {
        if (!file) return;
        if (!isPdfFile(file)) {
            setDropError('Only PDF files (.pdf) are allowed.');
            return;
        }
        setDropError(null);
        setData((prev) => ({
            ...prev,
            file,
            title: prev.title.trim() ? prev.title : filenameToTitle(file.name),
        }));
    };

    const handlePageDragEnter = (e: React.DragEvent) => {
        if (!canManage || formOpen) return;
        if (!Array.from(e.dataTransfer.types).includes('Files')) return;
        e.preventDefault();
        dragCounterRef.current += 1;
        setPageDragging(true);
    };

    const handlePageDragLeave = (e: React.DragEvent) => {
        if (!canManage || formOpen) return;
        e.preventDefault();
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
        if (dragCounterRef.current === 0) {
            setPageDragging(false);
        }
    };

    const handlePageDragOver = (e: React.DragEvent) => {
        if (!canManage || formOpen) return;
        e.preventDefault();
    };

    const handlePageDrop = (e: React.DragEvent) => {
        if (!canManage || formOpen) return;
        e.preventDefault();
        dragCounterRef.current = 0;
        setPageDragging(false);

        const dropped = e.dataTransfer.files?.[0];
        if (!dropped) return;

        if (!isPdfFile(dropped)) {
            openAddModal(null);
            setDropError('Only PDF files (.pdf) are allowed.');
            return;
        }

        openAddModal(dropped);
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const url = editingDoc
            ? `/system-documentation/${editingDoc.id}`
            : '/system-documentation';

        post(url, {
            forceFormData: true,
            onSuccess: () => {
                setFormOpen(false);
                setEditingDoc(null);
                reset();
            },
        });
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        setDeleting(true);
        router.delete(`/system-documentation/${deleteTarget.id}`, {
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    return (
        <>
            <Head title="System Documentation" />

            <div
                className="relative mx-auto min-h-[calc(100vh-5rem)] w-full max-w-7xl space-y-6 p-4 md:p-6"
                onDragEnter={handlePageDragEnter}
                onDragLeave={handlePageDragLeave}
                onDragOver={handlePageDragOver}
                onDrop={handlePageDrop}
            >
                {/* Page-level drag-and-drop overlay */}
                {canManage && pageDragging && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
                        <div className="mx-4 flex max-w-md flex-col items-center rounded-2xl border-2 border-dashed border-[#612A35] bg-card p-10 text-center shadow-2xl">
                            <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-[#612A35]/10 text-[#612A35]">
                                <Upload className="size-8" />
                            </div>
                            <h2 className="text-lg font-semibold text-foreground">
                                Drop PDF to Upload
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Release your PDF file here to add it to System Documentation.
                            </p>
                        </div>
                    </div>
                )}

                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            System Documentation
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {canManage
                                ? 'Official SMIS manuals and reference PDFs. Drag and drop a PDF anywhere on this page or click Add PDF.'
                                : 'Official SMIS manuals and system reference guides.'}
                        </p>
                    </div>

                    {canManage && (
                        <Button
                            type="button"
                            onClick={() => openAddModal(null)}
                            style={{ backgroundColor: '#612A35' }}
                            className="text-white"
                        >
                            <Plus className="mr-2 size-4" />
                            Add PDF
                        </Button>
                    )}
                </div>

                {/* Documents Grid */}
                {documents.length > 0 ? (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {documents.map((doc) => (
                            <div
                                key={doc.id}
                                className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md"
                            >
                                {/* Big Cover Page Preview */}
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setActiveDoc(doc)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            setActiveDoc(doc);
                                        }
                                    }}
                                    className="group relative aspect-[8.5/11] w-full cursor-pointer overflow-hidden border-b bg-muted/30 focus:outline-none focus:ring-2 focus:ring-primary"
                                >
                                    <iframe
                                        src={`${doc.view_url}#page=1&toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                                        title={`${doc.title} Cover Page`}
                                        className="pointer-events-none h-full w-full border-0 bg-white"
                                    />

                                    <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-black/75 via-black/15 to-transparent p-5 opacity-0 transition-opacity group-hover:opacity-100">
                                        <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-neutral-900 shadow-lg">
                                            <Maximize2 className="size-4" />
                                            Click to Read Full PDF
                                        </div>
                                    </div>
                                </div>

                                {/* Card Body */}
                                <div className="flex flex-1 flex-col justify-between p-5">
                                    <div className="space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Badge variant="secondary" className="gap-1 text-xs">
                                                    <BookOpen className="size-3" />
                                                    PDF
                                                </Badge>
                                                {doc.version && (
                                                    <Badge variant="outline" className="text-xs">
                                                        {doc.version}
                                                    </Badge>
                                                )}
                                            </div>
                                            <span className="text-xs text-muted-foreground">
                                                {formatFileSize(doc.file_size)}
                                            </span>
                                        </div>

                                        <h2 className="line-clamp-2 text-lg font-semibold text-foreground">
                                            {doc.title}
                                        </h2>

                                        {doc.description && (
                                            <p className="line-clamp-2 text-sm text-muted-foreground">
                                                {doc.description}
                                            </p>
                                        )}

                                        <div className="pt-1 text-xs text-muted-foreground">
                                            Updated {doc.updated_at} by {doc.uploaded_by}
                                        </div>
                                    </div>

                                    <div className="mt-4 space-y-2 border-t pt-4">
                                        <Button
                                            type="button"
                                            onClick={() => setActiveDoc(doc)}
                                            style={{ backgroundColor: '#612A35' }}
                                            className="w-full text-white"
                                        >
                                            <BookOpen className="mr-2 size-4" />
                                            Read Full PDF
                                        </Button>

                                        <div className="flex items-center gap-2">
                                            <Button type="button" variant="outline" size="sm" className="flex-1" asChild>
                                                <a href={doc.view_url} target="_blank" rel="noopener noreferrer">
                                                    <ExternalLink className="mr-1.5 size-3.5" />
                                                    New Tab
                                                </a>
                                            </Button>
                                            <Button type="button" variant="outline" size="sm" className="flex-1" asChild>
                                                <a href={doc.download_url}>
                                                    <Download className="mr-1.5 size-3.5" />
                                                    Download
                                                </a>
                                            </Button>

                                            {canManage && (
                                                <>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="size-8 shrink-0"
                                                        title="Edit / Replace PDF"
                                                        onClick={() => openEditModal(doc)}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="size-8 shrink-0 text-destructive hover:text-destructive"
                                                        title="Remove PDF"
                                                        onClick={() => setDeleteTarget(doc)}
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div
                        role={canManage ? 'button' : undefined}
                        tabIndex={canManage ? 0 : undefined}
                        onClick={canManage ? () => openAddModal(null) : undefined}
                        onKeyDown={
                            canManage
                                ? (e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          openAddModal(null);
                                      }
                                  }
                                : undefined
                        }
                        className={cn(
                            'flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/20 px-6 py-20 text-center transition-colors',
                            canManage && 'cursor-pointer hover:border-[#612A35]/60 hover:bg-muted/30',
                        )}
                    >
                        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-muted">
                            <FileText className="size-7 text-muted-foreground" />
                        </div>
                        <h2 className="text-lg font-semibold text-foreground">
                            No System Documentation Uploaded Yet
                        </h2>
                        <p className="mt-1 max-w-md text-sm text-muted-foreground">
                            {canManage
                                ? 'Drag and drop a PDF file anywhere here, or click to upload your User Manual and reference guides.'
                                : 'An administrator has not uploaded any system documentation PDFs yet. Please check back later.'}
                        </p>
                        {canManage && (
                            <Button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    openAddModal(null);
                                }}
                                style={{ backgroundColor: '#612A35' }}
                                className="mt-5 text-white"
                            >
                                <Upload className="mr-2 size-4" />
                                Upload Documentation PDF
                            </Button>
                        )}
                    </div>
                )}
            </div>

            {/* Full PDF Reader Modal */}
            {activeDoc && (
                <Dialog open={!!activeDoc} onOpenChange={(o) => !o && setActiveDoc(null)}>
                    <DialogContent className="flex h-[90vh] w-[95vw] flex-col gap-0 overflow-hidden p-0" style={{ maxWidth: '1150px' }}>
                        <DialogHeader className="flex flex-row items-center justify-between border-b px-5 py-3 pr-12">
                            <div className="min-w-0">
                                <DialogTitle className="truncate text-base">
                                    {activeDoc.title} {activeDoc.version ? `(${activeDoc.version})` : ''}
                                </DialogTitle>
                                <DialogDescription className="truncate text-xs">
                                    {activeDoc.original_name} — {formatFileSize(activeDoc.file_size)}
                                </DialogDescription>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                                <Button type="button" size="sm" variant="outline" asChild>
                                    <a href={activeDoc.view_url} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="mr-1.5 size-3.5" />
                                        New Tab
                                    </a>
                                </Button>
                                <Button type="button" size="sm" variant="outline" asChild>
                                    <a href={activeDoc.download_url}>
                                        <Download className="mr-1.5 size-3.5" />
                                        Download
                                    </a>
                                </Button>
                            </div>
                        </DialogHeader>

                        <div className="flex-1 bg-muted/40">
                            <iframe
                                src={activeDoc.view_url}
                                title={activeDoc.title}
                                className="h-full w-full border-0"
                            />
                        </div>
                    </DialogContent>
                </Dialog>
            )}

            {/* Admin Upload / Edit PDF Modal */}
            <Dialog open={formOpen} onOpenChange={setFormOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingDoc ? 'Edit / Replace Documentation PDF' : 'Add System Documentation PDF'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingDoc
                                ? 'Update details or drop a new PDF file to replace the existing file.'
                                : 'Drag and drop or select a PDF file (up to 50 MB). Page 1 will be shown as its cover page.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleFormSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="doc_pdf_file">
                                PDF File {!editingDoc && <span className="text-red-500">*</span>}
                            </Label>
                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => fileInputRef.current?.click()}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        fileInputRef.current?.click();
                                    }
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setModalDragging(true);
                                }}
                                onDragLeave={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setModalDragging(false);
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setModalDragging(false);
                                    const dropped = e.dataTransfer.files?.[0] ?? null;
                                    handleFilePicked(dropped);
                                }}
                                className={cn(
                                    'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors hover:bg-muted/40',
                                    modalDragging && 'border-[#612A35] bg-[#612A35]/5',
                                    (errors.file || dropError) && 'border-red-500',
                                )}
                            >
                                <Upload className="mb-2 size-6 text-muted-foreground" />
                                {data.file ? (
                                    <p className="text-sm font-medium text-foreground">
                                        {data.file.name} ({formatFileSize(data.file.size)})
                                    </p>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        {editingDoc
                                            ? `Current: ${editingDoc.original_name} — drop or click to replace`
                                            : 'Drag & drop a PDF here, or click to browse'}
                                    </p>
                                )}
                                <input
                                    ref={fileInputRef}
                                    id="doc_pdf_file"
                                    type="file"
                                    accept="application/pdf,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                        handleFilePicked(e.target.files?.[0] ?? null);
                                        e.target.value = '';
                                    }}
                                />
                            </div>
                            {(dropError || errors.file) && (
                                <p className="text-xs text-red-500">{dropError ?? errors.file}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="doc_title">
                                    Title {editingDoc && <span className="text-red-500">*</span>}
                                </Label>
                                <Input
                                    id="doc_title"
                                    value={data.title}
                                    onChange={(e) => setData('title', e.target.value)}
                                    placeholder="e.g. SMIS User Manual"
                                    required={!!editingDoc}
                                />
                                {errors.title && (
                                    <p className="text-xs text-red-500">{errors.title}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="doc_version">Version</Label>
                                <Input
                                    id="doc_version"
                                    value={data.version}
                                    onChange={(e) => setData('version', e.target.value)}
                                    placeholder="e.g. v1.0"
                                />
                                {errors.version && (
                                    <p className="text-xs text-red-500">{errors.version}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="doc_description">Description</Label>
                            <Textarea
                                id="doc_description"
                                rows={3}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder="Brief overview of what's covered in this document..."
                            />
                            {errors.description && (
                                <p className="text-xs text-red-500">{errors.description}</p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setFormOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing || (!editingDoc && !data.file)}
                                style={{ backgroundColor: '#612A35' }}
                                className="text-white"
                            >
                                {processing
                                    ? 'Saving...'
                                    : editingDoc
                                      ? 'Save Changes'
                                      : 'Upload PDF'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Admin Remove Confirmation Modal */}
            <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Remove System Documentation</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to remove "{deleteTarget?.title}"? Users will no longer be able to view or download it.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleteTarget(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deleting}
                            onClick={handleDelete}
                        >
                            {deleting ? 'Removing...' : 'Remove'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

SystemDocumentationIndex.layout = {
    breadcrumbs: [
        {
            title: 'System Documentation',
            href: '/system-documentation',
        },
    ],
};
