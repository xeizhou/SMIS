import { router } from '@inertiajs/react';
import { Check, RefreshCw, ChevronsUpDown, Info, Plus, Maximize2, Minimize2 } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { Alert } from '@/components/ui/alert';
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

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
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

// Defined outside the parent component so it doesn't remount (and drop
// focus) on every parent re-render.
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

// Original searchable dropdown, restored — trigger just shows the
// selected label as text (no chip). The only addition vs. the original
// is an always-visible "Add new" row in the list itself (not just inside
// CommandEmpty), so it's there whether or not the search has results.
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
    // Always show "Add new" once onAddNew is provided — pre-filled with
    // the current query if there's no exact match, otherwise just opens
    // the modal blank (or with the query, if they want to add a near-dup).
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
                                        }}
                                        className="text-primary"
                                    >
                                        <Plus className="mr-2 h-4 w-4" />
                                        {trimmedQuery ? `Add "${trimmedQuery}" as ${addNewLabel}` : `Add ${addNewLabel}`}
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

const emptyForm = {
    po_number: '',
    item_description: '',
    operational_impact: '',
    status: '',
    po_date: '',
    po_received_date: '',
    inclusive_date: '',
    delivery_term: '',
    pr_number: '',
    pr_date: '',
    philgeps_reference_no: '',
    procurement_type: '',
    mode_of_procurement: '',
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
    inspection_entries: [] as any[],
};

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


export default function PurchaseOrderAddForm({
    open,
    onOpenChange,
    suppliers,
    fundClusters,
    offices,
    stockItems,
    itemDescriptions = [],
}: Props) {
    const [data, setData] = useState(emptyForm);
    const [itemStockNos, setItemStockNos] = useState<string[]>([]);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const setError = (field: string, message: string) => setErrors((prev) => ({ ...prev, [field]: message }));
    const clearErrors = (field: string) => setErrors((prev) => { const next = { ...prev }; delete next[field]; return next; });
    const { handleBlur, handleChange: handleValidationChange } = useNativeValidation(errors, setError, clearErrors);
    const [processing, setProcessing] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [refreshingField, setRefreshingField] = useState<string | null>(null);
    const [createdPoNumber, setCreatedPoNumber] = useState<string | null>(null);

    // Supplier quick-add state — lives here (inside the component), not at
    // module scope, so it's properly isolated per form instance.
    const [supplierOptions, setSupplierOptions] = useState<Supplier[]>(suppliers);
    const [quickAddOpen, setQuickAddOpen] = useState(false);
    const [quickAddQuery, setQuickAddQuery] = useState('');

    // Stock item quick-add state — same pattern as supplier quick-add.
    const [stockItemOptions, setStockItemOptions] = useState<StockItemOption[]>(stockItems);
    const [itemQuickAddOpen, setItemQuickAddOpen] = useState(false);
    const [itemQuickAddQuery, setItemQuickAddQuery] = useState('');

    useEffect(() => {
        setStockItemOptions(stockItems);
    }, [stockItems]);

    // Keep local supplier list in sync if the parent passes a fresh
    // `suppliers` prop (e.g. after a manual refresh).
    useEffect(() => {
        setSupplierOptions(suppliers);
    }, [suppliers]);

    const handleRefreshData = (field: string) => {
        setRefreshingField(field);
        router.reload({
            only: ['suppliers', 'fundClusters', 'offices'],
            onFinish: () => setRefreshingField(null),
        });
    };

    const diff = calculateDiff(data.total_amount_abc, data.total_amount_po);
    const responsibilityCenter = calculateResponsibilityCenter(data.fund_cluster_id);
    const officeEmail = offices.find((office) => office.office_code === data.end_user)?.email ?? '';

    const sendOfficeNotification = (poNumber: string, contact: string) => {
        const today = getTodayDateString();
        router.post(`/purchase-orders/${encodeURIComponent(poNumber)}/notify-office`, {
            email: contact,
            contact,
        }, {
            preserveState: true,
            preserveScroll: true,
            onSuccess: () => {
                setData((prev) => ({
                    ...prev,
                    po_vpad_notified_date: today,
                    po_vpad_notified_via: contact,
                }));
                setProcessing(false);
                onOpenChange(false);
                resetForm();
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

    const handleNotifyOffice = () => {
        const contact = data.po_vpad_notified_via.trim() || officeEmail;
        if (!contact) {
            setErrors((prev) => ({ ...prev, po_vpad_notified_via: 'Enter an office email or phone number.' }));
            return;
        }

        if (!data.po_number.trim()) {
            setErrors({ po_number: 'Purchase Order No. is required.' });
            return;
        }

        const prDateError = validatePrDateOrder(data);
        if (prDateError) {
            setErrors((prev) => ({ ...prev, pr_date: prDateError }));
            return;
        }

        setProcessing(true);
        setErrors({});
        const payload = {
            ...data,
            item_stock_nos: itemStockNos,
            total_amount_diff: diff,
            responsibility_center: responsibilityCenter,
        };

        if (createdPoNumber) {
            router.put(`/purchase-orders/${encodeURIComponent(createdPoNumber)}`, payload, {
                onSuccess: () => sendOfficeNotification(createdPoNumber, contact),
                onError: (updateErrors) => {
                    setErrors(updateErrors);
                    setProcessing(false);
                },
            });
            return;
        }

        router.post('/purchase-orders', payload, {
            onSuccess: () => {
                setCreatedPoNumber(data.po_number);
                sendOfficeNotification(data.po_number, contact);
            },
            onError: (createErrors) => {
                setErrors(createErrors);
                setProcessing(false);
            },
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



    const resetForm = () => {
        setData(emptyForm);
        setItemStockNos([]);
        setErrors({});
        setCreatedPoNumber(null);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!data.po_number.trim()) {
            setErrors({ po_number: 'Purchase Order No. is required.' });
            return;
        }

        const prDateError = validatePrDateOrder(data);
        if (prDateError) {
            setErrors((prev) => ({ ...prev, pr_date: prDateError }));
            return;
        }

        setProcessing(true);
        setErrors({});

        const payload = {
            ...data,
            item_stock_nos: itemStockNos,
            total_amount_diff: diff,
            responsibility_center: responsibilityCenter,
        };
        const options = {
            onSuccess: () => {
                onOpenChange(false);
                resetForm();
            },
            onError: (errors: Record<string, string>) => setErrors(errors),
            onFinish: () => setProcessing(false),
        };
        if (createdPoNumber) {
            router.put(`/purchase-orders/${encodeURIComponent(createdPoNumber)}`, payload, options);
        } else {
            router.post('/purchase-orders', payload, options);
        }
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
                                    <DialogTitle>Add Purchase Order Record</DialogTitle>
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
                                        <DatePicker
                                            label="PO Date"
                                            value={data.po_date}
                                            onChange={handleSelectChange('po_date')}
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
                                        <DatePicker
                                            label="PR Date"
                                            value={data.pr_date}
                                            onChange={handleSelectChange('pr_date')}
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
                                                // Clear inclusive_date if switching away from Services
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
                                            title={MESSAGES.numbersAndHyphens}
                                        />
                                        <DatePicker
                                            label="ORS/BURS Date"
                                            value={data.ors_burs_date}
                                            onChange={handleSelectChange('ors_burs_date')}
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
                                        <DatePicker
                                            label="Date Received"
                                            value={data.po_received_date}
                                            onChange={handleSelectChange('po_received_date')}
                                            error={errors.po_received_date}
                                        />
                                        <DatePicker
                                            label="Date forwarded to SMU"
                                            value={data.date_forwarded_to_smu}
                                            onChange={handleSelectChange('date_forwarded_to_smu')}
                                            error={errors.date_forwarded_to_smu}
                                        />
                                        <Field
                                            label="Forwarded By"
                                            name="po_vpad_forwarded_by"
                                            value={data.po_vpad_forwarded_by}
                                            onChange={handleChange}
                                            placeholder="Rob Mor"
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
                                        onNotifiedViaChange={(value) => setData((prev) => ({ ...prev, po_vpad_notified_via: value }))}
                                        onNotify={handleNotifyOffice}
                                        isNotified={Boolean(data.po_vpad_notified_date)}
                                        processing={processing}
                                        dateDisabled
                                        errorDate={errors.po_vpad_notified_date}
                                        errorVia={errors.po_vpad_notified_via}
                                        notifyDisabled={!(data.po_vpad_notified_via.trim() || officeEmail)}
                                        buttonLabel={createdPoNumber ? 'Retry Notification' : 'Notify Office'}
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
                                        {processing ? 'Saving...' : 'Save New Data'}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Supplier Quick-Add — a sibling dialog, not nested inside the lightbox */}
            <SupplierQuickAddModal
                open={quickAddOpen}
                onOpenChange={setQuickAddOpen}
                initialName={quickAddQuery}
                onCreated={(created) => {
                    setSupplierOptions((prev) => [...prev, created]);
                    handleSelectChange('supplier_id')(String(created.supplier_id));
                }}
            />

            <StockItemQuickAddModal
                open={itemQuickAddOpen}
                onOpenChange={setItemQuickAddOpen}
                initialName={itemQuickAddQuery}
                onCreated={(created) => {
                    setStockItemOptions((prev) => [...prev, created]);
                    setItemStockNos((prev) => [...prev, created.stock_no]);
                }}
            />
        </>
    );
}