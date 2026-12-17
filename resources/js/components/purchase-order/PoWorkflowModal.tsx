import { router, usePage } from '@inertiajs/react';
import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from '@/lib/utils';
import DatePicker from '@/components/date-picker';
import { Plus, Trash2, Mail, Phone, Lock, X, Check, ChevronsUpDown, FileSpreadsheet, Info, AlertTriangle, ExternalLink, Maximize2, Minimize2, CheckCircle2, Bell } from 'lucide-react';
import { getTodayDateString } from '@/lib/date';
import { auditLogsHighlight } from '@/pages/audit-logs/auditLogsHighlight';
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
import axios from 'axios';
import {
    ItemDescriptionBadge,
    OperationalImpactBadge,
    DEFAULT_ITEM_DESCRIPTIONS,
    OPERATIONAL_IMPACT_OPTIONS,
} from '@/components/purchase-order/po-badges';
import { useNativeValidation } from '@/hooks/useNativeValidation';
import { PATTERNS, MESSAGES } from '@/lib/validation';
import { NotificationCard } from '@/components/office-notification-card';
import PoAttachmentsField, { type PoAttachment, type StagedFile } from '@/components/purchase-order/po-attachments-field';

// Utility functions
type InspectionGroup = {
    iar_number: string;
    inspectors: string[];
    inspection_dates: string[];
};

const createInspectionGroup = (): InspectionGroup => ({
    iar_number: '',
    inspectors: [''],
    inspection_dates: [''],
});

function groupInspectionEntries(entries: any[] | undefined): InspectionGroup[] {
    if (!entries || entries.length === 0) {
        return [createInspectionGroup()];
    }

    const grouped = new Map<string, { inspectors: Set<string>; dates: Set<string> }>();

    entries.forEach(entry => {
        const iar = entry.iar_number || '';
        if (!grouped.has(iar)) {
            grouped.set(iar, { inspectors: new Set(), dates: new Set() });
        }
        const g = grouped.get(iar)!;
        if (entry.inspected_by) g.inspectors.add(entry.inspected_by);
        if (entry.inspection_date) g.dates.add(toDateInputValue(entry.inspection_date));
    });

    const result: InspectionGroup[] = [];
    grouped.forEach((data, iar) => {
        result.push({
            iar_number: iar,
            inspectors: data.inspectors.size > 0 ? Array.from(data.inspectors) : [''],
            inspection_dates: data.dates.size > 0 ? Array.from(data.dates) : [''],
        });
    });

    return result.length > 0 ? result : [createInspectionGroup()];
}

function toDateInputValue(value: string | null): string {
    if (!value) return '';
    try {
        const date = new Date(value);
        if (isNaN(date.getTime())) return '';
        return date.toISOString().split('T')[0];
    } catch (e) {
        return '';
    }
}

// Red box around any field that failed validation.
const INVALID_BOX = 'rounded-md bg-red-500/5 p-2 ring-2 ring-red-500';

interface FieldProps {
    label: string;
    name: string;
    value?: any;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    error?: string;
    type?: string;
    placeholder?: string;
    required?: boolean;
    readOnly?: boolean;
    pattern?: string;
    title?: string;
    disabled?: boolean;
}

function Field({
    label,
    name,
    value,
    onChange,
    error,
    type = 'text',
    placeholder,
    required,
    readOnly,
    pattern,
    title,
    disabled,
}: FieldProps) {
    const isTodayValue = type === 'date' && Boolean(value) && value === getTodayDateString();

    return (
        <div className={cn('space-y-1', error && INVALID_BOX)} data-invalid={error ? true : undefined}>
            <div className="flex items-center justify-between">
                <label className={cn('text-sm font-medium flex items-center gap-1.5', error ? 'text-red-600' : 'text-foreground')} htmlFor={name}>
                    <span>{label}</span> {required && <span className="text-red-500">*</span>}
                    {isTodayValue && (
                        <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700">
                            Today
                        </span>
                    )}
                </label>
            </div>
            {type === 'date' ? (
                <DatePicker
                    id={name}
                    name={name}
                    value={value ?? ''}
                    onChange={(date) => onChange?.({ target: { name, value: date } } as React.ChangeEvent<HTMLInputElement>)}
                    error={error}
                    required={required}
                    disabled={disabled || readOnly}
                    placeholder={placeholder}
                />
            ) : (
                <>
                    <Input
                        type={type}
                        name={name}
                        id={name}
                        value={value ?? ''}
                        onChange={onChange}
                        placeholder={placeholder}
                        required={required}
                        readOnly={readOnly}
                        disabled={disabled}
                        pattern={pattern}
                        title={title}
                        className={cn(error && 'border-red-500', readOnly && 'bg-muted text-muted-foreground cursor-not-allowed')}
                    />
                    {error && <p className="mt-1 text-[11px] font-medium text-red-500">{error}</p>}
                </>
            )}
        </div>
    );
}

function SelectField({ label, value, onChange, error, options, placeholder, renderOption, renderTrigger }: any) {
    const selectedOpt = options?.find((o: any) => o.value === value);

    return (
        <div className={cn('space-y-1', error && INVALID_BOX)} data-invalid={error ? true : undefined}>
            <label className={cn('text-sm font-medium', error ? 'text-red-600' : 'text-foreground')}>{label}</label>
            <Select value={value || ''} onValueChange={onChange}>
                <SelectTrigger className={cn("w-full h-9", error && 'border-red-500')}>
                    {renderTrigger ? (
                        renderTrigger(selectedOpt)
                    ) : (
                        <SelectValue placeholder={placeholder} />
                    )}
                </SelectTrigger>
                <SelectContent>
                    {options?.map((opt: any) => (
                        <SelectItem key={opt.value} value={opt.value}>
                            {renderOption ? renderOption(opt) : opt.label}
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
    onAddNew?: (query: string) => void;
    addNewLabel?: string;
    renderOption?: (opt: { value: string; label: string }) => React.ReactNode;
    renderTrigger?: (selectedOpt?: { value: string; label: string }) => React.ReactNode;
}

function SearchableSelect({
    label,
    value,
    onChange,
    error,
    required = false,
    placeholder = 'Search...',
    options,
    onAddNew,
    addNewLabel = 'new item',
    renderOption,
    renderTrigger,
}: SearchableSelectProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');

    const selectedOpt = options.find((o) => o.value === value);

    const trimmedQuery = query.trim();
    const hasExactMatch = options.some(
        (o) => o.label.trim().toLowerCase() === trimmedQuery.toLowerCase()
    );
    const showAddNew = !!onAddNew && !hasExactMatch && trimmedQuery.length > 0;

    return (
        <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">
                {label} {required && <span className="text-red-500">*</span>}
            </label>

            <Popover open={open} onOpenChange={setOpen} modal={true}>
                <PopoverTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        className={cn(
                            'w-full justify-between font-normal h-9',
                            !selectedOpt && !value && 'text-muted-foreground',
                            error && 'border-red-500'
                        )}
                    >
                        {selectedOpt || value ? (
                            renderTrigger ? (
                                renderTrigger(selectedOpt ?? { value, label: value })
                            ) : (
                                selectedOpt?.label || value
                            )
                        ) : (
                            <span className="text-muted-foreground">{placeholder}</span>
                        )}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>

                <PopoverContent className="p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
                    <Command>
                        <CommandInput
                            placeholder={placeholder}
                            value={query}
                            onValueChange={setQuery}
                        />
                        <CommandList style={{ maxHeight: '200px', overflowY: 'auto' }}>
                            <CommandEmpty>
                                <p className="px-2 py-3 text-center text-sm text-muted-foreground">
                                    No item found.
                                </p>
                            </CommandEmpty>

                            {showAddNew && (
                                <CommandGroup>
                                    <CommandItem
                                        value={`__add_new__${trimmedQuery}`}
                                        onSelect={() => {
                                            onAddNew(trimmedQuery);
                                            setOpen(false);
                                            setQuery('');
                                        }}
                                        className="text-primary font-medium cursor-pointer"
                                    >
                                        <Plus className="mr-2 h-4 w-4" />
                                        {`Add "${trimmedQuery}" as ${addNewLabel}`}
                                    </CommandItem>
                                </CommandGroup>
                            )}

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
                                        {renderOption ? renderOption(opt) : opt.label}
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

const STEPS = [
    'PO From VPAD',
    'End User',
    'For COA Stamp',
    'Inspection Flow',
    'For Release',
    'Disbursement Voucher',
    'Forwarded to Finance'
];

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    purchaseOrder: any | null;
    itemDescriptions?: string[];
    operationalImpacts?: (string | { value: string; label: string; [key: string]: any })[] | readonly any[];
}

interface DeliveryDocument {
    id: number;
    delivery_id: string;
    document_type: 'delivery_receipt' | 'invoice';
    document_number: string;
    document_date: string;
}

function DeliveryDocumentList({ title, documents }: { title: string; documents: DeliveryDocument[] }) {
    return (
        <div className="space-y-2">
            <h4 className="text-sm font-medium">{title}</h4>
            {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">None recorded.</p>
            ) : (
                <div className="space-y-2">
                    {documents.map((document) => (
                        <div key={document.id} className="rounded-md border bg-background px-3 py-2">
                            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                                <span className="font-medium">{document.document_number}</span>
                                <span className="text-muted-foreground">{document.document_date}</span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">Delivery {document.delivery_id}</p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

interface PropertyReceipt {
    type: string;
    number: string;
    ris_number: string;
}

// Records saved before manual entry only have the flat PAR/ICS and RIS values.
function toPropertyReceipts(po: any): PropertyReceipt[] {
    if (Array.isArray(po.property_receipts)) {
        return po.property_receipts.map((row: any) => ({
            type: row.type ?? '',
            number: row.number ?? '',
            ris_number: row.ris_number ?? '',
        }));
    }
    if (!po.par_ics_number && !po.ris_number) return [];

    const number: string = po.par_ics_number || '';
    return [{ type: /^(ICS|PAR)/i.exec(number)?.[1].toUpperCase() ?? '', number, ris_number: po.ris_number || '' }];
}

export default function PoWorkflowModal({
    open,
    onOpenChange,
    purchaseOrder,
    itemDescriptions = [],
    operationalImpacts = OPERATIONAL_IMPACT_OPTIONS,
}: Props) {
    const { auth } = usePage<any>().props;
    const isAdmin = auth?.user?.role === 'admin';
    const isStaff = auth?.user?.role === 'staff';

    const [data, setData] = useState<any>({});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const setError = (field: string, message: string) => setErrors((prev) => ({ ...prev, [field]: message }));
    const clearErrors = (field: string) => setErrors((prev) => { const next = { ...prev }; delete next[field]; return next; });
    const { handleBlur, handleChange: handleValidationChange } = useNativeValidation(errors, setError, clearErrors);
    const [processing, setProcessing] = useState(false);
    const [showNotifyError, setShowNotifyError] = useState(false);
    const [focusRequest, setFocusRequest] = useState(0);
    const formRef = useRef<HTMLFormElement>(null);
    const focusFirstInvalid = () => setFocusRequest((n) => n + 1);

    // Runs after render, so the highlighted field (even on another tab) already exists.
    useEffect(() => {
        if (!focusRequest) return;
        const timer = setTimeout(() => {
            const target = formRef.current?.querySelector<HTMLElement>('[data-invalid="true"]');
            target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, button')?.focus({ preventScroll: true });
        }, 50);
        return () => clearTimeout(timer);
    }, [focusRequest]);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [activeTab, setActiveTab] = useState('PO From VPAD');
    const [notifiedSteps, setNotifiedSteps] = useState<Record<string, boolean>>({});
    const [dvTemplate, setDvTemplate] = useState<string>('ld_only');
    const [ldAmount, setLdAmount] = useState<string>('');
    const [ldError, setLdError] = useState<string | null>(null);
    const [retentionAmount, setRetentionAmount] = useState<string>('');
    const [retentionError, setRetentionError] = useState<string | null>(null);
    const [hasDeliveryRecord, setHasDeliveryRecord] = useState<boolean>(() =>
        Boolean(purchaseOrder?.has_delivery_record ?? (purchaseOrder?.deliveries && purchaseOrder.deliveries.length > 0))
    );
    const [deliveryDocuments, setDeliveryDocuments] = useState<DeliveryDocument[]>([]);
    const [deliveryAttachments, setDeliveryAttachments] = useState<
        { id: number; delivery_id: string; original_name: string; file_size?: number; url: string }[]
    >([]);
    const [deliveryInspectionEntries, setDeliveryInspectionEntries] = useState<any[]>([]);
    const [deliveryDocumentsLoading, setDeliveryDocumentsLoading] = useState(false);
    const [deliveryDocumentsError, setDeliveryDocumentsError] = useState<string | null>(null);
    const [releaseNotices, setReleaseNotices] = useState<Array<{ date: string; method: string; contact: string; created_at?: string }>>([]);
    const [releaseMethod, setReleaseMethod] = useState<'email' | 'phone'>('email');
    const [releaseNoticeDate, setReleaseNoticeDate] = useState<string>(getTodayDateString());
    const [releaseContact, setReleaseContact] = useState<string>('');
    const [releaseReminderOpen, setReleaseReminderOpen] = useState(false);
    const [newFiles, setNewFiles] = useState<StagedFile[]>([]);
    const [deletedAttachmentIds, setDeletedAttachmentIds] = useState<number[]>([]);

    const poTotal = Number(purchaseOrder?.total_amount_po ?? 0);

    const isLdInputted = ldAmount !== null && ldAmount !== undefined && ldAmount.trim() !== '';
    const isLdValid = isLdInputted && !isNaN(Number(ldAmount)) && Number(ldAmount) >= 0 && Number(ldAmount) <= poTotal && !ldError;

    const isRetentionInputted = retentionAmount !== null && retentionAmount !== undefined && retentionAmount.trim() !== '';
    const isRetentionValid = !isRetentionInputted || (!isNaN(Number(retentionAmount)) && Number(retentionAmount) >= 0 && Number(retentionAmount) <= poTotal && !retentionError);

    const isDateCompletedFilled = Boolean(data.date_completed) || Boolean(purchaseOrder?.date_completed);
    const isDvAccessible = hasDeliveryRecord;

    const canExport = isDvAccessible && (dvTemplate === 'neither'
        ? isDateCompletedFilled
        : (dvTemplate === 'retention_only'
            ? (isRetentionValid && isDateCompletedFilled)
            : (isLdValid && isDateCompletedFilled)));

    const validateLdAmount = (val: string): boolean => {
        if (!val || val.trim() === '') {
            setLdError(null);
            return false;
        }
        const num = Number(val);
        if (isNaN(num)) {
            setLdError('LD amount must be a valid number.');
            return false;
        }
        if (num < 0) {
            setLdError('LD amount cannot be negative.');
            return false;
        }
        if (num > poTotal) {
            setLdError(`LD amount cannot exceed PO amount (₱${poTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`);
            return false;
        }
        setLdError(null);
        return true;
    };

    const handleLdChange = (val: string) => {
        setLdAmount(val);
        clearErrors('ld_amount');
        setData((prev: any) => ({ ...prev, ld_amount: val }));
        if (val.trim() === '') {
            setLdError(null);
        } else {
            validateLdAmount(val);
        }
    };

    const validateRetentionAmount = (val: string): boolean => {
        if (!val || val.trim() === '') {
            setRetentionError(null);
            return false;
        }
        const num = Number(val);
        if (isNaN(num)) {
            setRetentionError('Retention amount must be a valid number.');
            return false;
        }
        if (num < 0) {
            setRetentionError('Retention amount cannot be negative.');
            return false;
        }
        if (num > poTotal) {
            setRetentionError(`Retention amount cannot exceed PO amount (₱${poTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`);
            return false;
        }
        setRetentionError(null);
        return true;
    };

    const handleRetentionChange = (val: string) => {
        setRetentionAmount(val);
        clearErrors('retention_amount');
        setData((prev: any) => ({ ...prev, retention_amount: val }));
        if (val.trim() === '') {
            setRetentionError(null);
        } else {
            validateRetentionAmount(val);
        }
    };

    const handleTemplateChange = (template: string) => {
        setDvTemplate(template);
        clearErrors('dv_template');
        clearErrors('ld_amount');
        clearErrors('retention_amount');
        setData((prev: any) => ({ ...prev, dv_template: template }));
        if ((template === 'retention_only' || template === 'ld_and_retention') && retentionAmount.trim() === '' && poTotal > 0) {
            const onePercent = (poTotal * 0.01).toFixed(2);
            setRetentionAmount(onePercent);
            setData((prev: any) => ({ ...prev, retention_amount: onePercent }));
        }
    };

    const handleExportDv = async () => {
        if (!purchaseOrder?.po_number) return;
        if (!hasDeliveryRecord) {
            alert('Disbursement Voucher export restricted: No matching Delivery Monitoring record was found for this Purchase Order.');
            return;
        }

        try {
            const check = await axios.get(`/purchase-orders/${encodeURIComponent(purchaseOrder.po_number)}/dv-eligibility`);
            if (!check.data?.eligible) {
                if (check.data?.has_delivery === false) {
                    setHasDeliveryRecord(false);
                }
                alert(check.data?.message || 'Disbursement Voucher export restricted: A Delivery Monitoring record is required.');
                return;
            }
        } catch (e) {
            // Proceed to backend endpoint where authoritative verification will occur
        }

        if (dvTemplate === 'ld_only') {
            if (!isLdInputted) {
                setLdError('Please enter an LD amount.');
                return;
            }
            if (!validateLdAmount(ldAmount)) {
                return;
            }
        } else if (dvTemplate === 'retention_only') {
            if (retentionAmount.trim() !== '' && !validateRetentionAmount(retentionAmount)) {
                return;
            }
        }
        const params = new URLSearchParams();
        params.append('template', dvTemplate);
        if (dvTemplate === 'ld_only') {
            const effectiveLd = ldAmount.trim() !== '' ? ldAmount.trim() : (purchaseOrder?.ld_amount != null ? String(purchaseOrder.ld_amount) : '0');
            if (effectiveLd !== '') {
                params.append('ld_amount', effectiveLd);
            }
        }
        if (dvTemplate === 'retention_only') {
            const defaultOnePercent = poTotal > 0 ? (poTotal * 0.01).toFixed(2) : '0';
            const effectiveRetention = retentionAmount.trim() !== ''
                ? retentionAmount.trim()
                : (purchaseOrder?.retention_amount != null && String(purchaseOrder.retention_amount).trim() !== ''
                    ? String(purchaseOrder.retention_amount)
                    : defaultOnePercent);
            params.append('retention_amount', effectiveRetention);
        }
        window.location.href = `/purchase-orders/${encodeURIComponent(purchaseOrder.po_number)}/export-dv?${params.toString()}`;
    };

    const [itemDescList, setItemDescList] = useState<string[]>(() => {
        return Array.from(new Set([...DEFAULT_ITEM_DESCRIPTIONS, ...(itemDescriptions || [])]));
    });

    useEffect(() => {
        if (itemDescriptions && itemDescriptions.length > 0) {
            setItemDescList((prev) => Array.from(new Set([...prev, ...itemDescriptions])));
        }
    }, [itemDescriptions]);

    useEffect(() => {
        if (purchaseOrder?.item_description) {
            const val = purchaseOrder.item_description.trim();
            if (val && !val.includes('\n') && val.length <= 40) {
                setItemDescList((prev) => (prev.includes(val) ? prev : [...prev, val]));
            }
        }
    }, [purchaseOrder]);

    const handleAddItemDescription = async (newVal: string) => {
        const trimmed = newVal.trim();
        if (!trimmed) return;
        setData((prev: any) => ({ ...prev, item_description: trimmed }));
        setItemDescList((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
        try {
            await axios.post('/purchase-orders/item-descriptions', { name: trimmed });
        } catch (e) {
            console.error('Failed to save new item description', e);
        }
    };

    useEffect(() => {
        if (open && purchaseOrder) {
            const initialHas = Boolean(purchaseOrder.has_delivery_record ?? (purchaseOrder.deliveries && purchaseOrder.deliveries.length > 0));
            setHasDeliveryRecord(initialHas);
            if (purchaseOrder.po_number) {
                axios.get(`/purchase-orders/${encodeURIComponent(purchaseOrder.po_number)}/dv-eligibility`)
                    .then((res) => {
                        if (typeof res.data?.eligible === 'boolean') {
                            setHasDeliveryRecord(res.data.eligible);
                        }
                    })
                    .catch(() => {});
            }

            const initialNotices: Array<{ date: string; method: string; contact: string; created_at?: string }> =
                purchaseOrder.release_notices && Array.isArray(purchaseOrder.release_notices) && purchaseOrder.release_notices.length > 0
                    ? purchaseOrder.release_notices
                    : (purchaseOrder.receipt_claimed_notified_date
                        ? [{
                            date: toDateInputValue(purchaseOrder.receipt_claimed_notified_date),
                            method: (purchaseOrder.receipt_claimed_notified_via && purchaseOrder.receipt_claimed_notified_via.includes('@')) ? 'Email' : 'Phone Number',
                            contact: purchaseOrder.receipt_claimed_notified_via || '',
                            created_at: purchaseOrder.receipt_claimed_notified_date,
                        }]
                        : []);
            setReleaseNotices(initialNotices);
            setReleaseContact(purchaseOrder.receipt_claimed_notified_via || purchaseOrder.office?.email || '');
            setReleaseNoticeDate(getTodayDateString());

            setNotifiedSteps({
                'For COA Stamp': Boolean(purchaseOrder.coa_stamp_notified_date),
                'For Release': Boolean(purchaseOrder.receipt_claimed_notified_date || (initialNotices && initialNotices.length > 0)),
            });

            const initialLd = purchaseOrder.ld_amount != null ? String(purchaseOrder.ld_amount) : '';
            const rawTemplate = purchaseOrder.dv_template || '';
            const initialTemplate = (rawTemplate === 'ld_and_retention' || rawTemplate === 'both') ? 'ld_only' : rawTemplate;
            const defaultRetention = poTotal > 0 ? (poTotal * 0.01).toFixed(2) : '';
            const initialRetention = purchaseOrder.retention_amount != null && String(purchaseOrder.retention_amount).trim() !== ''
                ? String(purchaseOrder.retention_amount)
                : (initialTemplate === 'retention_only' ? defaultRetention : '');
            setLdAmount(initialLd);
            setRetentionAmount(initialRetention);
            setDvTemplate(initialTemplate || 'ld_only');
            setLdError(null);
            setRetentionError(null);

            setData({
                po_number: purchaseOrder.po_number || '',
                po_step: purchaseOrder.po_step || 'PO From VPAD',
                item_description: purchaseOrder.item_description || '',
                operational_impact: purchaseOrder.operational_impact || '',
                po_received_date: toDateInputValue(purchaseOrder.po_received_date),
                po_vpad_forwarded_by: purchaseOrder.po_vpad_forwarded_by || '',
                date_forwarded_to_end_user: toDateInputValue(purchaseOrder.date_forwarded_to_end_user) || getTodayDateString(),
                end_user_forwarded_by: purchaseOrder.end_user_forwarded_by || '',
                date_forwarded_supplier: toDateInputValue(purchaseOrder.date_forwarded_supplier),
                forwarded_by_supplier: purchaseOrder.forwarded_by_supplier || '',
                claimed_by_supplier: purchaseOrder.claimed_by_supplier || '',
                supplier_signature_date: toDateInputValue(purchaseOrder.supplier_signature_date),
                date_forwarded_coa: toDateInputValue(purchaseOrder.date_forwarded_coa) || getTodayDateString(),
                forwarded_by_coa: purchaseOrder.forwarded_by_coa || '',
                date_returned_from_coa: toDateInputValue(purchaseOrder.date_returned_from_coa),
                coa_date: toDateInputValue(purchaseOrder.coa_date),
                claim_date: toDateInputValue(purchaseOrder.claim_date),
                claimed_by_coa: purchaseOrder.claimed_by_coa || '',
                po_vpad_notified_date: toDateInputValue(purchaseOrder.po_vpad_notified_date),
                po_vpad_notified_via: purchaseOrder.po_vpad_notified_via || '',
                coa_stamp_notified_date: toDateInputValue(purchaseOrder.coa_stamp_notified_date),
                coa_stamp_notified_via: purchaseOrder.coa_stamp_notified_via || '',
                receipt_claimed_notified_date: toDateInputValue(purchaseOrder.receipt_claimed_notified_date),
                receipt_claimed_notified_via: purchaseOrder.receipt_claimed_notified_via || '',
                receipt_receiving_date: toDateInputValue(purchaseOrder.receipt_receiving_date || purchaseOrder.date_received_by_supplier) || getTodayDateString(),
                receipt_claimed_by: purchaseOrder.receipt_claimed_by || '',
                items_receiving_date: toDateInputValue(purchaseOrder.items_receiving_date),
                items_claimed_by: purchaseOrder.items_claimed_by || '',
                ld_amount: initialLd,
                retention_amount: initialRetention,
                dv_template: purchaseOrder.dv_template || initialTemplate || 'ld_only',
                workflow_remarks: purchaseOrder.workflow_remarks || '',
                par_ics_number: purchaseOrder.par_ics_number || '',
                ris_number: purchaseOrder.ris_number || '',
                property_receipts: toPropertyReceipts(purchaseOrder),
                date_completed: toDateInputValue(purchaseOrder.date_completed),
                date_forwarded_to_finance: toDateInputValue(purchaseOrder.date_forwarded_to_finance) || getTodayDateString(),
                finance_forwarded_by: purchaseOrder.finance_forwarded_by || '',
                inspection_groups: groupInspectionEntries(purchaseOrder.inspection_entries),
            });
            setDeliveryInspectionEntries(purchaseOrder.inspection_entries ?? []);
            let stepToSet = purchaseOrder.po_step === "For Supplier's Signature" 
                ? "For COA Stamp" 
                : (STEPS.includes(purchaseOrder.po_step) ? purchaseOrder.po_step : 'PO From VPAD');

            if (isStaff && purchaseOrder.locked_steps) {
                if (purchaseOrder.locked_steps[stepToSet]) {
                    const firstUnlocked = STEPS.find((s) => !purchaseOrder.locked_steps[s]);
                    if (firstUnlocked) {
                        stepToSet = firstUnlocked;
                    }
                }
            }
            setActiveTab(stepToSet);
            setNewFiles((prev) => {
                prev.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
                return [];
            });
            setDeletedAttachmentIds([]);
            setErrors({});
            setShowNotifyError(false);
            setProcessing(false);
        }
    }, [open, purchaseOrder]);

    useEffect(() => {
        if (!open || !purchaseOrder?.po_number) {
            setDeliveryDocuments([]);
            setDeliveryDocumentsLoading(false);
            setDeliveryDocumentsError(null);
            return;
        }

        let cancelled = false;
        setDeliveryDocuments([]);
        setDeliveryDocumentsLoading(true);
        setDeliveryDocumentsError(null);

        axios.get<{
            documents: DeliveryDocument[];
            delivery_attachments?: { id: number; delivery_id: string; original_name: string; file_size?: number; url: string }[];
            inspection_entries?: any[];
        }>(
            `/purchase-orders/${encodeURIComponent(purchaseOrder.po_number)}/delivery-documents`
        )
            .then(({ data: response }) => {
                if (!Array.isArray(response.documents)) {
                    throw new Error('Invalid delivery documents response.');
                }
                if (!cancelled) {
                    setDeliveryDocuments(response.documents);
                    setDeliveryAttachments(Array.isArray(response.delivery_attachments) ? response.delivery_attachments : []);
                    if (Array.isArray(response.inspection_entries)) {
                        setDeliveryInspectionEntries(response.inspection_entries);
                        setData((prev: any) => ({
                            ...prev,
                            inspection_groups: groupInspectionEntries(response.inspection_entries),
                        }));
                    }
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    console.error('Failed to load delivery documents for the purchase order.', error);
                    setDeliveryDocumentsError('Unable to load Delivery Monitoring documents. Close and reopen the workflow to try again.');
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setDeliveryDocumentsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [open, purchaseOrder?.po_number]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setData((prev: any) => ({ ...prev, [name]: value }));
        if (errors[name]) {
            clearErrors(name);
        }
    };

    const updateInspectionGroup = (groupIndex: number, value: string) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.map((group: any, index: number) =>
                index === groupIndex ? { ...group, iar_number: value } : group
            ),
        }));
    };

    const updateInspectionInspector = (groupIndex: number, inspectorIndex: number, value: string) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.map((group: any, index: number) =>
                index === groupIndex
                    ? {
                        ...group,
                        inspectors: group.inspectors.map((item: string, currentIndex: number) =>
                            currentIndex === inspectorIndex ? value : item
                        ),
                    }
                    : group
            ),
        }));
    };

    const updateInspectionDate = (groupIndex: number, dateIndex: number, value: string) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.map((group: any, index: number) =>
                index === groupIndex
                    ? {
                        ...group,
                        inspection_dates: group.inspection_dates.map((item: string, currentIndex: number) =>
                            currentIndex === dateIndex ? value : item
                        ),
                    }
                    : group
            ),
        }));
    };

    const addInspectionGroup = () => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: [...prev.inspection_groups, createInspectionGroup()],
        }));
    };

    const removeInspectionGroup = (groupIndex: number) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.filter((_: any, index: number) => index !== groupIndex),
        }));
        setErrors((prev) => {
            const next = { ...prev };
            Object.keys(next).forEach((key) => {
                if (key.startsWith(`inspection_groups.${groupIndex}`)) {
                    delete next[key];
                }
            });
            return next;
        });
    };

    const addInspectionInspector = (groupIndex: number) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.map((group: any, index: number) =>
                index === groupIndex
                    ? { ...group, inspectors: [...group.inspectors, ''] }
                    : group
            ),
        }));
    };

    const addInspectionDate = (groupIndex: number) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.map((group: any, index: number) =>
                index === groupIndex
                    ? { ...group, inspection_dates: [...group.inspection_dates, ''] }
                    : group
            ),
        }));
    };

    const removeInspectionInspector = (groupIndex: number, inspectorIndex: number) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.map((group: any, index: number) =>
                index === groupIndex && group.inspectors.length > 1
                    ? {
                        ...group,
                        inspectors: group.inspectors.filter((_: any, currentIndex: number) => currentIndex !== inspectorIndex),
                    }
                    : group
            ),
        }));
        setErrors((prev) => {
            const next = { ...prev };
            delete next[`inspection_groups.${groupIndex}.inspectors.${inspectorIndex}`];
            return next;
        });
    };

    const removeInspectionDate = (groupIndex: number, dateIndex: number) => {
        setData((prev: any) => ({
            ...prev,
            inspection_groups: prev.inspection_groups.map((group: any, index: number) =>
                index === groupIndex && group.inspection_dates.length > 1
                    ? {
                        ...group,
                        inspection_dates: group.inspection_dates.filter((_: any, currentIndex: number) => currentIndex !== dateIndex),
                    }
                    : group
            ),
        }));
    };

    // Keeps the flat PAR/ICS and RIS columns (used by reports and exports) in step with the rows.
    const setPropertyReceipts = (rows: PropertyReceipt[]) => {
        const join = (values: string[]) => Array.from(new Set(values.map((v) => v.trim()).filter(Boolean))).join('; ');
        setData((prev: any) => ({
            ...prev,
            property_receipts: rows,
            par_ics_number: join(rows.map((row) => row.number)),
            ris_number: join(rows.map((row) => row.ris_number)),
        }));
        setErrors((prev) => Object.fromEntries(
            Object.entries(prev).filter(([key]) => !/^(property_receipts|par_ics_number|ris_number)/.test(key)),
        ));
    };

    const updatePropertyReceipt = (index: number, changes: Partial<PropertyReceipt>) => {
        setPropertyReceipts(data.property_receipts.map((row: PropertyReceipt, i: number) =>
            i === index ? { ...row, ...changes } : row,
        ));
    };

    const handleSelectChange = (name: string) => (value: string) => {
        setData((prev: any) => ({ ...prev, [name]: value }));
    };

    const STEP_RULES: Record<string, Array<{ name: string; label: string; required?: boolean; pattern?: RegExp; message?: string }>> = {
        'PO From VPAD': [],
        'End User': [
            { name: 'date_forwarded_to_end_user', label: 'Date Forwarded to End User', required: true },
            { name: 'end_user_forwarded_by', label: 'Claimed By', pattern: PATTERNS.nameOrOffice, message: MESSAGES.names },
        ],
        'For COA Stamp': [
            { name: 'supplier_signature_date', label: 'Supplier Signature Date', required: true },
            { name: 'coa_date', label: 'COA Date', required: true },
            { name: 'claimed_by_coa', label: 'Claimed By', pattern: PATTERNS.nameOrOffice, message: MESSAGES.names },
            { name: 'forwarded_by_coa', label: 'Forwarded By (End-User)', pattern: PATTERNS.nameOrOffice, message: MESSAGES.names },
            { name: 'coa_stamp_notified_via', label: 'Notified via Email or Number', pattern: PATTERNS.contactInfo, message: MESSAGES.contactInfo },
        ],
        'Inspection Flow': [],
        'For Release': [
            { name: 'receipt_receiving_date', label: 'Receipt Receiving Date', required: true },
            { name: 'receipt_claimed_by', label: 'Receipt Claimed By', required: true, pattern: PATTERNS.nameOrOffice, message: MESSAGES.names },
            { name: 'items_claimed_by', label: 'Items Claimed By', pattern: PATTERNS.nameOrOffice, message: MESSAGES.names },
        ],
        'Disbursement Voucher': [],
        'Forwarded to Finance': [
            { name: 'date_forwarded_to_finance', label: 'Date Forwarded to Finance', required: true },
        ],
    };

    const validateStep = (stepName: string, showErrors = false): boolean => {
        const stepErrors: Record<string, string> = {};
        const rules = [...(STEP_RULES[stepName] || [])];

        rules.forEach(({ name, label, required, pattern, message }) => {
            const val = (data[name] ?? '').toString().trim();
            if (required && !val) {
                stepErrors[name] = `${label} is required.`;
            } else if (val && pattern && !pattern.test(val)) {
                stepErrors[name] = message || 'Invalid format.';
            }
        });

        if (stepName === 'Inspection Flow') {
            (data.property_receipts ?? []).forEach((row: PropertyReceipt, index: number) => {
                if (row.number.trim() && !PATTERNS.parIcsMultiRef.test(row.number.trim())) {
                    stepErrors[`property_receipts.${index}.number`] = MESSAGES.parIcsMultiRef;
                }
                if (row.ris_number.trim() && !PATTERNS.risMultiRef.test(row.ris_number.trim())) {
                    stepErrors[`property_receipts.${index}.ris_number`] = MESSAGES.risMultiRef;
                }
            });
        }

        if (stepName === 'Disbursement Voucher') {
            if (!hasDeliveryRecord) {
                stepErrors['dv_template'] = 'A Delivery Monitoring record is required before processing DV.';
            }
            if (dvTemplate === 'ld_only' && !isLdValid) {
                stepErrors['ld_amount'] = ldError || 'A valid LD amount is required.';
            }
            if (dvTemplate === 'retention_only' && !isRetentionValid) {
                stepErrors['retention_amount'] = retentionError || 'A valid Retention amount is required.';
            }
        }

        const stepKeys = rules.map((r) => r.name);
        const hasExistingErrors = Object.keys(errors).some((k) =>
            stepKeys.includes(k) && !!errors[k]
        );

        if (showErrors && Object.keys(stepErrors).length > 0) {
            setErrors((prev) => ({ ...prev, ...stepErrors }));
        }

        return Object.keys(stepErrors).length === 0 && !hasExistingErrors;
    };

    const isNotifyRequired = (stepName: string) => {
        return ['For COA Stamp', 'For Release'].includes(stepName);
    };

    const isNotifyDone = (stepName: string) => {
        if (stepName === 'For COA Stamp') {
            return Boolean(notifiedSteps['For COA Stamp'] || data.coa_stamp_notified_date || purchaseOrder?.coa_stamp_notified_date);
        }
        if (stepName === 'For Release') {
            return Boolean(
                notifiedSteps['For Release'] ||
                data.receipt_claimed_notified_date ||
                purchaseOrder?.receipt_claimed_notified_date ||
                (releaseNotices && releaseNotices.length > 0)
            );
        }
        return true;
    };

    const isStepDone = (stepName: string) =>
        (activeTab !== stepName && isStepSavedAsDone(stepName)) || validateStep(stepName, false);

    const buildWorkflowPayload = (targetNextStep: string, currentStepToLock: string) => {
        const currentIdx = STEPS.indexOf(currentStepToLock);
        const now = new Date().toISOString();
        const updatedLockedSteps: Record<string, string> = {
            ...(purchaseOrder?.locked_steps || {}),
        };

        for (let i = 0; i <= currentIdx; i++) {
            const sName = STEPS[i];
            if (!updatedLockedSteps[sName]) {
                updatedLockedSteps[sName] = now;
            }
        }

        const payload: any = {
            ...data,
            workflow_step: currentStepToLock,
            po_step: targetNextStep,
            locked_steps: updatedLockedSteps,
        };
        delete payload.inspection_groups;
        payload.property_receipts = (data.property_receipts ?? []).filter(
            (row: PropertyReceipt) => row.number.trim() || row.ris_number.trim(),
        );

        // Trim contact fields so the value validated client-side matches what the server checks.
        ['po_vpad_notified_via', 'coa_stamp_notified_via', 'receipt_claimed_notified_via'].forEach((field) => {
            if (typeof payload[field] === 'string') {
                payload[field] = payload[field].trim();
            }
        });

        if (!isDvAccessible || currentStepToLock !== 'Disbursement Voucher') {
            if (purchaseOrder?.dv_template) {
                payload.dv_template = purchaseOrder.dv_template;
            } else {
                delete payload.dv_template;
            }
            if (purchaseOrder?.ld_amount != null) {
                payload.ld_amount = purchaseOrder.ld_amount;
            } else {
                delete payload.ld_amount;
            }
            if (purchaseOrder?.retention_amount != null) {
                payload.retention_amount = purchaseOrder.retention_amount;
            } else {
                delete payload.retention_amount;
            }
        } else {
            payload.dv_template = dvTemplate;
            payload.ld_amount = ldAmount.trim() !== '' ? Number(ldAmount) : null;
            payload.retention_amount = retentionAmount.trim() !== '' ? Number(retentionAmount) : null;
        }

        return payload;
    };

    const handleNextStep = () => {
        const isValid = validateStep(activeTab, true);
        const isNotified = isNotifyDone(activeTab);
        setShowNotifyError(!isNotified);
        if (!isValid || !isNotified) {
            focusFirstInvalid();
            return;
        }

        const currentIdx = STEPS.indexOf(activeTab);
        if (currentIdx >= STEPS.length - 1) return;
        const nextStep = STEPS[currentIdx + 1];

        setProcessing(true);
        const payload = buildWorkflowPayload(nextStep, activeTab);

        router.put(`/purchase-orders/${purchaseOrder.po_number}`, payload, {
            preserveState: true,
            preserveScroll: true,
            onSuccess: () => {
                setActiveTab(nextStep);
                setData((prev: any) => ({ ...prev, po_step: nextStep }));
                setProcessing(false);
            },
            onError: (errs) => {
                setProcessing(false);
                setErrors(errs);
                focusFirstInvalid();
            },
            onFinish: () => {
                setProcessing(false);
            }
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        const currentIdx = STEPS.indexOf(activeTab);
        for (let i = 0; i <= currentIdx; i++) {
            if (!validateStep(STEPS[i], true)) {
                setActiveTab(STEPS[i]);
                focusFirstInvalid();
                return;
            }
        }

        if (activeTab === 'Disbursement Voucher' && ldAmount.trim() !== '' && !validateLdAmount(ldAmount)) {
            setActiveTab('Disbursement Voucher');
            focusFirstInvalid();
            return;
        }

        setProcessing(true);
        const nextStep = currentIdx < STEPS.length - 1 ? STEPS[currentIdx + 1] : activeTab;
        const payload = buildWorkflowPayload(nextStep, activeTab);

        payload.deleted_attachment_ids = deletedAttachmentIds;
        const hasNewFiles = newFiles.length > 0;

        router.put(`/purchase-orders/${purchaseOrder.po_number}`, payload, {
            onSuccess: () => {
                setDeletedAttachmentIds([]);
                if (hasNewFiles) {
                    uploadNewFiles();
                    return;
                }
                setProcessing(false);
                onOpenChange(false);
            },
            onError: (errs) => {
                setProcessing(false);
                setErrors(errs);
                focusFirstInvalid();
            },
            onFinish: () => {
                // The upload keeps the buttons disabled until it finishes.
                if (!hasNewFiles) setProcessing(false);
            }
        });
    };

    const uploadNewFiles = () => {
        const formData = new FormData();
        newFiles.forEach(({ file }) => formData.append('files[]', file));

        router.post(`/purchase-orders/${encodeURIComponent(purchaseOrder.po_number)}/attachments`, formData, {
            forceFormData: true,
            onSuccess: () => {
                newFiles.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
                setNewFiles([]);
                onOpenChange(false);
            },
            onError: (errs) => {
                setActiveTab('Forwarded to Finance');
                setError('files', Object.values(errs)[0] as string);
            },
            onFinish: () => setProcessing(false),
        });
    };

    const removeNewFile = (id: string) => {
        setNewFiles((prev) => {
            const target = prev.find((f) => f.id === id);
            if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((f) => f.id !== id);
        });
    };

    const handleNotifyCoa = () => {
        const today = getTodayDateString();
        const contactVal = data.coa_stamp_notified_via || purchaseOrder?.office?.email || '';
        setNotifiedSteps((prev) => ({ ...prev, 'For COA Stamp': true }));
        setData((prev: any) => ({
            ...prev,
            coa_stamp_notified_date: today,
            coa_stamp_notified_via: contactVal || prev.coa_stamp_notified_via,
        }));
        setProcessing(true);
        router.post(`/purchase-orders/${purchaseOrder.po_number}/notify-coa`, {
            email: contactVal,
            contact: contactVal,
        }, {
            preserveState: true,
            preserveScroll: true,
            onSuccess: () => {
                setData((prev: any) => ({ ...prev, coa_stamp_notified_date: today }));
                setProcessing(false);
            },
            onError: (errs) => {
                setErrors(errs);
                setProcessing(false);
            },
            onFinish: () => {
                setProcessing(false);
            }
        });
    };

    const handleRequestNotifyRelease = () => {
        const today = getTodayDateString();
        const targetContact = releaseContact.trim() || data.receipt_claimed_notified_via?.trim() || purchaseOrder?.office?.email || '';
        if (!targetContact) {
            setError('receipt_claimed_notified_via', 'Please enter an email or phone number to notify the end user.');
            return;
        }
        clearErrors('receipt_claimed_notified_via');

        setReleaseReminderOpen(true);
    };

    const handleNotifyRelease = () => {
        const today = getTodayDateString();
        const targetContact = releaseContact.trim() || data.receipt_claimed_notified_via?.trim() || purchaseOrder?.office?.email || '';
        if (!targetContact) {
            setError('receipt_claimed_notified_via', 'Please enter an email or phone number to notify the end user.');
            return;
        }
        clearErrors('receipt_claimed_notified_via');

        const noticeDateVal = releaseNoticeDate || today;
        const methodLabel = releaseMethod === 'email' ? 'Email' : 'Phone Number';

        setReleaseReminderOpen(false);
        setProcessing(true);
        router.post(`/purchase-orders/${purchaseOrder.po_number}/notify-release`, {
            email: targetContact,
            contact: targetContact,
            method: methodLabel,
            date: noticeDateVal,
        }, {
            preserveState: true,
            preserveScroll: true,
            onSuccess: () => {
                const newNotice = {
                    date: noticeDateVal,
                    method: methodLabel,
                    contact: targetContact,
                    created_at: new Date().toISOString(),
                };
                setReleaseNotices((prev) => [...prev, newNotice]);
                setNotifiedSteps((prev) => ({ ...prev, 'For Release': true }));
                setData((prev: any) => ({
                    ...prev,
                    receipt_claimed_notified_date: noticeDateVal,
                    receipt_claimed_notified_via: targetContact,
                }));
                setProcessing(false);
            },
            onError: (errs) => {
                setErrors(errs);
                setProcessing(false);
            },
            onFinish: () => {
                setProcessing(false);
            }
        });
    };

    const isStepSavedAsDone = (stepName: string) => {
        switch (stepName) {
            case 'PO From VPAD': return !!purchaseOrder?.po_received_date;
            case 'End User': return !!purchaseOrder?.date_forwarded_to_end_user;
            case 'For COA Stamp': return !!purchaseOrder?.coa_date;
            case 'Inspection Flow':
                return Boolean(
                    purchaseOrder?.locked_steps?.['Inspection Flow'] ||
                    purchaseOrder?.coa_date
                );
            case 'For Release':
                return Boolean(
                    purchaseOrder?.receipt_receiving_date &&
                    purchaseOrder?.receipt_claimed_by &&
                    (purchaseOrder?.receipt_claimed_notified_date || (purchaseOrder?.release_notices?.length ?? 0) > 0)
                );
            case 'Disbursement Voucher': return Boolean(purchaseOrder?.locked_steps?.['Disbursement Voucher']);
            case 'Forwarded to Finance': return !!purchaseOrder?.date_forwarded_to_finance;
            default: return false;
        }
    };

    const isSequentiallyBlocked = (stepName: string) => {
        const targetStepIndex = STEPS.indexOf(stepName);
        if (stepName === 'Disbursement Voucher') {
            if (!isDvAccessible) {
                return true;
            }
            for (let i = 0; i < targetStepIndex; i++) {
                if (!isStepDone(STEPS[i])) {
                    return true;
                }
            }
        }
        if (targetStepIndex > 0) {
            const previousStep = STEPS[targetStepIndex - 1];
            if (!isStepDone(previousStep)) {
                return true;
            }
        }
        return false;
    };

    const isSavedLocked = (stepName: string) => {
        if (isAdmin) return false;

        if (purchaseOrder?.locked_steps && purchaseOrder.locked_steps[stepName]) {
            return true;
        }

        if (isStepSavedAsDone(stepName)) {
            return true;
        }

        const targetStepIndex = STEPS.indexOf(stepName);
        const savedCurrentStepIndex = STEPS.indexOf(purchaseOrder?.po_step || 'PO From VPAD');
        if (targetStepIndex < savedCurrentStepIndex) {
            return true;
        }

        return false;
    };

    const isStepLocked = (stepName: string) => {
        return isSequentiallyBlocked(stepName) || isSavedLocked(stepName);
    };

    // Errors to list above the current step (other steps' errors are left out).
    const stepOfError = (key: string) => {
        if (key.startsWith('property_receipts')) return 'Inspection Flow';
        if (['dv_template', 'ld_amount', 'retention_amount'].includes(key)) return 'Disbursement Voucher';
        if (key === 'files') return 'Forwarded to Finance';
        return STEPS.find((s) => STEP_RULES[s]?.some((r) => r.name === key));
    };
    const errorLabel = (key: string) => {
        const receipt = key.match(/^property_receipts\.(\d+)\.(\w+)$/);
        if (receipt) {
            return `Certificate ${Number(receipt[1]) + 1} (${receipt[2] === 'ris_number' ? 'RIS / IRS No.' : 'Certificate No.'})`;
        }
        const extra: Record<string, string> = {
            dv_template: 'DV Template',
            ld_amount: 'LD Amount',
            retention_amount: 'Retention Amount',
            files: 'Attachments',
        };
        return STEP_RULES[activeTab]?.find((r) => r.name === key)?.label ?? extra[key] ?? key.replace(/_/g, ' ');
    };
    const notifyMessage = showNotifyError && isNotifyRequired(activeTab) && !isNotifyDone(activeTab)
        ? `Click "${activeTab === 'For Release' ? 'Notify User' : 'Notify Office'}" before proceeding to the next step.`
        : null;
    const errorList = [
        ...Object.entries(errors)
            .filter(([key, message]) => message && (stepOfError(key) ?? activeTab) === activeTab)
            .map(([key, message]) => ({ key, label: errorLabel(key), message })),
        ...(notifyMessage ? [{ key: 'notify', label: 'Notification', message: notifyMessage }] : []),
    ];

    // A saved Finance step stays locked, but files can still be added to it.
    const canOnlyAttach =
        activeTab === 'Forwarded to Finance' && isSavedLocked(activeTab) && !isSequentiallyBlocked(activeTab);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className={cn(
                    "p-0 overflow-hidden bg-background transition-all duration-200 flex flex-col",
                    isFullscreen
                        ? "!fixed !inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 !w-screen !h-screen !max-w-none !max-h-none !rounded-none !border-0 z-50"
                        : "w-[98vw] sm:max-w-[1400px] max-h-[95vh] rounded-lg border shadow-lg"
                )}
            >
                <div className={cn("w-full overflow-y-auto min-h-0", isFullscreen ? "flex-1 h-full" : "max-h-[95vh]")}>
                    <div className={cn("p-6", isFullscreen && "max-w-7xl mx-auto w-full")}>
                        <DialogHeader>
                            <div className="flex items-center justify-between pr-8">
                                <DialogTitle className="text-xl">
                                    Workflow Tracking — {purchaseOrder?.po_number}
                                </DialogTitle>
                                <button
                                    type="button"
                                    onClick={() => setIsFullscreen(!isFullscreen)}
                                    className="rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                                    title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                                >
                                    {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                                    <span className="sr-only">{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
                                </button>
                            </div>
                        </DialogHeader>

                        {purchaseOrder?.has_cancelled_delivery && (
                            <div className="mt-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                                <div className="flex items-center gap-2 text-xs">
                                    <AlertTriangle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                    <span>
                                        <strong>Notice:</strong> This Purchase Order has a cancelled delivery record in <strong>Delivery Monitoring</strong>.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        auditLogsHighlight(purchaseOrder.po_number, '/deliveries');
                                        router.get(`/deliveries?highlight_search=${encodeURIComponent(purchaseOrder.po_number)}&highlight_column=po_number`);
                                    }}
                                    className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 transition-colors cursor-pointer"
                                >
                                    <span>View in Deliveries</span>
                                    <ExternalLink className="size-3" />
                                </button>
                            </div>
                        )}

                        <form ref={formRef} onSubmit={handleSubmit} onBlur={handleBlur} onChange={handleValidationChange} noValidate className="mt-6 space-y-6">
                            
                            {/* Pill-shaped Tabs List */}
                            <div className="flex flex-nowrap gap-2 p-1.5 bg-muted/80 rounded-full w-full overflow-x-auto border border-border hide-scrollbar shadow-inner">
                                {STEPS.map((step) => {
                                    const isActive = activeTab === step;
                                    const isLocked = isStepLocked(step);
                                    const isBlocked = isSequentiallyBlocked(step);
                                    return (
                                        <button
                                            key={step}
                                            type="button"
                                            disabled={isBlocked && isStaff}
                                            onClick={() => {
                                                if (isBlocked && isStaff) return;
                                                const currentIdx = STEPS.indexOf(activeTab);
                                                const targetIdx = STEPS.indexOf(step);
                                                if (targetIdx > currentIdx) {
                                                    if (!validateStep(activeTab, true)) {
                                                        focusFirstInvalid();
                                                        return;
                                                    }
                                                    for (let i = currentIdx; i < targetIdx; i++) {
                                                        if (!validateStep(STEPS[i], true)) {
                                                            setActiveTab(STEPS[i]);
                                                            focusFirstInvalid();
                                                            return;
                                                        }
                                                    }
                                                }
                                                setShowNotifyError(false);
                                                setActiveTab(step);
                                                handleSelectChange('po_step')(step);
                                            }}
                                            className={cn(
                                                "px-5 py-2 rounded-full text-sm transition-all duration-200 whitespace-nowrap flex items-center gap-2",
                                                isActive 
                                                    ? "bg-background text-foreground font-semibold shadow-md ring-1 ring-border" 
                                                    : (isBlocked && isStaff)
                                                        ? "text-muted-foreground/50 cursor-not-allowed"
                                                        : "text-muted-foreground font-medium hover:text-foreground hover:bg-background/40"
                                            )}
                                        >
                                            {isLocked && <Lock className="h-3 w-3" />}
                                            {step}
                                        </button>
                                    );
                                })}
                            </div>

                            {isStepLocked(activeTab) && (
                                <div className="flex items-center gap-2 p-4 bg-amber-500/10 text-amber-600 border border-amber-500/30 rounded-xl text-sm font-medium animate-in fade-in slide-in-from-top-2">
                                    <Lock className="h-4 w-4" />
                                    <span>
                                        {canOnlyAttach
                                            ? "This step has already been saved. You can still add attachments; only an admin can edit the rest."
                                            : isSavedLocked(activeTab)
                                            ? "This step has already been saved. Only an admin can edit it."
                                            : activeTab === 'Disbursement Voucher' && !isDvAccessible
                                                ? "This step is locked. A Delivery Monitoring record and completion of preceding steps are required before accessing or exporting the Disbursement Voucher."
                                                : "This step is currently locked because the previous workflow step has not been completed yet."}
                                    </span>
                                </div>
                            )}

                            {errorList.length > 0 && (
                                <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600">
                                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                    <div>
                                        <p className="font-semibold">Please fix the following before proceeding:</p>
                                        <ul className="mt-1 list-disc pl-4 text-xs">
                                            {errorList.map((item) => (
                                                <li key={item.key}>
                                                    <strong>{item.label}:</strong> {item.message}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            )}

                            {/* Tab Content Wrapper */}
                            <div className={cn("p-6 border rounded-xl bg-card shadow-sm transition-opacity duration-300", isStepLocked(activeTab) && !canOnlyAttach && "opacity-60 pointer-events-none")}>
                                
                                {/* 0. PO From VPAD */}
                                {activeTab === 'PO From VPAD' && (
                                    <div className="space-y-6 animate-in fade-in duration-300">
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg border border-border/50">
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">PO Number</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.po_number || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Supplier</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.supplier?.supplier_name || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Unit/Office</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.office?.office_name || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">PO Date</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.po_date ? new Date(purchaseOrder.po_date).toLocaleDateString() : 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">PO Received Date</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.po_received_date ? new Date(purchaseOrder.po_received_date).toLocaleDateString() : 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Forwarded By</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.po_vpad_forwarded_by || 'N/A'}</p>
                                            </div>
                                            
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Delivery Term</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.delivery_term ? `${purchaseOrder.delivery_term} Days` : 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Fund Cluster</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.fund_cluster?.fund_description || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Fund Cluster ID</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.fund_cluster_id || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">PR Number</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.pr_number || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">PR Date</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.pr_date ? new Date(purchaseOrder.pr_date).toLocaleDateString() : 'N/A'}</p>
                                            </div>
                                            
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">ORS/BUR Number</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.ors_burs_no || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">ORS/BUR Date</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.ors_burs_date ? new Date(purchaseOrder.ors_burs_date).toLocaleDateString() : 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">PO Amount</p>
                                                <p className="text-sm font-semibold">
                                                    {purchaseOrder?.total_amount_po 
                                                        ? new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(purchaseOrder.total_amount_po)
                                                        : 'N/A'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">ABC Amount</p>
                                                <p className="text-sm font-semibold">
                                                        {purchaseOrder?.total_amount_abc
                                                            ? new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(purchaseOrder.total_amount_abc)
                                                            : 'N/A'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">PhilGEPS Reference No.</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.philgeps_reference_no || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Mode of Procurement</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.mode_of_procurement || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Procurement Type</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.procurement_type || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Inclusive Date</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.inclusive_date || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Responsibility Center</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.responsibility_center || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">UACS Object Code</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.uacs_object_code || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Item Description</p>
                                                <div>
                                                    {purchaseOrder?.item_description ? (
                                                        <ItemDescriptionBadge description={purchaseOrder.item_description} />
                                                    ) : (
                                                        <p className="text-sm font-semibold">N/A</p>
                                                    )}
                                                </div>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Operational Impact</p>
                                                <div>
                                                    {purchaseOrder?.operational_impact ? (
                                                        <OperationalImpactBadge impact={purchaseOrder.operational_impact} />
                                                    ) : (
                                                        <p className="text-sm font-semibold">N/A</p>
                                                    )}
                                                </div>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Office Email</p>
                                                <p className="text-sm font-semibold">{purchaseOrder?.office?.email || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase mb-1">Office Notified</p>
                                                <p className="text-sm font-semibold">
                                                    {purchaseOrder?.po_vpad_notified_date
                                                        ? `${new Date(purchaseOrder.po_vpad_notified_date).toLocaleDateString()} via ${purchaseOrder.po_vpad_notified_via || 'N/A'}`
                                                        : 'Not notified'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* 1. End User */}
                                {activeTab === 'End User' && (
                                    <div className="space-y-6 animate-in fade-in duration-300">
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2 border-b border-border/60 pb-2">
                                                End-User Hand-Off & Claim Tracking
                                            </h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <Field
                                                    label="Date Forwarded to End User"
                                                    name="date_forwarded_to_end_user"
                                                    type="date"
                                                    value={data.date_forwarded_to_end_user}
                                                    onChange={handleChange}
                                                    error={errors.date_forwarded_to_end_user}
                                                    required={true}
                                                />
                                                <Field
                                                    label="Claimed By"
                                                    name="end_user_forwarded_by"
                                                    value={data.end_user_forwarded_by}
                                                    onChange={handleChange}
                                                    error={errors.end_user_forwarded_by}
                                                    placeholder="Enter officer or recipient name"
                                                    pattern={PATTERNS.nameOrOffice.source}
                                                    title={MESSAGES.names}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* 3. For COA Stamp */}
                                {activeTab === 'For COA Stamp' && (
                                    <div className="space-y-6 animate-in fade-in duration-300">
                                        {/* Card 1: COA Stamp & Hand-Off */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2 border-b border-border/60 pb-2">
                                                COA Stamp & Hand-Off
                                            </h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                <Field
                                                    label="Supplier Signature Date"
                                                    name="supplier_signature_date"
                                                    type="date"
                                                    value={data.supplier_signature_date}
                                                    onChange={handleChange}
                                                    error={errors.supplier_signature_date}
                                                    required={true}
                                                />
                                                <Field
                                                    label="Date Forwarded to COA"
                                                    name="date_forwarded_coa"
                                                    type="date"
                                                    value={data.date_forwarded_coa}
                                                    onChange={handleChange}
                                                    error={errors.date_forwarded_coa}
                                                />
                                                <Field
                                                    label="Forwarded By (End-User)"
                                                    name="forwarded_by_coa"
                                                    value={data.forwarded_by_coa}
                                                    onChange={handleChange}
                                                    error={errors.forwarded_by_coa}
                                                    placeholder="Enter name"
                                                    pattern={PATTERNS.nameOrOffice.source}
                                                    title={MESSAGES.names}
                                                />
                                            </div>
                                        </div>

                                        {/* Card 2: Receive from COA */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2 border-b border-border/60 pb-2">
                                                Receive from COA
                                            </h4>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <Field
                                                    label="Date Returned from COA"
                                                    name="date_returned_from_coa"
                                                    type="date"
                                                    value={data.date_returned_from_coa}
                                                    onChange={handleChange}
                                                    error={errors.date_returned_from_coa}
                                                />
                                                <Field
                                                    label="COA Date"
                                                    name="coa_date"
                                                    type="date"
                                                    value={data.coa_date}
                                                    onChange={handleChange}
                                                    error={errors.coa_date}
                                                    required={true}
                                                />
                                            </div>
                                        </div>

                                        {/* Card 4: Office Notification */}
                                        <div
                                            className={cn((errors.coa_stamp_notified_via || errors.coa_stamp_notified_date || (activeTab === 'For COA Stamp' && notifyMessage)) && INVALID_BOX)}
                                            data-invalid={(errors.coa_stamp_notified_via || errors.coa_stamp_notified_date || (activeTab === 'For COA Stamp' && notifyMessage)) ? true : undefined}
                                        >
                                        <NotificationCard
                                            title="Office Notification (COA)"
                                            description="Notify COA or office of document hand-off."
                                            notifiedDate={data.coa_stamp_notified_date}
                                            notifiedVia={data.coa_stamp_notified_via}
                                            onNotifiedDateChange={(val) => setData((prev: any) => ({ ...prev, coa_stamp_notified_date: val }))}
                                            onNotifiedViaChange={(val) => {
                                                setData((prev: any) => ({ ...prev, coa_stamp_notified_via: val }));
                                                clearErrors('coa_stamp_notified_via');
                                            }}
                                            onNotify={handleNotifyCoa}
                                            isNotified={Boolean(notifiedSteps['For COA Stamp'] || data.coa_stamp_notified_date)}
                                            processing={processing}
                                            errorDate={errors.coa_stamp_notified_date}
                                            errorVia={errors.coa_stamp_notified_via}
                                            disabled={isStepLocked('For COA Stamp')}
                                            buttonLabel="Notify Office"
                                        />
                                        </div>

                                        {/* Card 3: Claim Audit */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2 border-b border-border/60 pb-2">
                                                Claim Audit
                                            </h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <Field
                                                    label="Claim Date"
                                                    name="claim_date"
                                                    type="date"
                                                    value={data.claim_date}
                                                    onChange={handleChange}
                                                    error={errors.claim_date}
                                                />
                                                <Field
                                                    label="Claimed By (End-User)"
                                                    name="claimed_by_coa"
                                                    value={data.claimed_by_coa}
                                                    onChange={handleChange}
                                                    error={errors.claimed_by_coa}
                                                    placeholder="Enter claimant name"
                                                    pattern={PATTERNS.nameOrOffice.source}
                                                    title={MESSAGES.names}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* 4. Inspection Flow */}
                                {activeTab === 'Inspection Flow' && (
                                    <div className="space-y-6 animate-in fade-in duration-300">
                                        {/* IAR Certificates Card */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                                        <Lock className="size-4 text-muted-foreground" />
                                                        Inspection &amp; Acceptance Report (IAR) Certificates
                                                    </h4>
                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        Inspection records synced from Delivery Monitoring prior to release.
                                                    </p>
                                                </div>
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border self-start sm:self-auto">
                                                    <Lock className="size-3" />
                                                    Read-Only from Delivery Monitoring
                                                </span>
                                            </div>

                                            {deliveryDocumentsLoading ? (
                                                <p className="text-sm text-muted-foreground">Loading inspection certificates...</p>
                                            ) : deliveryInspectionEntries.length === 0 ? (
                                                <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                                                    No Inspection &amp; Acceptance Report (IAR) entries recorded in Delivery Monitoring yet for this Purchase Order.
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {groupInspectionEntries(deliveryInspectionEntries).map((group, idx) => (
                                                        <div key={idx} className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-md border p-3.5 bg-muted/20">
                                                            <div>
                                                                <p className="text-xs font-medium text-muted-foreground">IAR Number</p>
                                                                <p className="text-sm font-semibold text-foreground mt-0.5">{group.iar_number || '—'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-medium text-muted-foreground">Inspector(s)</p>
                                                                <p className="text-sm text-foreground mt-0.5">
                                                                    {group.inspectors.filter(Boolean).join(', ') || '—'}
                                                                </p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-medium text-muted-foreground">Inspection Date(s)</p>
                                                                <p className="text-sm text-foreground mt-0.5">
                                                                    {group.inspection_dates.filter(Boolean).join(', ') || '—'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* ICS / PAR Certificates Card */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-foreground">
                                                        Property Receipt Certificates (ICS / PAR) &amp; RIS
                                                    </h4>
                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        Add one entry per certificate. ICS is for items under ₱50,000, PAR for ₱50,000 and above.
                                                    </p>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="self-start sm:self-auto"
                                                    disabled={isStepLocked('Inspection Flow')}
                                                    onClick={() => setPropertyReceipts([...(data.property_receipts ?? []), { type: '', number: '', ris_number: '' }])}
                                                >
                                                    + Add Certificate
                                                </Button>
                                            </div>
                                            {(data.property_receipts ?? []).length === 0 ? (
                                                <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                                                    No certificates added yet.
                                                </div>
                                            ) : (
                                                data.property_receipts.map((row: PropertyReceipt, index: number) => (
                                                    <div key={index} className="grid grid-cols-1 md:grid-cols-[140px_1fr_1fr_auto] gap-3 items-start rounded-md border p-3 bg-muted/20">
                                                        <SelectField
                                                            label="Type"
                                                            value={row.type}
                                                            onChange={(value: string) => updatePropertyReceipt(index, { type: value })}
                                                            error={errors[`property_receipts.${index}.type`]}
                                                            placeholder="Select..."
                                                            options={[
                                                                { value: 'ICS', label: 'ICS' },
                                                                { value: 'PAR', label: 'PAR' },
                                                            ]}
                                                        />
                                                        <Field
                                                            label="Certificate No."
                                                            name={`property_receipts.${index}.number`}
                                                            value={row.number}
                                                            onChange={(e) => updatePropertyReceipt(index, { number: e.target.value })}
                                                            error={errors[`property_receipts.${index}.number`]}
                                                            placeholder="e.g. ICS-02.a or PAR-01.1"
                                                            disabled={isStepLocked('Inspection Flow')}
                                                        />
                                                        <Field
                                                            label="RIS / IRS No. (Optional)"
                                                            name={`property_receipts.${index}.ris_number`}
                                                            value={row.ris_number}
                                                            onChange={(e) => updatePropertyReceipt(index, { ris_number: e.target.value })}
                                                            error={errors[`property_receipts.${index}.ris_number`]}
                                                            placeholder="e.g. RIS-01.1"
                                                            disabled={isStepLocked('Inspection Flow')}
                                                        />
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="md:mt-6 text-red-600"
                                                            disabled={isStepLocked('Inspection Flow')}
                                                            onClick={() => setPropertyReceipts(data.property_receipts.filter((_: PropertyReceipt, i: number) => i !== index))}
                                                        >
                                                            Remove
                                                        </Button>
                                                    </div>
                                                ))
                                            )}
                                        </div>

                                        {/* Delivery Documents & Uploaded Certificates */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <h4 className="text-sm font-semibold text-foreground border-b border-border/60 pb-2">
                                                Delivery Documents &amp; Uploaded Certificates
                                            </h4>
                                            {deliveryDocumentsError && (
                                                <p role="alert" className="text-sm text-destructive">{deliveryDocumentsError}</p>
                                            )}
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <DeliveryDocumentList
                                                    title="Delivery Receipts (DR)"
                                                    documents={deliveryDocuments.filter((d) => d.document_type === 'delivery_receipt')}
                                                />
                                                <DeliveryDocumentList
                                                    title="Invoices"
                                                    documents={deliveryDocuments.filter((d) => d.document_type === 'invoice')}
                                                />
                                            </div>
                                            {deliveryAttachments.length > 0 && (
                                                <div className="pt-2 space-y-2">
                                                    <p className="text-xs font-medium text-muted-foreground">
                                                        Delivery Attachments ({deliveryAttachments.length})
                                                    </p>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                        {deliveryAttachments.map((att) => (
                                                            <a
                                                                key={att.id}
                                                                href={att.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs hover:bg-muted/50 transition-colors"
                                                            >
                                                                <span className="truncate font-medium text-foreground">{att.original_name}</span>
                                                                <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
                                                            </a>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* 5. For Release */}
                                {activeTab === 'For Release' && (
                                    <div className="space-y-6 animate-in fade-in duration-300">
                                        {/* Card 1: End-User Notification (Support Multiple Notices) */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                                        <Bell className="size-4 text-primary" />
                                                        End-User Notification
                                                    </h4>
                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        Notify end-user before releasing items. Log multiple notices if following up several times.
                                                    </p>
                                                </div>
                                                {releaseNotices.length > 0 ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start sm:self-auto">
                                                        <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                        {releaseNotices.length} Notice{releaseNotices.length > 1 ? 's' : ''} Logged
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 self-start sm:self-auto">
                                                        Notification Required Before Releasing
                                                    </span>
                                                )}
                                            </div>

                                            {/* Notification Form */}
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 items-start">
                                                {/* Contact Method & Recipient Field */}
                                                <div
                                                    className={cn('space-y-1.5', (errors.receipt_claimed_notified_via || notifyMessage) && INVALID_BOX)}
                                                    data-invalid={errors.receipt_claimed_notified_via || notifyMessage ? true : undefined}
                                                >
                                                    <div className="flex h-7 items-center justify-between">
                                                        <label className="text-xs font-medium text-foreground">Contact Method</label>
                                                        <div className="inline-flex items-center rounded border border-border p-0.5 bg-muted/60 text-[11px]">
                                                            <button
                                                                type="button"
                                                                onClick={() => setReleaseMethod('email')}
                                                                className={cn(
                                                                    "px-2 py-0.5 rounded transition-colors cursor-pointer",
                                                                    releaseMethod === 'email'
                                                                        ? "bg-background text-foreground shadow-xs font-semibold"
                                                                        : "text-muted-foreground hover:text-foreground"
                                                                )}
                                                            >
                                                                Email
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setReleaseMethod('phone')}
                                                                className={cn(
                                                                    "px-2 py-0.5 rounded transition-colors cursor-pointer",
                                                                    releaseMethod === 'phone'
                                                                        ? "bg-background text-foreground shadow-xs font-semibold"
                                                                        : "text-muted-foreground hover:text-foreground"
                                                                )}
                                                            >
                                                                Phone
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <Input
                                                        type={releaseMethod === 'email' ? 'email' : 'text'}
                                                        value={releaseContact}
                                                        onChange={(e) => {
                                                            setReleaseContact(e.target.value);
                                                            setData((prev: any) => ({ ...prev, receipt_claimed_notified_via: e.target.value }));
                                                            clearErrors('receipt_claimed_notified_via');
                                                        }}
                                                        placeholder={
                                                            releaseMethod === 'email'
                                                                ? "Enter email (e.g. office@smu.edu.ph)"
                                                                : "Enter phone (e.g. 0917-123-4567)"
                                                        }
                                                        disabled={isStepLocked('For Release')}
                                                        className={cn("h-9", errors.receipt_claimed_notified_via && 'border-red-500')}
                                                    />
                                                    {errors.receipt_claimed_notified_via && (
                                                        <p className="text-[11px] font-medium text-red-500">{errors.receipt_claimed_notified_via}</p>
                                                    )}
                                                </div>

                                                {/* Notice Date */}
                                                <div className="space-y-1.5">
                                                    <div className="flex h-7 items-center justify-between">
                                                        <label className="text-xs font-medium text-foreground">Notice Date</label>
                                                        {Boolean(releaseNoticeDate) && releaseNoticeDate === getTodayDateString() && (
                                                            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700">
                                                                Today
                                                            </span>
                                                        )}
                                                    </div>
                                                    <DatePicker
                                                        name="release_notice_date"
                                                        value={releaseNoticeDate}
                                                        onChange={(date) => setReleaseNoticeDate(date)}
                                                        disabled={isStepLocked('For Release')}
                                                    />
                                                </div>

                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                Email notices receive an automatic follow-up after 3 working days if the Disbursement Voucher step is still incomplete. Phone notices are logged without an email follow-up.
                                            </p>

                                            {/* Multiple Notices History Timeline */}
                                            {releaseNotices.length > 0 && (
                                                <div className="mt-3 pt-3 border-t border-border/60 space-y-2">
                                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                                        Notice History ({releaseNotices.length})
                                                    </span>
                                                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                                                        {releaseNotices.map((notice, idx) => (
                                                            <div
                                                                key={idx}
                                                                className="flex items-center justify-between text-xs p-2.5 rounded-md bg-muted/40 border border-border/60 hover:bg-muted/60 transition-colors"
                                                            >
                                                                <div className="flex items-center gap-2.5">
                                                                    <div className="size-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                                        {notice.method === 'Email' ? <Mail className="size-3.5" /> : <Phone className="size-3.5" />}
                                                                    </div>
                                                                    <div>
                                                                        <span className="font-semibold text-foreground">
                                                                            {idx === 0 ? '1st Notice' : `Notice #${idx + 1} (Follow-Up)`}
                                                                        </span>
                                                                        <span className="text-muted-foreground ml-2">via {notice.method}</span>
                                                                        <p className="text-[11px] text-muted-foreground font-mono">{notice.contact}</p>
                                                                    </div>
                                                                </div>
                                                                <div className="text-right shrink-0">
                                                                    <span className="font-medium text-foreground">{notice.date}</span>
                                                                    {notice.created_at && (
                                                                        <p className="text-[10px] text-muted-foreground">
                                                                            {new Date(notice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Card 2: Receipt & Items Claiming (Cleaned Up Fields) */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2 border-b border-border/60 pb-2">
                                                Receipt & Items Hand-Off
                                            </h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <Field
                                                    label="Receipt Receiving Date"
                                                    name="receipt_receiving_date"
                                                    type="date"
                                                    value={data.receipt_receiving_date}
                                                    onChange={handleChange}
                                                    error={errors.receipt_receiving_date}
                                                    required={true}
                                                    disabled={isStepLocked('For Release')}
                                                />
                                                <Field
                                                    label="Receipt Claimed By"
                                                    name="receipt_claimed_by"
                                                    value={data.receipt_claimed_by}
                                                    onChange={handleChange}
                                                    error={errors.receipt_claimed_by}
                                                    required={true}
                                                    placeholder="Enter claimant name"
                                                    pattern={PATTERNS.nameOrOffice.source}
                                                    title={MESSAGES.names}
                                                    disabled={isStepLocked('For Release')}
                                                />
                                                <Field
                                                    label="Items Receiving Date"
                                                    name="items_receiving_date"
                                                    type="date"
                                                    value={data.items_receiving_date}
                                                    onChange={handleChange}
                                                    error={errors.items_receiving_date}
                                                    disabled={isStepLocked('For Release')}
                                                />
                                                <Field
                                                    label="Items Claimed By"
                                                    name="items_claimed_by"
                                                    value={data.items_claimed_by}
                                                    onChange={handleChange}
                                                    error={errors.items_claimed_by}
                                                    placeholder="Enter claimant name"
                                                    pattern={PATTERNS.nameOrOffice.source}
                                                    title={MESSAGES.names}
                                                    disabled={isStepLocked('For Release')}
                                                />
                                            </div>
                                        </div>

                                        {/* Card 4: Inspection Details (Locked / Read-Only from Delivery Monitoring) */}
                                        <div className="rounded-lg border p-5 bg-card space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2 mb-2">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                                        <Lock className="size-4 text-muted-foreground" />
                                                        Inspection Details (IAR)
                                                        {deliveryInspectionEntries.length > 0 && (
                                                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                                                                {groupInspectionEntries(deliveryInspectionEntries).length} Group{groupInspectionEntries(deliveryInspectionEntries).length > 1 ? 's' : ''}
                                                            </span>
                                                        )}
                                                    </h4>
                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        Inspection &amp; Acceptance Report records are entered in Delivery Monitoring and displayed here as read-only.
                                                    </p>
                                                </div>
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border self-start sm:self-auto">
                                                    <Lock className="size-3" />
                                                    Locked (From Delivery)
                                                </span>
                                            </div>

                                            {deliveryInspectionEntries.length === 0 ? (
                                                <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                                                    No IAR inspection records found in Delivery Monitoring yet for this PO.
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {groupInspectionEntries(deliveryInspectionEntries).map((group, groupIndex) => (
                                                        <div
                                                            key={groupIndex}
                                                            className="rounded-md border p-3 bg-muted/30"
                                                        >
                                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                                <div className="space-y-1">
                                                                    <label className="text-xs font-medium text-muted-foreground">
                                                                        IAR Number
                                                                    </label>
                                                                    <Input
                                                                        value={group.iar_number || '—'}
                                                                        readOnly
                                                                        disabled
                                                                        className="h-9 bg-muted text-muted-foreground cursor-not-allowed"
                                                                    />
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <label className="text-xs font-medium text-muted-foreground">
                                                                        Inspected By
                                                                    </label>
                                                                    <Input
                                                                        value={group.inspectors.filter(Boolean).join(', ') || '—'}
                                                                        readOnly
                                                                        disabled
                                                                        className="h-9 bg-muted text-muted-foreground cursor-not-allowed"
                                                                    />
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <label className="text-xs font-medium text-muted-foreground">
                                                                        Inspection Date(s)
                                                                    </label>
                                                                    <Input
                                                                        value={group.inspection_dates.filter(Boolean).join(', ') || '—'}
                                                                        readOnly
                                                                        disabled
                                                                        className="h-9 bg-muted text-muted-foreground cursor-not-allowed"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* 6. Forwarded to Finance */}
                                {activeTab === 'Forwarded to Finance' && (
                                    <div className="space-y-6">
                                        <div className={cn(errors.files && INVALID_BOX)} data-invalid={errors.files ? true : undefined}>
                                        <PoAttachmentsField
                                            existing={((purchaseOrder?.attachments ?? []) as PoAttachment[]).filter(
                                                (att) => !deletedAttachmentIds.includes(att.id),
                                            )}
                                            staged={newFiles}
                                            onAdd={(files) => {
                                                clearErrors('files');
                                                setNewFiles((prev) => [...prev, ...files]);
                                            }}
                                            onRemoveExisting={
                                                canOnlyAttach
                                                    ? undefined
                                                    : (id) => setDeletedAttachmentIds((prev) => [...prev, id])
                                            }
                                            onRemoveStaged={removeNewFile}
                                            error={errors.files}
                                        />
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <Field
                                                label="Date Forwarded to Finance"
                                                name="date_forwarded_to_finance"
                                                type="date"
                                                value={data.date_forwarded_to_finance}
                                                onChange={handleChange}
                                                error={errors.date_forwarded_to_finance}
                                                required={true}
                                                disabled={isStepLocked('Forwarded to Finance')}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* 7. Disbursement Voucher */}
                                {activeTab === 'Disbursement Voucher' && (
                                    <div className="space-y-6 animate-in fade-in duration-300">
                                        <div className="space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                                        <FileSpreadsheet className="size-4 text-emerald-600 dark:text-emerald-400" />
                                                        Disbursement Voucher (DV) Template
                                                    </h4>
                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        {isDvAccessible
                                                            ? "Choose a template configuration below and export to Excel."
                                                            : "A Delivery Monitoring record is required before configuring or exporting this voucher."}
                                                    </p>
                                                </div>
                                                {/* Edit DV in Excel Button */}
                                                {(dvTemplate === 'ld_only' || dvTemplate === 'neither' || dvTemplate === 'retention_only') && (
                                                    <Button
                                                        type="button"
                                                        onClick={handleExportDv}
                                                        disabled={!canExport}
                                                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all flex items-center gap-2 shrink-0 self-start sm:self-auto disabled:opacity-50 disabled:cursor-not-allowed"
                                                        id="edit-dv-excel-btn"
                                                        title={!isDvAccessible ? (
                                                            "A Delivery Monitoring record is required before accessing or exporting the Disbursement Voucher"
                                                        ) : (!canExport ? (
                                                            dvTemplate === 'neither' || dvTemplate === 'retention_only'
                                                                ? "Date Completed is set once Delivery Monitoring records the full delivery"
                                                                : "Enter an LD amount and record the full delivery in Delivery Monitoring to export Excel"
                                                        ) : "Export Disbursement Voucher in Excel")}
                                                    >
                                                        {!isDvAccessible ? <Lock className="size-4" /> : <FileSpreadsheet className="size-4" />}
                                                        Edit DV in Excel
                                                    </Button>
                                                )}
                                            </div>

                                            {!isDvAccessible && (
                                                <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200">
                                                    <Lock className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                                                    <div className="space-y-1">
                                                        <h5 className="text-xs font-semibold text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                                                            <span>Disbursement Voucher Locked</span>
                                                            <span className="text-[11px] font-normal px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-200">
                                                                Delivery Record Required
                                                            </span>
                                                        </h5>
                                                        <p className="text-xs text-amber-800/90 dark:text-amber-200/90 leading-relaxed">
                                                            The selected Purchase Order (<strong>{purchaseOrder?.po_number}</strong>) must have an existing record in <strong>Delivery Monitoring</strong> before the Disbursement Voucher can be fully accessed or exported.
                                                        </p>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Checklist of Templates */}
                                            <div
                                                className={cn('grid grid-cols-1 sm:grid-cols-3 gap-3', errors.dv_template && INVALID_BOX)}
                                                data-invalid={errors.dv_template ? true : undefined}
                                            >
                                                {/* 1. LD only */}
                                                <label
                                                    className={cn(
                                                        "relative flex items-start gap-3 p-3.5 rounded-lg border transition-all select-none",
                                                        !isDvAccessible
                                                            ? "border-border/40 bg-muted/20 opacity-60 cursor-not-allowed"
                                                            : dvTemplate === 'ld_only'
                                                                ? "border-emerald-500/80 bg-emerald-500/10 shadow-sm ring-1 ring-emerald-500/30 cursor-pointer"
                                                                : "border-border/60 hover:border-border hover:bg-muted/40 cursor-pointer"
                                                    )}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="dv_template"
                                                        value="ld_only"
                                                        disabled={!isDvAccessible}
                                                        checked={dvTemplate === 'ld_only'}
                                                        onChange={() => isDvAccessible && handleTemplateChange('ld_only')}
                                                        className="mt-1 size-4 text-emerald-600 border-border focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    />
                                                    <div className="flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-sm font-medium text-foreground">LD only</span>
                                                            <span className={cn(
                                                                "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold",
                                                                !isDvAccessible
                                                                    ? "bg-muted text-muted-foreground"
                                                                    : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                                            )}>
                                                                {!isDvAccessible ? "Locked" : "Active"}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground mt-0.5">
                                                            Generates Appendix 32 Disbursement Voucher with Liquidated Damages deduction format.
                                                        </p>
                                                    </div>
                                                </label>

                                                {/* 2. Retention only */}
                                                <label
                                                    className={cn(
                                                        "relative flex items-start gap-3 p-3.5 rounded-lg border transition-all select-none",
                                                        !isDvAccessible
                                                            ? "border-border/40 bg-muted/20 opacity-60 cursor-not-allowed"
                                                            : dvTemplate === 'retention_only'
                                                                ? "border-emerald-500/80 bg-emerald-500/10 shadow-sm ring-1 ring-emerald-500/30 cursor-pointer"
                                                                : "border-border/60 hover:border-border hover:bg-muted/40 cursor-pointer"
                                                    )}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="dv_template"
                                                        value="retention_only"
                                                        disabled={!isDvAccessible}
                                                        checked={dvTemplate === 'retention_only'}
                                                        onChange={() => isDvAccessible && handleTemplateChange('retention_only')}
                                                        className="mt-1 size-4 text-emerald-600 border-border focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    />
                                                    <div className="flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-sm font-medium text-foreground">Retention only</span>
                                                            <span className={cn(
                                                                "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold",
                                                                !isDvAccessible
                                                                    ? "bg-muted text-muted-foreground"
                                                                    : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                                            )}>
                                                                {!isDvAccessible ? "Locked" : "Active"}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground mt-0.5">
                                                            Disbursement Voucher with 1% retention deduction (Gross minus 1%).
                                                        </p>
                                                    </div>
                                                </label>

                                                {/* 3. Disbursement Voucher */}
                                                <label
                                                    className={cn(
                                                        "relative flex items-start gap-3 p-3.5 rounded-lg border transition-all select-none",
                                                        !isDvAccessible
                                                            ? "border-border/40 bg-muted/20 opacity-60 cursor-not-allowed"
                                                            : dvTemplate === 'neither'
                                                                ? "border-emerald-500/80 bg-emerald-500/10 shadow-sm ring-1 ring-emerald-500/30 cursor-pointer"
                                                                : "border-border/60 hover:border-border hover:bg-muted/40 cursor-pointer"
                                                    )}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="dv_template"
                                                        value="neither"
                                                        disabled={!isDvAccessible}
                                                        checked={dvTemplate === 'neither'}
                                                        onChange={() => isDvAccessible && handleTemplateChange('neither')}
                                                        className="mt-1 size-4 text-emerald-600 border-border focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    />
                                                    <div className="flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-sm font-medium text-foreground">Disbursement Voucher</span>
                                                            <span className={cn(
                                                                "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold",
                                                                !isDvAccessible
                                                                    ? "bg-muted text-muted-foreground"
                                                                    : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                                            )}>
                                                                {!isDvAccessible ? "Locked" : "Active"}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground mt-0.5">
                                                            Standard disbursement voucher without LD or retention deductions.
                                                        </p>
                                                    </div>
                                                </label>
                                            </div>

                                            {/* LD Amount Input for LD-only template */}
                                            {dvTemplate === 'ld_only' && (
                                                <div
                                                    className={cn("p-4 rounded-lg border border-border/70 bg-card space-y-2", !isDvAccessible && "opacity-60 cursor-not-allowed", (ldError || errors.ld_amount) && 'border-red-500 ring-2 ring-red-500')}
                                                    data-invalid={ldError || errors.ld_amount ? true : undefined}
                                                >
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                        <div>
                                                            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5" htmlFor="ld-amount-input">
                                                                Liquidated Damages (LD) Amount
                                                                <span className="text-[11px] font-normal text-muted-foreground">(₱)</span>
                                                            </label>
                                                            <p className="text-[11px] text-muted-foreground mt-0.5">
                                                                Enter the penalty amount to deduct before tax calculations. Maximum: ₱{poTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </p>
                                                        </div>
                                                        <div className="w-full sm:w-48">
                                                            <Input
                                                                id="ld-amount-input"
                                                                type="number"
                                                                step="0.01"
                                                                min="0"
                                                                max={poTotal}
                                                                value={ldAmount}
                                                                disabled={!isDvAccessible}
                                                                onChange={(e) => isDvAccessible && handleLdChange(e.target.value)}
                                                                placeholder="0.00"
                                                                className={cn(
                                                                    "text-right font-medium",
                                                                    (ldError || errors.ld_amount) && "border-red-500 focus-visible:ring-red-500"
                                                                )}
                                                            />
                                                        </div>
                                                    </div>
                                                    {(ldError || errors.ld_amount) && (
                                                        <p className="text-xs text-red-500 font-medium">{ldError || errors.ld_amount}</p>
                                                    )}
                                                </div>
                                            )}

                                            {/* Retention Amount Input for Retention-only template */}
                                            {dvTemplate === 'retention_only' && (
                                                <div
                                                    className={cn("p-4 rounded-lg border border-border/70 bg-card space-y-2", !isDvAccessible && "opacity-60 cursor-not-allowed", (retentionError || errors.retention_amount) && 'border-red-500 ring-2 ring-red-500')}
                                                    data-invalid={retentionError || errors.retention_amount ? true : undefined}
                                                >
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                        <div>
                                                            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5" htmlFor="retention-amount-input">
                                                                Retention Amount (1%)
                                                                <span className="text-[11px] font-normal text-muted-foreground">(₱)</span>
                                                            </label>
                                                            <p className="text-[11px] text-muted-foreground mt-0.5">
                                                                Automatically calculated as 1% of gross PO amount (minus 1%). You may adjust if needed.
                                                            </p>
                                                        </div>
                                                        <div className="w-full sm:w-48">
                                                            <Input
                                                                id="retention-amount-input"
                                                                type="number"
                                                                step="0.01"
                                                                min="0"
                                                                max={poTotal}
                                                                value={retentionAmount}
                                                                disabled={!isDvAccessible}
                                                                onChange={(e) => isDvAccessible && handleRetentionChange(e.target.value)}
                                                                placeholder={poTotal > 0 ? (poTotal * 0.01).toFixed(2) : "0.00"}
                                                                className={cn(
                                                                    "text-right font-medium",
                                                                    (retentionError || errors.retention_amount) && "border-red-500 focus-visible:ring-red-500"
                                                                )}
                                                            />
                                                        </div>
                                                    </div>
                                                    {(retentionError || errors.retention_amount) && (
                                                        <p className="text-xs text-red-500 font-medium">{retentionError || errors.retention_amount}</p>
                                                    )}
                                                </div>
                                            )}

                                            {/* Hints only shown when eligible */}
                                            {isDvAccessible && (
                                                <>
                                                    {/* Hint when LD amount is not yet inputted */}
                                                    {dvTemplate === 'ld_only' && !isLdInputted && (
                                                        <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300 text-xs">
                                                            <Info className="size-4 shrink-0" />
                                                            <span>Enter a value in the <strong>Liquidated Damages (LD) Amount</strong> field (e.g. 0.00 or penalty amount) to enable the <strong>Edit DV in Excel</strong> button.</span>
                                                        </div>
                                                    )}

                                                    {/* Hint when required information is not yet completed for LD template */}
                                                    {dvTemplate === 'ld_only' && isLdInputted && !isDateCompletedFilled && (
                                                        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs">
                                                            <Info className="size-4 shrink-0" />
                                                            <span>Record the full delivery in <strong>Delivery Monitoring</strong> to enable the <strong>Edit DV in Excel</strong> button.</span>
                                                        </div>
                                                    )}

                                                    {/* Hint when required information is not yet completed for Retention template */}
                                                    {dvTemplate === 'retention_only' && !isDateCompletedFilled && (
                                                        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs">
                                                            <Info className="size-4 shrink-0" />
                                                            <span>Record the full delivery in <strong>Delivery Monitoring</strong> to enable the <strong>Edit DV in Excel</strong> button.</span>
                                                        </div>
                                                    )}

                                                    {/* Hint when Date Completed is not yet completed for Neither template */}
                                                    {dvTemplate === 'neither' && !isDateCompletedFilled && (
                                                        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs">
                                                            <Info className="size-4 shrink-0" />
                                                            <span>Record the full delivery in <strong>Delivery Monitoring</strong> to enable the <strong>Edit DV in Excel</strong> button.</span>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                </div>
                            
                            {/* Actions */}
                            <div className="flex justify-between items-center mt-8 pt-4 border-t border-border/50">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => onOpenChange(false)}
                                    disabled={processing}
                                >
                                    Cancel
                                </Button>
                                <div className="flex items-center gap-3">
                                    {canOnlyAttach && newFiles.length > 0 && (
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                setProcessing(true);
                                                uploadNewFiles();
                                            }}
                                            disabled={processing}
                                        >
                                            {processing ? 'Uploading...' : 'Upload Files'}
                                        </Button>
                                    )}
                                    {!isStepLocked(activeTab) && (
                                        <>
                                            {activeTab === 'For Release' && (
                                                <Button
                                                    type="button"
                                                    variant={releaseNotices.length > 0 ? "outline" : "default"}
                                                    onClick={handleRequestNotifyRelease}
                                                    disabled={processing}
                                                    className={cn(
                                                        "gap-2",
                                                        releaseNotices.length === 0 && "bg-primary text-primary-foreground hover:bg-primary/90"
                                                    )}
                                                >
                                                    {releaseMethod === 'email' ? <Mail className="size-4" /> : <Phone className="size-4" />}
                                                    Notify User
                                                </Button>
                                            )}
                                            {isNotifyRequired(activeTab) && !isNotifyDone(activeTab) && (
                                                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                                                    <Info className="size-3.5" />
                                                    Click "{activeTab === 'For Release' ? 'Notify User' : 'Notify Office'}" to enable next step
                                                </span>
                                            )}
                                            {STEPS.indexOf(activeTab) < STEPS.length - 1 && (
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    onClick={handleNextStep}
                                                    disabled={processing}
                                                    className={cn(
                                                        "transition-all duration-300",
                                                        (isStepDone(activeTab) && isNotifyDone(activeTab))
                                                            ? "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
                                                            : "opacity-60 hover:bg-secondary cursor-pointer"
                                                    )}
                                                    title={
                                                        !isNotifyDone(activeTab)
                                                            ? `Click '${activeTab === 'For Release' ? 'Notify User' : 'Notify Office'}' before proceeding to the next step.`
                                                            : !isStepDone(activeTab)
                                                                ? "Please complete the required fields in this step."
                                                                : "Move to next step and auto-save"
                                                    }
                                                >
                                                    {processing ? 'Saving...' : 'Next Step'}
                                                </Button>
                                            )}
                                            <Button type="submit" disabled={processing}>
                                                {processing ? 'Saving...' : 'Save & Exit'}
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
                <Dialog open={releaseReminderOpen} onOpenChange={setReleaseReminderOpen}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Prepare the Disbursement Voucher</DialogTitle>
                            <DialogDescription>
                                Staff reminder: prepare the DV for this Purchase Order within 3 working days.
                            </DialogDescription>
                        </DialogHeader>
                        <p className="text-sm text-muted-foreground">
                            {releaseMethod === 'email'
                                ? 'Continuing will notify the user now. If the DV workflow step is still incomplete after 3 working days, the system will send a follow-up email.'
                                : 'Continuing will log a phone notification. Phone notices do not trigger an automatic email follow-up.'}
                        </p>
                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setReleaseReminderOpen(false)}
                                disabled={processing}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                onClick={handleNotifyRelease}
                                disabled={processing}
                            >
                                {processing ? 'Sending...' : 'Notify User'}
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            </DialogContent>
        </Dialog>
    );
}