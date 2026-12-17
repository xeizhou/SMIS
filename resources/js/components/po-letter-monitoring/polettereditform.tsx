import { router, usePage } from '@inertiajs/react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Paperclip, X, Check, ChevronsUpDown, ExternalLink, File, FileImage, FileText, FileSpreadsheet, FileArchive, Archive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { useNativeValidation } from '@/hooks/useNativeValidation';
import DatePicker from '@/components/date-picker';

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
    delivery_term?: number | string | null;
    end_user?: string | null;
    total_amount_po?: number | string | null;
    total_amount_delivered?: number | string | null;
}

interface Attachment {
    id: number;
    original_name: string;
    url: string;
    file_size?: number;
}

interface PoLetterRecord {
    id: number;
    reference_no: string | null;
    supplier_id: number | null;
    po_number: string;
    po_date: string | null;
    date_received_by_supplier: string | null;
    delivery_term: string | number | null;
    due_date: string | null;
    office_end_user: string;
    type_of_letter: string;
    waiver_balance?: string | number | null;
    waived_amount?: string | number | null;
    cancellation_balance?: string | number | null;
    cancelled_amount?: string | number | null;
    date_received_by_smu: string | null;
    date_forwarded_to_ovpad: string | null;
    received_by: string | null;
    status_of_the_letter: string;
    date_forwarded_to_end_user: string | null;
    remarks: string | null;
    attachments?: Attachment[];
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    poLetter: PoLetterRecord | null;
    suppliers: Supplier[];
    poNumbers: PoNumberOption[];
}

interface FieldProps {
    label: string;
    name: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    error?: string;
    required?: boolean;
    placeholder?: string;
    type?: string;
    pattern?: string;
    title?: string;
}

const labelClass = 'mb-1 block text-sm text-foreground';
const sectionTitleClass = 'text-sm font-semibold text-foreground border-b pb-2 mb-4';

function getExtension(filename: string) {
    return filename.split('.').pop()?.toLowerCase() ?? '';
}

function getFileType(filename: string) {
    const ext = getExtension(filename);
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'image';
    if (ext === 'pdf') return 'pdf';
    if (['doc', 'docx'].includes(ext)) return 'word';
    if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
    if (['zip', 'rar', '7z'].includes(ext)) return 'archive';
    return 'file';
}

function FileIcon({ type }: { type: string }) {
    switch (type) {
        case 'image':
            return <FileImage className="h-5 w-5 text-blue-500" />;
        case 'pdf':
            return <FileText className="h-5 w-5 text-red-500" />;
        case 'word':
            return <FileText className="h-5 w-5 text-blue-600" />;
        case 'excel':
            return <FileSpreadsheet className="h-5 w-5 text-green-600" />;
        case 'archive':
            return <FileArchive className="h-5 w-5 text-yellow-600" />;
        default:
            return <File className="h-5 w-5 text-muted-foreground" />;
    }
}

function Field({
    label,
    name,
    value,
    onChange,
    error,
    required = false,
    placeholder = '',
    type = 'text',
    pattern,
    title,
}: FieldProps) {
    return (
        <div>
            <label htmlFor={name} className={labelClass}>
                {label}
                {required && <span className="text-red-500"> *</span>}
            </label>
            <Input
                id={name}
                type={type}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                required={required}
                pattern={pattern}
                title={title}
                className={cn(error && 'border-red-500')}
            />
            {error && <p className="mt-1 text-[11px] text-red-500 font-medium">{error}</p>}
        </div>
    );
}

interface LockedFieldProps {
    label: string;
    value: string;
    error?: string;
    placeholder?: string;
}

function LockedField({ label, value, error, placeholder }: LockedFieldProps) {
    return (
        <div>
            <label className={labelClass}>{label}</label>
            <Input
                value={value}
                disabled
                placeholder={placeholder}
                className="bg-muted text-muted-foreground"
            />
            {error && <p className="mt-1 text-[11px] text-red-500 font-medium">{error}</p>}
        </div>
    );
}

interface SelectFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    required?: boolean;
    placeholder?: string;
    options: { value: string; label: string }[];
    onRefresh?: () => void;
    isRefreshing?: boolean;
}

function SelectField({
    label,
    value,
    onChange,
    error,
    required = false,
    placeholder = 'Select...',
    options,
    onRefresh,
    isRefreshing = false,
}: SelectFieldProps) {
    return (
        <div>
            <div className="flex items-center justify-between mb-1">
                <label className="block text-sm text-foreground">
                    {label}
                    {required && <span className="text-red-500"> *</span>}
                </label>
                {onRefresh && (
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        className={`text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors ${isRefreshing ? 'opacity-50 cursor-not-allowed' : ''}`}
                        title={`Refresh ${label} list`}
                    >
                        <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                )}
            </div>
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger className={cn("w-full", error && "border-red-500")}>
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    {options.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {error && <p className="mt-1 text-[11px] text-red-500 font-medium">{error}</p>}
        </div>
    );
}

interface SearchableSelectProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    required?: boolean;
    placeholder?: string;
    options: { value: string; label: string }[];
    onRefresh?: () => void;
    isRefreshing?: boolean;
}

function SearchableSelect({
    label,
    value,
    onChange,
    error,
    required = false,
    placeholder = 'Search...',
    options,
    onRefresh,
    isRefreshing = false,
}: SearchableSelectProps) {
    const [open, setOpen] = useState(false);
    const selectedLabel = options.find((o) => o.value === value)?.label;

    return (
        <div>
            <div className="flex items-center justify-between mb-1">
                <label className="block text-sm text-foreground">
                    {label}
                    {required && <span className="text-red-500"> *</span>}
                </label>
                {onRefresh && (
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        className={`text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors ${isRefreshing ? 'opacity-50 cursor-not-allowed' : ''}`}
                        title={`Refresh ${label} list`}
                    >
                        <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                )}
            </div>

            <Popover open={open} onOpenChange={setOpen} modal={true}>
                <PopoverTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        className={cn(
                            'w-full justify-between font-normal',
                            !selectedLabel && 'text-muted-foreground',
                            error && 'border-red-500'
                        )}
                    >
                        {selectedLabel || placeholder}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>

                <PopoverContent className="p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
                    <Command>
                        <CommandInput placeholder={placeholder} />
                        <CommandList style={{ maxHeight: '200px', overflowY: 'auto' }}>
                            <CommandEmpty>No item found.</CommandEmpty>
                            <CommandGroup>
                                {options.map((opt) => (
                                    <CommandItem
                                        key={opt.value}
                                        value={opt.label}
                                        onSelect={() => {
                                            onChange(opt.value);
                                            setOpen(false);
                                        }}
                                    >
                                        <Check
                                            className={cn(
                                                'mr-2 h-4 w-4',
                                                value === opt.value ? 'opacity-100' : 'opacity-0'
                                            )}
                                        />
                                        {opt.label}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>

            {error && <p className="mt-1 text-[11px] text-red-500 font-medium">{error}</p>}
        </div>
    );
}

const TYPE_OPTIONS = [
    { value: 'EXTENSION', label: 'EXTENSION' },
    { value: 'WAIVER', label: 'WAIVER' },
    { value: 'CANCELLATION', label: 'CANCELLATION' },
    { value: 'REPLACEMENT/ALTERNATIVE OFFER', label: 'REPLACEMENT/ALTERNATIVE OFFER' },
    { value: 'RELEASE OF RETENTION', label: 'RELEASE OF RETENTION' },
];

const STATUS_OPTIONS = [
    { value: 'APPROVED', label: 'APPROVED' },
    { value: 'DISAPPROVED', label: 'DISAPPROVED' },
];

const emptyForm = {
    reference_no: '',
    supplier_id: '',
    po_number: '',
    po_date: '',
    date_received_by_supplier: '',
    delivery_term: '',
    due_date: '',
    office_end_user: '',
    type_of_letter: '',
    waived_amount: '',
    cancelled_amount: '',
    date_received_by_smu: '',
    date_forwarded_to_ovpad: '',
    received_by: '',
    status_of_the_letter: '',
    date_forwarded_to_end_user: '',
    remarks: '',
};

function toDateInputValue(value: string | null | undefined): string {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toISOString().slice(0, 10);
}

function daysBetween(startDate: string, endDate: string) {
    const diff = new Date(endDate).getTime() - new Date(startDate).getTime();
    return Math.max(0, Math.round(diff / 86_400_000));
}

function addDays(startDate: string, days: number) {
    const date = new Date(startDate); // 'YYYY-MM-DD' parses as UTC
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

// Due date = date received by supplier (PO date until received) + delivery term, in calendar days.
function deliveryFromPo(po: PoNumberOption) {
    const received = toDateInputValue(po.po_received_date);
    const savedDue = toDateInputValue(po.due_date);
    const hasTerm = po.delivery_term !== null && po.delivery_term !== undefined && po.delivery_term !== '';

    let term = hasTerm ? Number(po.delivery_term) : NaN;
    if (Number.isNaN(term) && received && savedDue) term = daysBetween(received, savedDue);

    const base = received || toDateInputValue(po.po_date);
    const due = savedDue || (base && !Number.isNaN(term) ? addDays(base, term) : '');

    return {
        date_received_by_supplier: received,
        delivery_term: Number.isNaN(term) ? '' : String(term),
        due_date: due,
    };
}

function toFormData(poLetter: PoLetterRecord | null) {
    if (!poLetter) return emptyForm;
    return {
        reference_no: poLetter.reference_no ?? '',
        supplier_id: poLetter.supplier_id === null || poLetter.supplier_id === undefined ? '' : String(poLetter.supplier_id),
        po_number: poLetter.po_number ?? '',
        po_date: toDateInputValue(poLetter.po_date),
        date_received_by_supplier: toDateInputValue(poLetter.date_received_by_supplier),
        delivery_term: poLetter.delivery_term === null || poLetter.delivery_term === undefined ? '' : String(poLetter.delivery_term),
        due_date: toDateInputValue(poLetter.due_date),
        office_end_user: poLetter.office_end_user ?? '',
        type_of_letter: poLetter.type_of_letter ?? '',
        waived_amount: poLetter.waived_amount === null || poLetter.waived_amount === undefined ? '' : String(poLetter.waived_amount),
        cancelled_amount: poLetter.cancelled_amount === null || poLetter.cancelled_amount === undefined ? '' : String(poLetter.cancelled_amount),
        date_received_by_smu: toDateInputValue(poLetter.date_received_by_smu),
        date_forwarded_to_ovpad: toDateInputValue(poLetter.date_forwarded_to_ovpad),
        received_by: poLetter.received_by ?? '',
        status_of_the_letter: poLetter.status_of_the_letter ?? '',
        date_forwarded_to_end_user: toDateInputValue(poLetter.date_forwarded_to_end_user),
        remarks: poLetter.remarks ?? '',
    };
}

function formatBytes(bytes: number) {
    const kb = bytes / 1024;
    return kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb.toFixed(0)} KB`;
}

function formatAmount(value: string | number | null | undefined) {
    if (value === null || value === undefined || value === '') return '—';
    return Number(value).toLocaleString('en-PH', {
        style: 'currency',
        currency: 'PHP',
    });
}

function amountInCents(value: string | number | null | undefined) {
    const amount = Number(value ?? 0);
    return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

let fileIdCounter = 0;
function generateFileId() {
    fileIdCounter += 1;
    return `file-${Date.now()}-${fileIdCounter}`;
}

interface StagedFile {
    id: string;
    file: File;
    previewUrl: string | null;
}

interface PreviewTarget {
    name: string;
    url: string;
}

export default function PoLetterEditForm({ open, onOpenChange, poLetter, suppliers, poNumbers }: Props) {

    const [refreshingField, setRefreshingField] = useState<string | null>(null);

    const handleRefreshData = (field: string) => {
        setRefreshingField(field);
        router.reload({
            only: ['poNumbers'],
            onFinish: () => setRefreshingField(null),
        });
    };
    const [data, setData] = useState(emptyForm);
    const { auth } = usePage<any>().props;
    const currentUserName: string = auth?.user?.name ?? '';
    const [errors, setErrors] = useState<Record<string, string>>({});
    const setError = (field: string, message: string) => setErrors((prev) => ({ ...prev, [field]: message }));
    const clearErrors = (field: string) => setErrors((prev) => { const next = { ...prev }; delete next[field]; return next; });
    const { handleBlur, handleChange: handleValidationChange } = useNativeValidation(errors, setError, clearErrors);
    const [processing, setProcessing] = useState(false);

    const [existingAttachments, setExistingAttachments] = useState<Attachment[]>([]);
    const [deletedAttachmentIds, setDeletedAttachmentIds] = useState<number[]>([]);
    const [newFiles, setNewFiles] = useState<StagedFile[]>([]);
    const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) {
            const form = toFormData(poLetter);
            const po = poNumbers.find((item) => item.po_number === form.po_number);
            const delivery = po ? deliveryFromPo(po) : null;
            setData({
                ...form,
                date_received_by_supplier: delivery?.date_received_by_supplier || form.date_received_by_supplier,
                delivery_term: delivery?.delivery_term || form.delivery_term,
                due_date: delivery?.due_date || form.due_date,
                received_by: currentUserName,
            });
            setErrors({});
            newFiles.forEach((f) => {
                if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
            });
            setExistingAttachments(poLetter?.attachments ?? []);
            setDeletedAttachmentIds([]);
            setNewFiles([]);
            setPreviewTarget(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, poLetter]);

    useEffect(() => {
        return () => {
            newFiles.forEach((f) => {
                if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
            });
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const supplierName = (() => {
        const supplier = suppliers.find((s) => String(s.supplier_id) === data.supplier_id);
        return supplier?.supplier_name ?? '';
    })();

    const selectedPo = poNumbers.find((po) => po.po_number === data.po_number);
    const liveRemainingBalanceCents = Math.max(
        0,
        amountInCents(selectedPo?.total_amount_po) -
            amountInCents(selectedPo?.total_amount_delivered),
    );
    const isOriginalTypeAndPo =
        data.po_number === poLetter?.po_number &&
        data.type_of_letter === poLetter?.type_of_letter;
    const storedBalance =
        data.type_of_letter === 'WAIVER'
            ? poLetter?.waiver_balance
            : data.type_of_letter === 'CANCELLATION'
              ? poLetter?.cancellation_balance
              : null;
    const remainingBalanceCents =
        isOriginalTypeAndPo && storedBalance !== null && storedBalance !== undefined
            ? amountInCents(storedBalance)
            : liveRemainingBalanceCents;
    const remainingBalance = remainingBalanceCents / 100;
    const waivedAmountError =
        errors.waived_amount ??
        (data.type_of_letter === 'WAIVER' &&
        amountInCents(data.waived_amount) > remainingBalanceCents
            ? `Waived amount cannot exceed the remaining balance (${formatAmount(remainingBalance)}).`
            : undefined);
    const cancelledAmountError =
        errors.cancelled_amount ??
        (data.type_of_letter === 'CANCELLATION' &&
        amountInCents(data.cancelled_amount) > remainingBalanceCents
            ? `Cancelled amount cannot exceed the remaining balance (${formatAmount(remainingBalance)}).`
            : undefined);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (name: string) => (value: string) => {
        if (errors[name]) clearErrors(name);
        if (name === 'po_number') {
            if (errors.office_end_user) clearErrors('office_end_user');
            const chosenPo = poNumbers.find((item) => item.po_number === value) ?? null;

            const supplierId =
                chosenPo?.supplier_id === null || chosenPo?.supplier_id === undefined
                    ? ''
                    : String(chosenPo.supplier_id);

            setData({
                ...data,
                po_number: value,
                po_date: toDateInputValue(chosenPo?.po_date ?? null),
                supplier_id: supplierId,
                ...(chosenPo
                    ? deliveryFromPo(chosenPo)
                    : { date_received_by_supplier: '', delivery_term: '', due_date: '' }),
                office_end_user: chosenPo?.end_user ?? '',
            });

            return;
        }

        setData({
            ...data,
            [name]: value,
        });
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;
        const added = Array.from(e.target.files).map((file) => ({
            file,
            id: generateFileId(),
            previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
        }));
        setNewFiles((prev) => [...prev, ...added]);
        e.target.value = '';
    };

    const removeNewFile = (id: string) => {
        setNewFiles((prev) => {
            const target = prev.find((f) => f.id === id);
            if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((f) => f.id !== id);
        });
    };

    const removeExistingAttachment = (id: number) => {
        setExistingAttachments((prev) => prev.filter((a) => a.id !== id));
        setDeletedAttachmentIds((prev) => [...prev, id]);
    };

    const openNewFilePreview = (staged: StagedFile) => {
        const type = getFileType(staged.file.name);
        if (type === 'image' && staged.previewUrl) {
            setPreviewTarget({ name: staged.file.name, url: staged.previewUrl });
        } else if (staged.previewUrl) {
            window.open(staged.previewUrl, '_blank', 'noopener,noreferrer');
        } else {
            const url = URL.createObjectURL(staged.file);
            window.open(url, '_blank', 'noopener,noreferrer');
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        }
    };

    const openExistingAttachmentPreview = (att: Attachment) => {
        const type = getFileType(att.original_name);
        if (type === 'image') {
            setPreviewTarget({ name: att.original_name, url: att.url });
        } else {
            window.open(att.url, '_blank', 'noopener,noreferrer');
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!poLetter) return;

        setProcessing(true);

        const payload = {
            ...data,
            delivery_term: Number(data.delivery_term) || 0,
            deleted_attachment_ids: deletedAttachmentIds,
        };

        router.put(
            `/po-letter-monitoring/${encodeURIComponent(String(poLetter.id))}`,
            payload,
            {
                onSuccess: () => {
                    if (newFiles.length > 0) {
                        const formData = new FormData();
                        newFiles.forEach(({ file }) => formData.append('files[]', file));
                        router.post(
                            `/po-letter-monitoring/${poLetter.id}/attachments`,
                            formData,
                            {
                                forceFormData: true,
                                onFinish: () => {
                                    onOpenChange(false);
                                    setErrors({});
                                    newFiles.forEach((f) => {
                                        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
                                    });
                                    setNewFiles([]);
                                    setDeletedAttachmentIds([]);
                                },
                            }
                        );
                    } else {
                        onOpenChange(false);
                        setErrors({});
                        setDeletedAttachmentIds([]);
                    }
                },
                onError: (errors) => setErrors(errors),
                onFinish: () => setProcessing(false),
            }
        );
    };

    return (
        <>
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[95vw] max-h-[95vh] overflow-hidden p-0" style={{ maxWidth: '900px' }}>
                <ScrollArea className="max-h-[95vh] w-full">
                    <div className="p-6">
                <DialogHeader>
                    <DialogTitle>Edit PO Letter Record — {poLetter?.id}, {poLetter?.po_number}</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} onBlur={handleBlur} onChange={handleValidationChange} noValidate className="mt-6 space-y-8">
                    {/* Section: Basic Details */}
                    <div>
                        <h3 className={sectionTitleClass}>Basic Details</h3>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <Field
                                label="Reference No."
                                name="reference_no"
                                value={data.reference_no}
                                onChange={handleChange}
                                error={errors.reference_no}
                            />

                            <LockedField
                                label="Supplier"
                                value={supplierName}
                                error={errors.supplier_id}
                                placeholder="Auto-filled from PO Number"
                            />

                        <SearchableSelect
                            label="PO Number"
                            required
                            value={data.po_number}
                            onChange={handleSelectChange('po_number')}
                            error={errors.po_number}
                            placeholder="Search PO Number..."
                            options={poNumbers.map((po) => ({
                                value: po.po_number,
                                label: po.po_number,
                            }))}
                            onRefresh={() => handleRefreshData('poNumbers')}
                            isRefreshing={refreshingField === 'poNumbers'}
                        />

                            <DatePicker
                                label="PO Date"
                                required
                                value={data.po_date}
                                onChange={handleSelectChange('po_date')}
                                error={errors.po_date}
                            />
                        </div>
                    </div>

                    {/* Section: Delivery Details */}
                    <div>
                        <h3 className={sectionTitleClass}>Delivery Details</h3>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <LockedField
                                label="Date Received by Supplier"
                                value={data.date_received_by_supplier}
                                error={errors.date_received_by_supplier}
                                placeholder="Auto-filled from PO Number"
                            />

                            <LockedField
                                label="Delivery Term (days)"
                                value={data.delivery_term}
                                error={errors.delivery_term}
                                placeholder="Auto-calculated from PO dates"
                            />

                            <LockedField
                                label="Due Date"
                                value={data.due_date}
                                error={errors.due_date}
                                placeholder="Auto-filled from PO Number"
                            />

                            <LockedField
                                label="Office End User"
                                value={data.office_end_user}
                                error={errors.office_end_user}
                                placeholder="Auto-filled from PO Number"
                            />

                            <SelectField
                                label="Type of Letter"
                                required
                                value={data.type_of_letter}
                                onChange={handleSelectChange('type_of_letter')}
                                error={errors.type_of_letter}
                                placeholder="Select type"
                                options={TYPE_OPTIONS}
                            />
                        </div>
                    </div>

                    {(data.type_of_letter === 'WAIVER' || data.type_of_letter === 'CANCELLATION') && (
                        <div>
                            <h3 className={sectionTitleClass}>Letter Amounts</h3>
                            <div className="grid gap-4 md:grid-cols-2">
                                {data.type_of_letter === 'WAIVER' && (
                                    <>
                                        <LockedField
                                            label="Waiver Balance"
                                            value={formatAmount(remainingBalance)}
                                        />
                                        <div>
                                            <label className={labelClass} htmlFor="waived_amount">
                                                Waived Amount
                                            </label>
                                            <Input
                                                id="waived_amount"
                                                name="waived_amount"
                                                type="number"
                                                min="0"
                                                max={remainingBalance}
                                                step="0.01"
                                                value={data.waived_amount}
                                                onChange={(event) => {
                                                    const raw = event.target.value;
                                                    const value =
                                                        raw !== '' && amountInCents(raw) > remainingBalanceCents
                                                            ? remainingBalance.toFixed(2)
                                                            : raw;
                                                    setData((prev) => ({ ...prev, waived_amount: value }));
                                                    clearErrors('waived_amount');
                                                }}
                                                className={cn(waivedAmountError && 'border-red-500')}
                                                aria-invalid={Boolean(waivedAmountError)}
                                            />
                                            {waivedAmountError && (
                                                <p className="mt-1 text-[11px] text-red-500 font-medium">
                                                    {waivedAmountError}
                                                </p>
                                            )}
                                        </div>
                                    </>
                                )}
                                {data.type_of_letter === 'CANCELLATION' && (
                                    <>
                                        <LockedField
                                            label="Cancellation Balance"
                                            value={formatAmount(remainingBalance)}
                                        />
                                        <div>
                                            <label className={labelClass} htmlFor="cancelled_amount">
                                                Cancelled Amount
                                            </label>
                                            <Input
                                                id="cancelled_amount"
                                                name="cancelled_amount"
                                                type="number"
                                                min="0"
                                                max={remainingBalance}
                                                step="0.01"
                                                value={data.cancelled_amount}
                                                onChange={(event) => {
                                                    const raw = event.target.value;
                                                    const value =
                                                        raw !== '' && amountInCents(raw) > remainingBalanceCents
                                                            ? remainingBalance.toFixed(2)
                                                            : raw;
                                                    setData((prev) => ({ ...prev, cancelled_amount: value }));
                                                    clearErrors('cancelled_amount');
                                                }}
                                                className={cn(cancelledAmountError && 'border-red-500')}
                                                aria-invalid={Boolean(cancelledAmountError)}
                                            />
                                            {cancelledAmountError && (
                                                <p className="mt-1 text-[11px] text-red-500 font-medium">
                                                    {cancelledAmountError}
                                                </p>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Section: Routing & Status */}
                    <div>
                        <h3 className={sectionTitleClass}>Routing & Status</h3>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <DatePicker
                                label="Date Received by SMU"
                                value={data.date_received_by_smu}
                                onChange={handleSelectChange('date_received_by_smu')}
                                error={errors.date_received_by_smu}
                            />

                            <DatePicker
                                label="Date Forwarded to OVPAD"
                                value={data.date_forwarded_to_ovpad}
                                onChange={handleSelectChange('date_forwarded_to_ovpad')}
                                error={errors.date_forwarded_to_ovpad}
                            />

                            <LockedField
                                label="Received By"
                                value={data.received_by}
                                error={errors.received_by}
                            />

                            <SelectField
                                label="Status of the Letter"
                                required
                                value={data.status_of_the_letter}
                                onChange={handleSelectChange('status_of_the_letter')}
                                error={errors.status_of_the_letter}
                                placeholder="Select status"
                                options={STATUS_OPTIONS}
                            />

                            <DatePicker
                                label="Date Forwarded to End User"
                                value={data.date_forwarded_to_end_user}
                                onChange={handleSelectChange('date_forwarded_to_end_user')}
                                error={errors.date_forwarded_to_end_user}
                            />

                            <div className="md:col-span-2">
                                <Field
                                    label="Remarks"
                                    name="remarks"
                                    value={data.remarks}
                                    onChange={handleChange}
                                    error={errors.remarks}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section: Attachments */}
                    <div>
                        <h3 className={sectionTitleClass}>Attachments</h3>
                        <div className="md:col-span-2">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-input px-3 py-4 text-sm text-muted-foreground hover:bg-muted/40"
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

                            {/* Existing Attachments */}
                            {existingAttachments.length > 0 && (
                                <div className="mt-3">
                                    <p className="text-xs font-medium text-muted-foreground mb-2">Existing Files</p>
                                    <ScrollArea className="max-h-[180px]">
                                        <div className="space-y-1.5">
                                            {existingAttachments.map((att) => {
                                                const type = getFileType(att.original_name);
                                                return (
                                                <div
                                                    key={att.id}
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() => openExistingAttachmentPreview(att)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            openExistingAttachmentPreview(att);
                                                        }
                                                    }}
                                                    className="flex items-center gap-2 rounded-md border px-2 py-1.5 hover:bg-muted/50 transition-colors cursor-pointer sm:gap-2.5 sm:px-2.5"
                                                >
                                                    <div className="h-7 w-7 shrink-0 rounded border bg-muted flex items-center justify-center overflow-hidden sm:h-8 sm:w-8">
                                                        {type === 'image' ? (
                                                            <img
                                                                src={att.url}
                                                                alt={att.original_name}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        ) : (
                                                            <FileIcon type={type} />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-xs sm:text-sm">{att.original_name}</p>
                                                        {att.file_size !== undefined && (
                                                            <p className="hidden text-[11px] text-muted-foreground sm:block">{formatBytes(att.file_size)}</p>
                                                        )}
                                                    </div>
                                                    <Badge variant="outline" className="hidden text-[10px] h-5 sm:inline-flex">
                                                        {getExtension(att.original_name).toUpperCase()}
                                                    </Badge>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-6 w-6 shrink-0 text-red-500 hover:text-red-600 sm:h-7 sm:w-7"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            removeExistingAttachment(att.id);
                                                        }}
                                                        title="Remove/Archive"
                                                    >
                                                        <Archive className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                                );
                                            })}
                                        </div>
                                    </ScrollArea>
                                </div>
                            )}

                            {/* New Files */}
                            {newFiles.length > 0 && (
                                <div className="mt-3">
                                    <p className="text-xs font-medium text-muted-foreground mb-2">New Files</p>
                                    <ul className="divide-y divide-border rounded-md border border-border">
                                        {newFiles.map((staged) => {
                                            const { id, file } = staged;
                                            const type = getFileType(file.name);
                                            return (
                                                <li key={id}>
                                                    <button
                                                        type="button"
                                                        onClick={() => openNewFilePreview(staged)}
                                                        className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/50 transition-colors cursor-pointer"
                                                    >
                                                        <div className="h-9 w-9 shrink-0 rounded border bg-muted flex items-center justify-center overflow-hidden">
                                                            {staged.previewUrl ? (
                                                                <img
                                                                    src={staged.previewUrl}
                                                                    alt={file.name}
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            ) : (
                                                                <FileIcon type={type} />
                                                            )}
                                                        </div>
                                                        <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
                                                        <span className="shrink-0 text-xs text-muted-foreground">
                                                            {formatBytes(file.size)}
                                                        </span>
                                                        <span
                                                            role="button"
                                                            tabIndex={0}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeNewFile(id);
                                                            }}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter' || e.key === ' ') {
                                                                    e.stopPropagation();
                                                                    removeNewFile(id);
                                                                }
                                                            }}
                                                            className="shrink-0 text-red-600 hover:text-red-800"
                                                            title="Remove/Archive"
                                                        >
                                                            <X className="size-4" />
                                                        </span>
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="mt-8 flex justify-end gap-3">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={processing} style={{ backgroundColor: '#370001' }}>
                            {processing ? 'Saving...' : 'Update Data'}
                        </Button>
                    </div>
                </form>
            </div>
                </ScrollArea>
            </DialogContent>
        </Dialog>

        {/* Image Lightbox — new and existing attachments */}
        <Dialog open={!!previewTarget} onOpenChange={(o) => !o && setPreviewTarget(null)}>
            <DialogContent className="w-[95vw] p-0 overflow-hidden" style={{ maxWidth: '900px' }}>
                <div className="flex items-center justify-between px-4 py-3 border-b">
                    <p className="text-sm font-medium truncate pr-4">
                        {previewTarget?.name}
                    </p>
                    <Button variant="ghost" size="icon" className="h-7 w-7 mr-6" asChild>
                        <a
                            href={previewTarget?.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open in new tab"
                        >
                            <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                    </Button>
                </div>
                <div className="flex items-center justify-center bg-muted/30 p-4 max-h-[80vh] overflow-auto">
                    {previewTarget && (
                        <img
                            src={previewTarget.url}
                            alt={previewTarget.name}
                            className="max-w-full max-h-[75vh] object-contain rounded"
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
        </>
    );
}