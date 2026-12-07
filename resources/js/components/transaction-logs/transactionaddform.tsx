import { router } from '@inertiajs/react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useState, useEffect } from 'react';
import { Check, ChevronsUpDown, RefreshCw, PackageCheck, PackageX, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import DatePicker from '@/components/date-picker';
import StockItemQuickAddModal from '@/components/purchase-order/stock-item-quick-add-modal';
import ItemSingleSelect from '@/components/regspi-monitoring/item-single-select';

interface Unit {
    unitID: number;
    unit_name: string;
    unit_short_name: string;
}

interface FundCluster {
    fund_cluster_id: string;
    fund_description: string;
}

interface Office {
    office_code: string;
    office_name: string;
    entity_name: string;
}

interface StockItem {
    stock_no: string;
    item_name: string;
    description: string | null;
    fund_cluster_id: string | null;
    available_stock?: number;
    units?: {
        unitID: number;
        pivot?: {
            is_default: boolean;
        };
    }[];
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    units: Unit[];
    fundClusters: FundCluster[];
    offices: Office[];
    stockItems: StockItem[];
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
    min?: string;

    onRefresh?: () => void;
    isRefreshing?: boolean;
}

const labelClass = 'mb-1 block text-sm font-medium text-foreground';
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
    min,
    onRefresh,
    isRefreshing = false,
}: FieldProps) {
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

            <Input
                type={type}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                min={min}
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
    disabled?: boolean;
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
    disabled = false,
    options,
    onRefresh,
    isRefreshing = false,
}: SelectFieldProps) {
    return (
        <div>
            <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium text-foreground">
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

            <Select value={value} onValueChange={onChange} disabled={disabled}>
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
                <label className="text-sm font-medium text-foreground">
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
                            'w-full justify-between font-normal overflow-hidden',
                            !selectedLabel && 'text-muted-foreground',
                            error && 'border-red-500'
                        )}
                    >
                        <span className="truncate text-left">
                            {selectedLabel || placeholder}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>

                <PopoverContent className="p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
                    <Command
                        filter={(value, search) => {
                            return value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
                        }}
                    >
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

const TRANSACTION_TYPE_OPTIONS = [
    { value: 'ISSUE', label: 'ISSUE' },
    { value: 'RECEIVE', label: 'RECEIVE' },
];

const getEmptyForm = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return {
        transaction_type: '',
        fund_cluster: '',
        transaction_date: `${year}-${month}-${day}`,
        item_name: '',
        description: '',
        unitID: '',
        reference: '',
        quantity: '0',
        office_code: 'SMU',
    };
};

export default function TransactionAddForm({
    open,
    onOpenChange,
    units,
    fundClusters,
    offices,
    stockItems,
}: Props) {
    const [refreshingField, setRefreshingField] = useState<string | null>(null);

    const handleRefreshData = (field: string) => {
        setRefreshingField(field);
        router.reload({
            only: ['stockItems', 'fundClusters', 'offices', 'units'],
            onFinish: () => setRefreshingField(null),
        });
    };

    const [data, setData] = useState(getEmptyForm());
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [processing, setProcessing] = useState(false);

    // Tracks the selected stock item by its unique stock_no, since
    // item_name alone can collide (e.g. two "RTX 3060" variants with
    // different descriptions). Never sent to the backend — item_name
    // and description are what's actually submitted.
    const [selectedStockNo, setSelectedStockNo] = useState('');
    const [createdUnit, setCreatedUnit] = useState<Unit | null>(null);
    const [createdItem, setCreatedItem] = useState<any>(null);
    const [itemQuickAddOpen, setItemQuickAddOpen] = useState(false);
    const [itemQuickAddQuery, setItemQuickAddQuery] = useState('');

    // States for consecutive saves
    const [submitAction, setSubmitAction] = useState<'close' | 'continue'>('close');
    const [savedCount, setSavedCount] = useState(0);

    useEffect(() => {
        if (open) {
            const smuOffice = offices.find((o) => o.office_code.toUpperCase() === 'SMU')?.office_code ?? 'SMU';
            setData({ ...getEmptyForm(), office_code: smuOffice });
            setErrors({});
            setSubmitAction('close');
            setSavedCount(0); // Reset the count every time the modal opens
            setSelectedStockNo('');
            setCreatedUnit(null);
            setCreatedItem(null);
        }
    }, [open, offices]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type } = e.target;

        if (type === 'number' && value !== '' && Number(value) < 0) {
            return;
        }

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

    const handleItemSelect = (stockNo: string | null, itemName: string | null) => {
        const selected = stockItems.find((s) => s.stock_no === stockNo);
        const justCreated =
            createdItem && createdItem.stock_no === stockNo ? createdItem : null;

        let defaultUnitID = '';
        if (selected?.units && selected.units.length > 0) {
            const defUnit =
                selected.units.find((u) => u.pivot?.is_default) || selected.units[0];
            defaultUnitID = String(defUnit.unitID);
        } else if (justCreated) {
            defaultUnitID = String(justCreated.unitID);
        }

        setSelectedStockNo(stockNo ?? '');
        setData((prev) => ({
            ...prev,
            item_name: itemName ?? selected?.item_name ?? justCreated?.item_name ?? '',
            description: selected?.description ?? justCreated?.description ?? '',
            unitID: defaultUnitID,
            fund_cluster: selected?.fund_cluster_id ?? prev.fund_cluster,
        }));

        if (errors.item_name || errors.stock_no) {
            setErrors((prev) => {
                const next = { ...prev };
                delete next.item_name;
                delete next.stock_no;
                return next;
            });
        }
    };

    // Derived: currently selected stock item + its available balance
    const selectedItem = stockItems.find((s) => s.stock_no === selectedStockNo);
    const unitEditable =
        !!selectedItem && !(selectedItem.units && selectedItem.units.length > 0);
    const availableStock = selectedItem?.available_stock ?? null;

    const isOverStock =
        data.transaction_type === 'ISSUE' &&
        availableStock !== null &&
        Number(data.quantity) > availableStock;

    const handleSubmit = (e: React.FormEvent) => {
                e.preventDefault();

                if (isOverStock) {
                    return;
                }

                setProcessing(true);

                router.post('/transaction-logs', {
                    ...data,
                    stock_no: selectedStockNo,
                }, {
                    onSuccess: () => {
                setSavedCount((prev) => prev + 1); // Increment count on success

                if (submitAction === 'close') {
                    onOpenChange(false);
                    const smuOffice = offices.find((o) => o.office_code.toUpperCase() === 'SMU')?.office_code ?? 'SMU';
                    setData({ ...getEmptyForm(), office_code: smuOffice });
                    setSelectedStockNo('');
                } else {
                    setData((prev) => ({
                        ...prev,
                        item_name: '',
                        description: '',
                        unitID: '',
                        quantity: '0',
                    }));
                    setSelectedStockNo('');
                }
                setErrors({});
            },
            onError: (errors) => setErrors(errors),
            onFinish: () => setProcessing(false),
        });
    };

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="max-h-[90vh] overflow-hidden p-0 w-[95vw]" style={{ maxWidth: '1000px' }}>
                    <ScrollArea className="max-h-[95vh] w-full">
                        <div className="p-6">
                            <DialogHeader>
                                <DialogTitle>Add Transaction Log Record</DialogTitle>
                            </DialogHeader>

                            <form onSubmit={handleSubmit} className="mt-4 space-y-8">
                                {/* Section: General Information */}
                                <div>
                                    <h3 className={sectionTitleClass}>General Information</h3>
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                        <SelectField
                                            label="Transaction Type"
                                            value={data.transaction_type}
                                            onChange={handleSelectChange('transaction_type')}
                                            error={errors.transaction_type}
                                            required
                                            placeholder="-- Select Type --"
                                            options={TRANSACTION_TYPE_OPTIONS}
                                        />
                                        <DatePicker
                                            label="Transaction Date"
                                            value={data.transaction_date}
                                            onChange={handleSelectChange('transaction_date')}
                                            error={errors.transaction_date}
                                            required
                                        />
                                        <Field
                                            label="Reference"
                                            name="reference"
                                            value={data.reference}
                                            onChange={handleChange}
                                            error={errors.reference}
                                            required
                                            placeholder="e.g. RIS No. or PO No."
                                        />
                                    </div>
                                </div>

                                {/* Section: Item Details */}
                                <div>
                                    <h3 className={sectionTitleClass}>Item Details</h3>
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                        <ItemSingleSelect
                                            label="Item Name"
                                            value={selectedStockNo || null}
                                            fallbackLabel={data.item_name || null}
                                            onChange={handleItemSelect}
                                            options={(stockItems as any) || []}
                                            error={errors.item_name}
                                            placeholder="Search stock items..."
                                            onAddNew={(q: string) => {
                                                setItemQuickAddQuery(q);
                                                setItemQuickAddOpen(true);
                                            }}
                                        />
                                        <SelectField
                                            label="Unit"
                                            value={data.unitID}
                                            onChange={(v) => {
                                                if (v) handleSelectChange('unitID')(v); // ignore the empty reset from Radix
                                            }}
                                            error={errors.unitID}
                                            required
                                            disabled={!unitEditable}
                                            onRefresh={unitEditable ? () => handleRefreshData('units') : undefined}
                                            isRefreshing={refreshingField === 'units'}
                                            placeholder="-- Select Unit --"
                                            options={Array.from(
                                                new Map(
                                                    [...units, ...(createdUnit ? [createdUnit] : [])].map((unit) => [
                                                        String(unit.unitID),
                                                        {
                                                            value: String(unit.unitID),
                                                            label: `${unit.unit_name} (${unit.unit_short_name})`,
                                                        },
                                                    ])
                                                ).values()
                                            )}
                                        />
                                        <div>
                                            <Field
                                                label="Quantity"
                                                name="quantity"
                                                type="number"
                                                min="0"
                                                value={data.quantity}
                                                onChange={handleChange}
                                                error={
                                                    isOverStock
                                                        ? `Cannot issue more than available stock (${availableStock}).`
                                                        : errors.quantity
                                                }
                                                required
                                            />
                                            {data.transaction_type === 'ISSUE' && availableStock !== null && (
                                                <div
                                                    className={cn(
                                                        'mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                                                        isOverStock
                                                            ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400'
                                                            : availableStock === 0
                                                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
                                                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                                                    )}
                                                >
                                                    {isOverStock ? (
                                                        <PackageX className="size-3.5" />
                                                    ) : availableStock === 0 ? (
                                                        <AlertTriangle className="size-3.5" />
                                                    ) : (
                                                        <PackageCheck className="size-3.5" />
                                                    )}
                                                    <span>
                                                        {isOverStock
                                                            ? `Exceeds available stock (${availableStock})`
                                                            : `Available stock: ${availableStock}`}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Section: Allocation */}
                                <div>
                                    <h3 className={sectionTitleClass}>Allocation</h3>
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        <SelectField
                                            label="Fund Cluster"
                                            value={data.fund_cluster}
                                            onChange={handleSelectChange('fund_cluster')}
                                            error={errors.fund_cluster}
                                            required
                                            placeholder="-- Select Fund Cluster --"
                                            options={fundClusters.map((fc) => ({
                                                value: fc.fund_cluster_id,
                                                label: `${fc.fund_cluster_id}`,
                                            }))}
                                            onRefresh={() => handleRefreshData('fundClusters')}
                                            isRefreshing={refreshingField === 'fundClusters'}
                                        />
                                        <SearchableSelect
                                            label="Office"
                                            value={data.office_code}
                                            onChange={handleSelectChange('office_code')}
                                            error={errors.office_code}
                                            required
                                            placeholder="Search office..."
                                            options={offices.map((office) => ({
                                                value: office.office_code,
                                                label: `${office.office_code}`,
                                            }))}
                                            onRefresh={() => handleRefreshData('offices')}
                                            isRefreshing={refreshingField === 'offices'}
                                        />
                                    </div>
                                </div>

                                {/* Footer / Actions */}
                                <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                    <div>
                                        {savedCount > 0 && (
                                            <div className="flex items-center gap-1.5 text-sm font-medium text-green-600 bg-green-50 px-3 py-1.5 rounded-md">
                                                <Check className="size-4" />
                                                {savedCount} transaction(s) saved.
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap justify-end gap-3">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => onOpenChange(false)}
                                        >
                                            Cancel
                                        </Button>

                                        <Button
                                            type="submit"
                                            variant="outline"
                                            disabled={processing || isOverStock}
                                            onClick={() => setSubmitAction('continue')}
                                            className="border-[#612A35] text-[#612A35] hover:bg-[#612A35] hover:text-white"
                                        >
                                            {processing && submitAction === 'continue' ? 'Saving...' : '+ Save Transaction'}
                                        </Button>

                                        <Button
                                            type="submit"
                                            disabled={processing || isOverStock}
                                            onClick={() => setSubmitAction('close')}
                                            className="bg-[#612A35] hover:bg-[#612A35]/90 disabled:opacity-50 disabled:hover:bg-[#612A35] text-white"
                                        >
                                            {processing && submitAction === 'close' ? 'Saving...' : 'Save Transaction'}
                                        </Button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </ScrollArea>
                </DialogContent>
            </Dialog>

            <StockItemQuickAddModal
                requireUnit
                open={itemQuickAddOpen}
                onOpenChange={setItemQuickAddOpen}
                initialName={itemQuickAddQuery}
                onCreated={(newItem: any) => {
                    handleRefreshData('stockItems');
                    setCreatedItem(newItem);
                    setSelectedStockNo(newItem.stock_no);
                      setCreatedUnit(
                        newItem.unitID
                            ? { unitID: newItem.unitID, unit_name: newItem.unit_name, unit_short_name: newItem.unit_short_name }
                            : null,
                    );
                    setData((prev) => ({
                        ...prev,
                        item_name: newItem.item_name,
                        description: newItem.description ?? '',
                        unitID: newItem.unitID ? String(newItem.unitID) : '',
                    }));
                }}
            />
        </>
    );
    
}