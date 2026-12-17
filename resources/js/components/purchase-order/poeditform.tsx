import { router } from '@inertiajs/react';
import { RefreshCw, ChevronsUpDown, Check, Plus, Maximize2, Minimize2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import SupplierQuickAddModal from '@/components/suppliers/supplier-quick-add-modal';
import ItemMultiSelect, { type StockItemOption } from '@/components/purchase-order/item-multi-select';
import StockItemQuickAddModal from '@/components/purchase-order/stock-item-quick-add-modal';
import { useNativeValidation } from '@/hooks/useNativeValidation';
import { PATTERNS, MESSAGES, formatPoNumberInput } from '@/lib/validation';
import DatePicker from '@/components/date-picker';
import { DEFAULT_ITEM_DESCRIPTIONS, OPERATIONAL_IMPACT_OPTIONS } from '@/components/purchase-order/po-badges';
import { NotificationCard } from '@/components/office-notification-card';
import { getTodayDateString } from '@/lib/date';

interface Supplier {
    supplier_id: number;
    supplier_name: string;
}

interface FundCluster {
    fund_cluster_id: string;
    fund_description: string | null;
}

interface Office {
    office_code: string;
    office_name: string;
    email: string | null;
}

interface PurchaseOrder {
    po_number: string;
    mode_of_procurement: string | null;
    po_date: string | null;
    po_received_date: string | null;
    item_description?: string | null;
    operational_impact?: string | null;
    status?: string | null;
    delivery_term: number | string | null;
    inclusive_date: string | null;
    pr_number: string | null;
    pr_date: string | null;
    philgeps_reference_no: string | null;
    procurement_type: string | null;
    total_amount_abc: string | number | null;
    total_amount_po: string | number | null;
    fund_cluster_id: string | null;
    ors_burs_no: string | null;
    ors_burs_date: string | null;
    responsibility_center: string | null;
    uacs_object_code: string | null;
    supplier_id: number | string | null;
    end_user: string | null;
    date_forwarded_to_smu: string | null;
    po_vpad_forwarded_by: string | null;
    po_vpad_notified_date?: string | null;
    po_vpad_notified_via?: string | null;
    items?: { stock_no: string }[];
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    purchaseOrder: PurchaseOrder | null;
    suppliers: Supplier[];
    fundClusters: FundCluster[];
    offices: Office[];
    stockItems: StockItemOption[];
    itemDescriptions?: string[];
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
    readOnly?: boolean;
    disabled?: boolean;
}

const labelClass = 'mb-1 block text-sm text-foreground';
const sectionTitleClass = 'text-sm font-semibold text-foreground border-b pb-2 mb-4';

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
    readOnly,
    disabled,
}: FieldProps) {
    return (
        <div>
            <label className={labelClass} htmlFor={name}>
                {label}
                {required && <span className="text-red-500"> *</span>}
            </label>

            {type === 'date' ? (
                <DatePicker
                    id={name}
                    name={name}
                    value={value ?? ''}
                    onChange={(date) => onChange({ target: { name, value: date } } as React.ChangeEvent<HTMLInputElement>)}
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
                        pattern={pattern}
                        title={title}
                        value={value}
                        onChange={onChange}
                        placeholder={placeholder}
                        required={required}
                        readOnly={readOnly}
                        disabled={disabled}
                        className={cn(error && 'border-red-500')}
                    />
                    {error && <p className="mt-1 text-[11px] font-medium text-red-500">{error}</p>}
                </>
            )}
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
    onAddNew?: (query: string) => void;
    addNewLabel?: string;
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
    onAddNew,
    addNewLabel = 'new item',
}: SearchableSelectProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');

    const selectedLabel = options.find((o) => o.value === value)?.label;

    const trimmedQuery = query.trim();
    const hasExactMatch = options.some(
        (o) => o.label.trim().toLowerCase() === trimmedQuery.toLowerCase()
    );
    const showAddNew = !!onAddNew && !hasExactMatch;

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
                            'w-full justify-between font-normal flex items-center',
                            !selectedLabel && 'text-muted-foreground',
                            error && 'border-red-500'
                        )}
                    >
                        <span className="truncate flex-1 text-left mr-2">
                            {selectedLabel || placeholder}
                        </span>
                        <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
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
                                    No results found.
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

const PO_STATUS_OPTIONS = [
    { value: 'none', label: '-- None --' },
    { value: 'Delivered', label: 'Delivered' },
    { value: 'Cancelled', label: 'Cancelled' },
];

const PROCUREMENT_TYPE_OPTIONS = [
    { value: 'Services', label: 'Services' },
    { value: 'Items', label: 'Item/s' },
];

const MODE_OF_PROCUREMENT_OPTIONS = [
    { value: 'SMALL VALUE PROCUREMENT', label: 'SMALL VALUE PROCUREMENT' },
    { value: 'SHOPPING', label: 'SHOPPING' },
    { value: 'PUBLIC BIDDING', label: 'PUBLIC BIDDING' },
];

function calculateDiff(abc: string, po: string) {
    const abcValue = parseFloat(abc);
    const poValue = parseFloat(po);

    const safeAbc = Number.isNaN(abcValue) ? 0 : abcValue;
    const safePo = Number.isNaN(poValue) ? 0 : poValue;

    return safeAbc - safePo;
}

function calculateResponsibilityCenter(fundClusterId: string) {
    return fundClusterId || '';
}

function toDateInputValue(value: string | null | undefined): string {
    if (!value) return '';
    try {
        const date = new Date(value);
        if (isNaN(date.getTime())) return '';
        return date.toISOString().split('T')[0];
    } catch {
        return '';
    }
}

function toFormData(po: PurchaseOrder | null) {
    if (!po) {
        return {
            po_number: '',
            item_description: '',
            operational_impact: '',
            status: '',
            mode_of_procurement: '',
            po_date: '',
            po_received_date: '',
            delivery_term: '',
            inclusive_date: '',
            pr_number: '',
            pr_date: '',
            philgeps_reference_no: '',
            procurement_type: '',
            total_amount_abc: '',
            total_amount_po: '',
            fund_cluster_id: '',
            ors_burs_no: '',
            ors_burs_date: '',
            responsibility_center: '',
            uacs_object_code: '',
            supplier_id: '',
            end_user: '',
            date_forwarded_to_smu: '',
            po_vpad_forwarded_by: '',
            po_vpad_notified_date: '',
            po_vpad_notified_via: '',
        };
    }

    return {
        po_number: po.po_number ?? '',
        item_description: po.item_description ?? '',
        operational_impact: po.operational_impact?.toUpperCase() ?? '',
        status: po.status ?? '',
        mode_of_procurement: po.mode_of_procurement ?? '',
        po_date: toDateInputValue(po.po_date),
        po_received_date: toDateInputValue(po.po_received_date),
        delivery_term: po.delivery_term !== null && po.delivery_term !== undefined ? String(po.delivery_term) : '',
        inclusive_date: po.inclusive_date ?? '',
        pr_number: po.pr_number ?? '',
        pr_date: toDateInputValue(po.pr_date),
        philgeps_reference_no: po.philgeps_reference_no ?? '',
        procurement_type: po.procurement_type ?? '',
        total_amount_abc: po.total_amount_abc !== null && po.total_amount_abc !== undefined ? String(po.total_amount_abc) : '',
        total_amount_po: po.total_amount_po !== null && po.total_amount_po !== undefined ? String(po.total_amount_po) : '',
        fund_cluster_id: po.fund_cluster_id ?? '',
        ors_burs_no: po.ors_burs_no ?? '',
        ors_burs_date: toDateInputValue(po.ors_burs_date),
        responsibility_center: po.responsibility_center ?? '',
        uacs_object_code: po.uacs_object_code ?? '',
        supplier_id: po.supplier_id !== null && po.supplier_id !== undefined ? String(po.supplier_id) : '',
        end_user: po.end_user ?? '',
        date_forwarded_to_smu: toDateInputValue(po.date_forwarded_to_smu),
        po_vpad_forwarded_by: po.po_vpad_forwarded_by ?? '',
        po_vpad_notified_date: toDateInputValue(po.po_vpad_notified_date ?? null),
        po_vpad_notified_via: po.po_vpad_notified_via ?? '',
    };
}

export default function PurchaseOrderEditForm({
    open,
    onOpenChange,
    purchaseOrder,
    suppliers,
    fundClusters,
    offices,
    stockItems,
    itemDescriptions = [],
}: Props) {
    const [data, setData] = useState(() => toFormData(purchaseOrder));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const setError = (field: string, message: string) => setErrors((prev) => ({ ...prev, [field]: message }));
    const clearErrors = (field: string) => setErrors((prev) => { const next = { ...prev }; delete next[field]; return next; });
    const { handleBlur, handleChange: handleValidationChange } = useNativeValidation(errors, setError, clearErrors);
    const [processing, setProcessing] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [itemStockNos, setItemStockNos] = useState<string[]>([]);
    const [refreshingField, setRefreshingField] = useState<string | null>(null);
    // Supplier quick-add state
    const [supplierOptions, setSupplierOptions] = useState<Supplier[]>(suppliers);
    const [quickAddOpen, setQuickAddOpen] = useState(false);
    const [quickAddQuery, setQuickAddQuery] = useState('');

    // Stock item quick-add state
    const [stockItemOptions, setStockItemOptions] = useState<StockItemOption[]>(stockItems);
    const [itemQuickAddOpen, setItemQuickAddOpen] = useState(false);
    const [itemQuickAddQuery, setItemQuickAddQuery] = useState('');

    useEffect(() => {
        setSupplierOptions(suppliers);
    }, [suppliers]);

    useEffect(() => {
        setStockItemOptions(stockItems);
    }, [stockItems]);

    const handleRefreshData = (field: string) => {
        setRefreshingField(field);
        router.reload({
            only: ['suppliers', 'fundClusters', 'offices'],
            onFinish: () => setRefreshingField(null),
        });
    };

    // Re-sync form state whenever a different PO is opened for editing
    useEffect(() => {
        if (open) {
            setData(toFormData(purchaseOrder));
            setErrors({});
            setShowConfirmModal(false);
            setItemStockNos(purchaseOrder?.items?.map((i) => i.stock_no) ?? []);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, purchaseOrder]);

    const diff = calculateDiff(data.total_amount_abc, data.total_amount_po);
    const responsibilityCenter = calculateResponsibilityCenter(data.fund_cluster_id);

    const originalPoNumber = purchaseOrder?.po_number ?? '';
    const poNumberChanged = data.po_number.trim() !== originalPoNumber.trim();
    const officeEmail = offices.find((office) => office.office_code === data.end_user)?.email ?? '';

    const handleNotifyOffice = () => {
        if (!purchaseOrder) return;

        const contact = data.po_vpad_notified_via.trim() || officeEmail;
        if (!contact) {
            setErrors((prev) => ({ ...prev, po_vpad_notified_via: 'Enter an office email or phone number.' }));
            return;
        }

        setProcessing(true);
        router.post(`/purchase-orders/${encodeURIComponent(purchaseOrder.po_number)}/notify-office`, {
            email: contact,
            contact,
        }, {
            preserveState: true,
            preserveScroll: true,
            onSuccess: () => {
                setData((prev) => ({
                    ...prev,
                    po_vpad_notified_date: getTodayDateString(),
                    po_vpad_notified_via: contact,
                }));
            },
            onError: (notifyErrors) => {
                setErrors({
                    ...notifyErrors,
                    po_vpad_notified_via: notifyErrors.email || notifyErrors.contact || 'Unable to notify the office.',
                });
            },
            onFinish: () => setProcessing(false),
        });
    };

    const validatePrDateOrder = (formData: typeof data): string | null => {
        if (!formData.pr_date) return null;
        if (formData.po_date && formData.pr_date > formData.po_date) {
            return 'The PR Date cannot be later than the PO Date.';
        }
        if (formData.ors_burs_date && formData.pr_date > formData.ors_burs_date) {
            return 'The PR Date cannot be later than the ORS/BURS Date.';
        }
        return null;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const fieldName = e.target.name;
        const nextData = {
            ...data,
            [fieldName]: e.target.value,
        };
        setData(nextData);

        setErrors((prev) => {
            const next = { ...prev };
            delete next[fieldName];

            if (fieldName === 'pr_date' || fieldName === 'po_date' || fieldName === 'ors_burs_date') {
                const prError = validatePrDateOrder(nextData);
                if (prError) {
                    next.pr_date = prError;
                } else if (next.pr_date && (next.pr_date.includes('PO Date') || next.pr_date.includes('ORS/BURS Date'))) {
                    delete next.pr_date;
                }
            }
            return next;
        });
    };

    const handleSelectChange = (name: string) => (value: string) => {
        setData({
            ...data,
            [name]: value,
        });
        if (errors[name]) {
            setErrors((prev) => {
                const next = { ...prev };
                delete next[name];
                return next;
            });
        }
    };

    const submitUpdate = () => {
        if (!purchaseOrder) return;

        setProcessing(true);

        router.put(
            `/purchase-orders/${encodeURIComponent(purchaseOrder.po_number)}`,
            {
                ...data,
                item_stock_nos: itemStockNos,
                total_amount_diff: diff,
                responsibility_center: responsibilityCenter,
            },
            {
                onSuccess: () => {
                    onOpenChange(false);
                },
                onError: (errors) => setErrors(errors),
                onFinish: () => setProcessing(false),
            }
        );
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!purchaseOrder) return;

        if (!data.po_number.trim()) {
            setErrors({ po_number: 'Purchase Order No. is required.' });
            return;
        }

        const prDateError = validatePrDateOrder(data);
        if (prDateError) {
            setErrors((prev) => ({ ...prev, pr_date: prDateError }));
            return;
        }

        if (poNumberChanged) {
            setShowConfirmModal(true);
            return;
        }

        submitUpdate();
    };

    const confirmAndSubmit = () => {
        setShowConfirmModal(false);
        submitUpdate();
    };

    const handlePoNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setData((prev) => ({
            ...prev,
            po_number: formatPoNumberInput(e.target.value),
        }));
        if (errors.po_number) {
            setErrors((prev) => {
                const next = { ...prev };
                delete next.po_number;
                return next;
            });
        }
    };

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent
                    className={cn(
                        "p-0 overflow-hidden bg-background transition-all duration-200 flex flex-col",
                        isFullscreen
                            ? "!fixed !inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 !w-screen !h-screen !max-w-none !max-h-none !rounded-none !border-0 z-50"
                            : "w-[95vw] max-h-[95vh] rounded-lg border shadow-lg"
                    )}
                    style={isFullscreen ? undefined : { maxWidth: '1200px' }}
                >
                    <div className={cn("w-full overflow-y-auto min-h-0", isFullscreen ? "flex-1 h-full" : "max-h-[95vh]")}>
                        <div className={cn("p-6", isFullscreen && "max-w-7xl mx-auto w-full")}>
                            <DialogHeader>
                                <div className="flex items-center justify-between pr-8">
                                    <DialogTitle>Edit Purchase Order Record</DialogTitle>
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

                            <form onSubmit={handleSubmit} onBlur={handleBlur} onChange={handleValidationChange} noValidate className="mt-6 space-y-8">
                                {/* Section: Purchase Order Details */}
                                <div>
                                    <h3 className={sectionTitleClass}>Purchase Order Details</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <Field
                                            label="Purchase Order No."
                                            name="po_number"
                                            value={data.po_number}
                                            onChange={handlePoNumberChange}
                                            error={errors.po_number}
                                            placeholder="2026-01-0001"
                                            pattern={PATTERNS.poNo.source}
                                            title={MESSAGES.numbersAndHyphens}
                                            required
                                        />
                                        <Field
                                            label="PO Date"
                                            name="po_date"
                                            type="date"
                                            value={data.po_date}
                                            onChange={handleChange}
                                            error={errors.po_date}
                                        />
                                        <Field
                                            label="PR No."
                                            name="pr_number"
                                            value={data.pr_number}
                                            onChange={handleChange}
                                            error={errors.pr_number}
                                            placeholder="20XX-0X-XXXX"
                                            pattern={PATTERNS.prNo.source}
                                            title={MESSAGES.numbersAndHyphens}
                                        />
                                        <Field
                                            label="PR Date"
                                            name="pr_date"
                                            type="date"
                                            value={data.pr_date}
                                            onChange={handleChange}
                                            error={errors.pr_date}
                                        />
                                        <Field
                                            label="Delivery Term (Days)"
                                            name="delivery_term"
                                            type="number"
                                            value={data.delivery_term}
                                            onChange={handleChange}
                                            error={errors.delivery_term}
                                            placeholder="e.g. 15"
                                        />
                                        {data.procurement_type === 'Services' ? (
                                            <Field
                                                label="Inclusive Date"
                                                name="inclusive_date"
                                                value={data.inclusive_date}
                                                onChange={handleChange}
                                                error={errors.inclusive_date}
                                                placeholder="e.g. Jan 1 - Jan 15, 2026"
                                                pattern={PATTERNS.inclusiveDate.source}
                                                title={MESSAGES.inclusiveDate}
                                            />
                                        ) : (
                                            <div className="hidden md:block" />
                                        )}
                                        <SearchableSelect
                                            label="Item Description"
                                            value={data.item_description}
                                            onChange={handleSelectChange('item_description')}
                                            error={errors.item_description}
                                            placeholder="Select item description..."
                                            options={Array.from(new Set([...DEFAULT_ITEM_DESCRIPTIONS, ...itemDescriptions, data.item_description]))
                                                .filter(Boolean)
                                                .map((desc) => ({ value: desc, label: desc }))}
                                            onAddNew={(query) => {
                                                if (query) handleSelectChange('item_description')(query);
                                            }}
                                            addNewLabel="item description"
                                        />
                                        <SelectField
                                            label="Operational Impact"
                                            value={data.operational_impact}
                                            onChange={handleSelectChange('operational_impact')}
                                            error={errors.operational_impact}
                                            placeholder="Select impact..."
                                            options={OPERATIONAL_IMPACT_OPTIONS.map(({ value, label }) => ({ value, label }))}
                                        />
                                        <SelectField
                                            label="Type of Procurement"
                                            value={data.procurement_type}
                                            onChange={(value) => {
                                                handleSelectChange('procurement_type')(value);
                                                if (value !== 'Services') {
                                                    setData((prev) => ({ ...prev, procurement_type: value, inclusive_date: '' }));
                                                }
                                            }}
                                            error={errors.procurement_type}
                                            placeholder="-- Select Type --"
                                            options={PROCUREMENT_TYPE_OPTIONS}
                                        />
                                        <SelectField
                                            label="Status"
                                            value={data.status}
                                            onChange={(value) => handleSelectChange('status')(value === 'none' ? '' : value)}
                                            error={errors.status}
                                            placeholder="-- Select Status --"
                                            options={PO_STATUS_OPTIONS}
                                        />
                                    </div>
                                </div>

                                {/* Section: Financial Details */}
                                <div>
                                    <h3 className={sectionTitleClass}>Financial Details</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                        <Field
                                            label="Total Amount PO"
                                            name="total_amount_po"
                                            type="number"
                                            value={data.total_amount_po}
                                            onChange={handleChange}
                                            error={errors.total_amount_po}
                                            placeholder="Amount of the Budget"
                                        />
                                        <SelectField
                                            label="Fund Cluster"
                                            value={data.fund_cluster_id}
                                            onChange={handleSelectChange('fund_cluster_id')}
                                            error={errors.fund_cluster_id}
                                            placeholder="-- Select Fund Cluster --"
                                            options={fundClusters.map((fc) => ({
                                                value: fc.fund_cluster_id,
                                                label: fc.fund_cluster_id,
                                            }))}
                                            onRefresh={() => handleRefreshData('fund_cluster')}
                                            isRefreshing={refreshingField === 'fund_cluster'}
                                        />
                                        <Field
                                            label="ORS/BUR No."
                                            name="ors_burs_no"
                                            value={data.ors_burs_no}
                                            onChange={handleChange}
                                            error={errors.ors_burs_no}
                                            placeholder="00-000000-2025-00-0000"
                                            pattern={PATTERNS.orsBursNo.source}
                                            title={MESSAGES.orsBursNo}
                                        />
                                        <Field
                                            label="ORS/BURS Date"
                                            name="ors_burs_date"
                                            type="date"
                                            value={data.ors_burs_date}
                                            onChange={handleChange}
                                            error={errors.ors_burs_date}
                                        />
                                        <div>
                                            <label className={labelClass}>Responsibility Center</label>
                                            <Input
                                                value={responsibilityCenter}
                                                readOnly
                                                className="bg-muted text-muted-foreground"
                                                placeholder="Fund Cluster"
                                            />
                                            {errors.responsibility_center && (
                                                <p className="mt-1 text-[11px] text-red-500 font-medium">{errors.responsibility_center}</p>
                                            )}
                                        </div>
                                        <Field
                                            label="UACS Object Code"
                                            name="uacs_object_code"
                                            value={data.uacs_object_code}
                                            onChange={handleChange}
                                            error={errors.uacs_object_code}
                                            placeholder="00000000"
                                            pattern={PATTERNS.uacsObjectCode.source}
                                            title={MESSAGES.numbersOnly}
                                        />
                                    </div>
                                </div>

                                {/* Section: Routing & Processing */}
                                <div>
                                    <h3 className={sectionTitleClass}>Routing & Processing</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                        <SearchableSelect
                                            label="Supplier"
                                            value={data.supplier_id as string}
                                            onChange={handleSelectChange('supplier_id')}
                                            error={errors.supplier_id}
                                            placeholder="Search Supplier..."
                                            options={supplierOptions.map((s) => ({
                                                value: String(s.supplier_id),
                                                label: s.supplier_name,
                                            }))}
                                            onRefresh={() => handleRefreshData('supplier')}
                                            isRefreshing={refreshingField === 'supplier'}
                                            onAddNew={(query) => {
                                                setQuickAddQuery(query);
                                                setQuickAddOpen(true);
                                            }}
                                            addNewLabel="new supplier"
                                        />
                                        <SearchableSelect
                                            label="End User"
                                            value={data.end_user}
                                            onChange={handleSelectChange('end_user')}
                                            error={errors.end_user}
                                            placeholder="Search End User..."
                                            options={offices.map((o) => ({
                                                value: o.office_code,
                                                label: o.office_code,
                                            }))}
                                            onRefresh={() => handleRefreshData('end_user')}
                                            isRefreshing={refreshingField === 'end_user'}
                                        />
                                        <Field
                                            label="Date Received"
                                            name="po_received_date"
                                            type="date"
                                            value={data.po_received_date}
                                            onChange={handleChange}
                                            error={errors.po_received_date}
                                        />
                                        <Field
                                            label="Date forwarded to SMU"
                                            name="date_forwarded_to_smu"
                                            type="date"
                                            value={data.date_forwarded_to_smu}
                                            onChange={handleChange}
                                            error={errors.date_forwarded_to_smu}
                                        />
                                        <Field
                                            label="Forwarded By"
                                            name="po_vpad_forwarded_by"
                                            value={data.po_vpad_forwarded_by}
                                            onChange={handleChange}
                                            error={errors.po_vpad_forwarded_by}
                                            pattern={PATTERNS.nameOrOffice.source}
                                            title={MESSAGES.names}
                                        />
                                    </div>
                                    <NotificationCard
                                        className="mt-4"
                                        title="Office Notification (VPAD)"
                                        description="Notify the VPAD office via email or phone number."
                                        notifiedDate={data.po_vpad_notified_date}
                                        notifiedVia={data.po_vpad_notified_via || officeEmail}
                                        onNotifiedDateChange={(value) => handleSelectChange('po_vpad_notified_date')(value)}
                                        onNotifiedViaChange={(value) => {
                                            setData((prev) => ({ ...prev, po_vpad_notified_via: value }));
                                            clearErrors('po_vpad_notified_via');
                                        }}
                                        onNotify={handleNotifyOffice}
                                        isNotified={Boolean(data.po_vpad_notified_date)}
                                        processing={processing}
                                        dateDisabled
                                        errorDate={errors.po_vpad_notified_date}
                                        errorVia={errors.po_vpad_notified_via}
                                        notifyDisabled={!(data.po_vpad_notified_via.trim() || officeEmail)}
                                    />
                                </div>

                                <div className="mt-8 flex justify-end gap-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => onOpenChange(false)}
                                    >
                                        Cancel
                                    </Button>

                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        style={{ backgroundColor: '#370001' }}
                                    >
                                        {processing ? 'Saving...' : 'Save Changes'}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Confirmation Dialog when PO Number changed */}
            <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Confirm PO Number Change</DialogTitle>
                    </DialogHeader>
                    <p className="text-sm text-muted-foreground">
                        Are you sure you want to change the Purchase Order No. from{' '}
                        <strong>{originalPoNumber}</strong> to <strong>{data.po_number}</strong>?
                        This will update linked records.
                    </p>
                    <div className="mt-4 flex justify-end gap-3">
                        <Button type="button" variant="outline" onClick={() => setShowConfirmModal(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={confirmAndSubmit}
                            style={{ backgroundColor: '#370001' }}
                            disabled={processing}
                        >
                            Confirm & Save
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Quick Add Modals */}
            <SupplierQuickAddModal
                open={quickAddOpen}
                onOpenChange={setQuickAddOpen}
                initialName={quickAddQuery}
                onCreated={(newSupplier) => {
                    setSupplierOptions((prev) => [newSupplier, ...prev]);
                    setData((prev) => ({ ...prev, supplier_id: String(newSupplier.supplier_id) }));
                }}
            />

            <StockItemQuickAddModal
                open={itemQuickAddOpen}
                onOpenChange={setItemQuickAddOpen}
                initialName={itemQuickAddQuery}
                onCreated={(newStockItem) => {
                    setStockItemOptions((prev) => [newStockItem, ...prev]);
                    setItemStockNos((prev) => [...prev, newStockItem.stock_no]);
                }}
            />

        </>
    );
}