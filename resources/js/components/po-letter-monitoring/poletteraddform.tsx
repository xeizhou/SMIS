import { router, useForm } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ExternalLink,
    File,
    FileImage,
    FileText,
    Paperclip,
    X,
} from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

interface Supplier {
    supplier_id: number;
    supplier_name: string;
}

interface PoNumberOption {
    po_number: string;
    po_date?: string | null;
    supplier_id?: number | string | null;
    po_received_date?: string | null;
    due_date?: string | null;
    end_user?: string | null;
    item_description?: string | null;
    total_amount_po?: number | string | null;
    total_amount_delivered?: number | string | null;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    suppliers: Supplier[];
    poNumbers: PoNumberOption[];
}

const TYPE_OPTIONS = [
    'EXTENSION',
    'WAIVER',
    'CANCELLATION',
    'REPLACEMENT/ALTERNATIVE OFFER',
    'RELEASE OF RETENTION',
];

const sectionTitleClass =
    'mb-4 border-b pb-2 text-sm font-semibold text-foreground';

interface StagedFile {
    id: string;
    file: File;
    previewUrl: string | null;
}

let fileIdCounter = 0;
function generateFileId() {
    fileIdCounter += 1;
    return `file-${Date.now()}-${fileIdCounter}`;
}

function getFileType(filename: string) {
    const ext = filename.split('.').pop()?.toLowerCase() ?? '';
    if (['jpg', 'jpeg', 'png'].includes(ext)) return 'image';
    if (ext === 'pdf') return 'pdf';
    return 'file';
}

function FileIcon({ type }: { type: string }) {
    switch (type) {
        case 'image':
            return <FileImage className="h-5 w-5 text-blue-500" />;
        case 'pdf':
            return <FileText className="h-5 w-5 text-red-500" />;
        default:
            return <File className="h-5 w-5 text-muted-foreground" />;
    }
}

function formatBytes(bytes: number) {
    const kb = bytes / 1024;
    return kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb.toFixed(0)} KB`;
}

function formatAmount(value: number) {
    return value.toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function amountInCents(value: string | number | null | undefined) {
    const amount = Number(value ?? 0);
    return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

function formatDate(value?: string | null) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleDateString('en-PH', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
          });
}

function deliveryTerm(received?: string | null, due?: string | null) {
    if (!received || !due) return '—';
    const from = new Date(received);
    const to = new Date(due);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return '—';
    return `${Math.max(0, Math.round((to.getTime() - from.getTime()) / 86400000))} days`;
}

export default function PoLetterAddForm({
    open,
    onOpenChange,
    suppliers,
    poNumbers,
}: Props) {
    const { data, setData, post, processing, errors, reset, clearErrors } =
        useForm({
            po_number: '',
            type_of_letter: '',
            waived_amount: '',
            cancelled_amount: '',
        });
    const [files, setFiles] = useState<StagedFile[]>([]);
    const [attachmentError, setAttachmentError] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [createdRecordId, setCreatedRecordId] = useState<number | null>(null);
    const [previewFile, setPreviewFile] = useState<StagedFile | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const objectUrls = useRef(new Set<string>());

    const clearFiles = useCallback(() => {
        objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
        objectUrls.current.clear();
        setFiles([]);
        setPreviewFile(null);
    }, []);

    useEffect(() => {
        if (open) {
            reset();
            clearErrors();
            clearFiles();
            setCreatedRecordId(null);
            setAttachmentError(null);
        }
    }, [open, reset, clearErrors, clearFiles]);

    useEffect(
        () => () => {
            objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
        },
        [],
    );

    const selectedPo = poNumbers.find((po) => po.po_number === data.po_number);
    const remainingBalanceCents = Math.max(
        0,
        amountInCents(selectedPo?.total_amount_po) -
            amountInCents(selectedPo?.total_amount_delivered),
    );
    const remainingBalance = remainingBalanceCents / 100;
    const selectedSupplier = suppliers.find(
        (supplier) =>
            String(supplier.supplier_id) === String(selectedPo?.supplier_id),
    );

    const waivedExceedsBalance =
        data.type_of_letter === 'WAIVER' &&
        amountInCents(data.waived_amount) > remainingBalanceCents;
    const waivedAmountError =
        errors.waived_amount ??
        (waivedExceedsBalance
            ? `Waived amount cannot exceed the remaining balance (${formatAmount(remainingBalance)}).`
            : undefined);
    const cancelledExceedsBalance =
        data.type_of_letter === 'CANCELLATION' &&
        amountInCents(data.cancelled_amount) > remainingBalanceCents;
    const cancelledAmountError =
        errors.cancelled_amount ??
        (cancelledExceedsBalance
            ? `Cancelled amount cannot exceed the remaining balance (${formatAmount(remainingBalance)}).`
            : undefined);

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!event.target.files) return;
        const added = Array.from(event.target.files).map((file) => {
            const previewUrl = file.type.startsWith('image/')
                ? URL.createObjectURL(file)
                : null;
            if (previewUrl) objectUrls.current.add(previewUrl);
            return { file, id: generateFileId(), previewUrl };
        });
        setFiles((current) => [...current, ...added]);
        event.target.value = '';
        setAttachmentError(null);
    };

    const removeFile = (id: string) => {
        setFiles((current) => {
            const target = current.find((file) => file.id === id);
            if (target?.previewUrl) {
                URL.revokeObjectURL(target.previewUrl);
                objectUrls.current.delete(target.previewUrl);
            }
            return current.filter((file) => file.id !== id);
        });
        setPreviewFile((current) => (current?.id === id ? null : current));
    };

    const openFilePreview = (staged: StagedFile) => {
        if (getFileType(staged.file.name) === 'image' && staged.previewUrl) {
            setPreviewFile(staged);
        } else if (staged.previewUrl) {
            window.open(staged.previewUrl, '_blank', 'noopener,noreferrer');
        } else {
            const url = URL.createObjectURL(staged.file);
            window.open(url, '_blank', 'noopener,noreferrer');
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        }
    };

    const uploadFiles = (recordId: number) => {
        setUploading(true);
        const formData = new FormData();
        files.forEach(({ file }) => formData.append('files[]', file));

        router.post(`/po-letter-monitoring/${recordId}/attachments`, formData, {
            forceFormData: true,
            onSuccess: () => {
                onOpenChange(false);
                reset();
                clearErrors();
                clearFiles();
                setCreatedRecordId(null);
            },
            onError: (uploadErrors) => {
                setAttachmentError(
                    Object.values(uploadErrors)[0] ??
                        'Could not upload the selected attachments.',
                );
            },
            onFinish: () => setUploading(false),
        });
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (waivedExceedsBalance) return;
        if (createdRecordId) {
            if (files.length > 0) {
                uploadFiles(createdRecordId);
            } else {
                onOpenChange(false);
                reset();
                clearErrors();
                setCreatedRecordId(null);
            }
            return;
        }

        post('/po-letter-monitoring', {
            onSuccess: (page) => {
                if (files.length > 0) {
                    const flash = page.props.flash as
                        { newRecordId?: number } | undefined;
                    if (!flash?.newRecordId) {
                        setAttachmentError(
                            'The PO Letter was saved, but its ID was not returned for attachment upload.',
                        );
                        return;
                    }
                    setCreatedRecordId(flash.newRecordId);
                    uploadFiles(flash.newRecordId);
                    return;
                }

                onOpenChange(false);
                reset();
                clearErrors();
            },
        });
    };

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Add PO Letter</DialogTitle>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-5">
                        <div className="space-y-2">
                            <label
                                className="text-sm font-medium"
                                htmlFor="po-number"
                            >
                                PO Number
                            </label>
                            <Select
                                value={data.po_number}
                                onValueChange={(value) => {
                                    setData('po_number', value);
                                    clearErrors('po_number');
                                }}
                            >
                                <SelectTrigger
                                    id="po-number"
                                    aria-invalid={Boolean(errors.po_number)}
                                >
                                    <SelectValue placeholder="Select a purchase order" />
                                </SelectTrigger>
                                <SelectContent>
                                    {poNumbers.map((po) => (
                                        <SelectItem
                                            key={po.po_number}
                                            value={po.po_number}
                                        >
                                            {po.po_number}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.po_number && (
                                <p className="text-xs text-destructive">
                                    {errors.po_number}
                                </p>
                            )}
                        </div>

                        {selectedPo && (
                            <section className="space-y-3 rounded-md border p-4">
                                <h3 className="text-sm font-semibold">
                                    Purchase Order Details
                                </h3>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Detail
                                        label="PO Date"
                                        value={formatDate(selectedPo.po_date)}
                                    />
                                    <Detail
                                        label="Supplier"
                                        value={
                                            selectedSupplier?.supplier_name ??
                                            '—'
                                        }
                                    />
                                    <Detail
                                        label="Date Received by Supplier"
                                        value={formatDate(
                                            selectedPo.po_received_date,
                                        )}
                                    />
                                    <Detail
                                        label="Due Date"
                                        value={formatDate(selectedPo.due_date)}
                                    />
                                    <Detail
                                        label="Delivery Term"
                                        value={deliveryTerm(
                                            selectedPo.po_received_date,
                                            selectedPo.due_date,
                                        )}
                                    />
                                    <Detail
                                        label="End User"
                                        value={selectedPo.end_user ?? '—'}
                                    />
                                    <div className="sm:col-span-2">
                                        <Detail
                                            label="Item Description"
                                            value={
                                                selectedPo.item_description ??
                                                '—'
                                            }
                                        />
                                    </div>
                                </div>
                            </section>
                        )}

                        <div className="space-y-2">
                            <label
                                className="text-sm font-medium"
                                htmlFor="type-of-letter"
                            >
                                Type of Letter
                            </label>
                            <Select
                                value={data.type_of_letter}
                                onValueChange={(value) => {
                                    setData('type_of_letter', value);
                                    if (value !== 'WAIVER') setData('waived_amount', '');
                                    if (value !== 'CANCELLATION') setData('cancelled_amount', '');
                                    clearErrors('type_of_letter');
                                }}
                            >
                                <SelectTrigger
                                    id="type-of-letter"
                                    aria-invalid={Boolean(
                                        errors.type_of_letter,
                                    )}
                                >
                                    <SelectValue placeholder="Select letter type" />
                                </SelectTrigger>
                                <SelectContent>
                                    {TYPE_OPTIONS.map((type) => (
                                        <SelectItem key={type} value={type}>
                                            {type}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.type_of_letter && (
                                <p className="text-xs text-destructive">
                                    {errors.type_of_letter}
                                </p>
                            )}
                        </div>

                        {data.type_of_letter === 'WAIVER' && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium" htmlFor="remaining-balance">
                                        Remaining Balance
                                    </label>
                                    <Input
                                        id="remaining-balance"
                                        type="text"
                                        value={formatAmount(remainingBalance)}
                                        readOnly
                                        disabled
                                        tabIndex={-1}
                                        className="cursor-not-allowed bg-muted text-muted-foreground"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium" htmlFor="waived-amount">
                                        Waived Amount
                                    </label>
                                    <Input
                                        id="waived-amount"
                                        type="number"
                                        min="0"
                                        max={remainingBalance}
                                        step="0.01"
                                        value={data.waived_amount}
                                        onChange={(event) => {
                                            const raw = event.target.value;
                                            const value =
                                                raw !== '' &&
                                                amountInCents(raw) > remainingBalanceCents
                                                    ? remainingBalance.toFixed(2)
                                                    : raw;
                                            setData('waived_amount', value);
                                            clearErrors('waived_amount');
                                        }}
                                        aria-invalid={Boolean(waivedAmountError)}
                                    />
                                    {waivedAmountError && (
                                        <p className="text-xs text-destructive">{waivedAmountError}</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {data.type_of_letter === 'CANCELLATION' && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium" htmlFor="cancellation-balance">
                                        Cancellation Balance
                                    </label>
                                    <Input
                                        id="cancellation-balance"
                                        type="text"
                                        value={formatAmount(remainingBalance)}
                                        readOnly
                                        disabled
                                        tabIndex={-1}
                                        className="cursor-not-allowed bg-muted text-muted-foreground"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium" htmlFor="cancelled-amount">
                                        Cancelled Amount
                                    </label>
                                    <Input
                                        id="cancelled-amount"
                                        type="number"
                                        min="0"
                                        max={remainingBalance}
                                        step="0.01"
                                        value={data.cancelled_amount}
                                        onChange={(event) => {
                                            const raw = event.target.value;
                                            const value =
                                                raw !== '' &&
                                                amountInCents(raw) > remainingBalanceCents
                                                    ? remainingBalance.toFixed(2)
                                                    : raw;
                                            setData('cancelled_amount', value);
                                            clearErrors('cancelled_amount');
                                        }}
                                        aria-invalid={Boolean(cancelledAmountError)}
                                    />
                                    {cancelledAmountError && (
                                        <p className="text-xs text-destructive">{cancelledAmountError}</p>
                                    )}
                                </div>
                            </div>
                        )}

                        <section>
                            <h3 className={sectionTitleClass}>Attachments</h3>
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-input px-3 py-4 text-sm text-muted-foreground hover:bg-muted/40"
                            >
                                <Paperclip className="size-4" />
                                Click to select files (PDF, JPG, PNG)
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept=".pdf,.jpg,.jpeg,.png"
                                className="hidden"
                                onChange={handleFileSelect}
                            />
                            {files.length > 0 && (
                                <ul className="divide-y divide-border rounded-md border border-border">
                                    {files.map((staged) => {
                                        const { id, file } = staged;
                                        const type = getFileType(file.name);
                                        return (
                                            <li key={id}>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openFilePreview(staged)
                                                    }
                                                    className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/50"
                                                >
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded border bg-muted">
                                                        {staged.previewUrl ? (
                                                            <img
                                                                src={
                                                                    staged.previewUrl
                                                                }
                                                                alt={file.name}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        ) : (
                                                            <FileIcon
                                                                type={type}
                                                            />
                                                        )}
                                                    </div>
                                                    <span className="min-w-0 flex-1 truncate text-sm">
                                                        {file.name}
                                                    </span>
                                                    <span className="shrink-0 text-xs text-muted-foreground">
                                                        {formatBytes(file.size)}
                                                    </span>
                                                    <span
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={(event) => {
                                                            event.stopPropagation();
                                                            removeFile(id);
                                                        }}
                                                        onKeyDown={(event) => {
                                                            if (
                                                                event.key ===
                                                                    'Enter' ||
                                                                event.key ===
                                                                    ' '
                                                            ) {
                                                                event.stopPropagation();
                                                                removeFile(id);
                                                            }
                                                        }}
                                                        className="shrink-0 text-red-600 hover:text-red-800"
                                                        title="Remove"
                                                    >
                                                        <X className="size-4" />
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            {attachmentError && (
                                <p className="text-xs text-destructive">
                                    {attachmentError}
                                </p>
                            )}
                        </section>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    processing ||
                                    uploading ||
                                    !data.po_number ||
                                    !data.type_of_letter ||
                                    waivedExceedsBalance
                                }
                            >
                                {processing || uploading
                                    ? uploading
                                        ? 'Uploading...'
                                        : 'Saving...'
                                    : createdRecordId
                                      ? 'Retry Attachment Upload'
                                      : 'Add PO Letter'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={!!previewFile}
                onOpenChange={(isOpen) => !isOpen && setPreviewFile(null)}
            >
                <DialogContent className="w-[95vw] overflow-hidden p-0 sm:max-w-4xl">
                    <div className="flex items-center justify-between border-b px-4 py-3">
                        <p className="truncate pr-4 text-sm font-medium">
                            {previewFile?.file.name}
                        </p>
                        {previewFile?.previewUrl && (
                            <Button
                                variant="ghost"
                                size="icon"
                                className="mr-6 h-7 w-7"
                                asChild
                            >
                                <a
                                    href={previewFile.previewUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open in new tab"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                            </Button>
                        )}
                    </div>
                    <div className="flex max-h-[80vh] items-center justify-center overflow-auto bg-muted/30 p-4">
                        {previewFile?.previewUrl && (
                            <img
                                src={previewFile.previewUrl}
                                alt={previewFile.file.name}
                                className="max-h-[75vh] max-w-full rounded object-contain"
                            />
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function Detail({ label, value }: { label: string; value: string }) {
    return (
        <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="truncate text-sm font-medium">{value}</p>
        </div>
    );
}