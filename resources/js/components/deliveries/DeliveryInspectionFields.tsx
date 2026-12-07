import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import DatePicker from '@/components/date-picker';
import { Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PATTERNS, MESSAGES } from '@/lib/validation';
import { toDateInputValue } from '@/lib/date';

export interface InspectionGroup {
    iar_number: string;
    inspectors: string[];
    inspection_dates: string[];
}

export interface InspectionEntryRecord {
    id?: number;
    po_number?: string;
    iar_number: string | null;
    inspected_by: string | null;
    inspection_date: string | null;
}

export const createInspectionGroup = (): InspectionGroup => ({
    iar_number: '',
    inspectors: [''],
    inspection_dates: [''],
});

export const groupInspectionEntries = (entries?: InspectionEntryRecord[] | null): InspectionGroup[] => {
    if (!entries || entries.length === 0) {
        return [createInspectionGroup()];
    }

    const grouped = new Map<string, { inspectors: Set<string>; dates: Set<string> }>();
    entries.forEach((entry) => {
        const iar = entry.iar_number ?? '';
        if (!grouped.has(iar)) {
            grouped.set(iar, { inspectors: new Set(), dates: new Set() });
        }
        const g = grouped.get(iar)!;
        if (entry.inspected_by) g.inspectors.add(entry.inspected_by);
        if (entry.inspection_date) {
            const d = toDateInputValue(entry.inspection_date);
            if (d) g.dates.add(d);
        }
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
};

export const flattenInspectionGroups = (groups: InspectionGroup[]) => {
    return (groups || []).flatMap((group) => {
        const inspectors = (group.inspectors || []).filter((v) => v.trim() !== '');
        const dates = (group.inspection_dates || []).filter((v) => v.trim() !== '');
        const iar = group.iar_number?.trim() || '';

        if (!inspectors.length && !dates.length && !iar) return [];

        const inspList = inspectors.length ? inspectors : [''];
        const dateList = dates.length ? dates : [''];

        return inspList.flatMap((inspected_by) =>
            dateList.map((inspection_date) => ({
                iar_number: iar || null,
                inspected_by: inspected_by || null,
                inspection_date: inspection_date || null,
            }))
        );
    });
};

interface Props {
    groups: InspectionGroup[];
    errors: Record<string, string>;
    onChange: (groups: InspectionGroup[]) => void;
    disabled?: boolean;
}

export default function DeliveryInspectionFields({
    groups,
    errors,
    onChange,
    disabled = false,
}: Props) {
    const updateIarNumber = (groupIndex: number, value: string) => {
        onChange(
            groups.map((group, idx) =>
                idx === groupIndex ? { ...group, iar_number: value } : group
            )
        );
    };

    const updateInspector = (groupIndex: number, inspectorIndex: number, value: string) => {
        onChange(
            groups.map((group, idx) =>
                idx === groupIndex
                    ? {
                        ...group,
                        inspectors: group.inspectors.map((item, i) =>
                            i === inspectorIndex ? value : item
                        ),
                    }
                    : group
            )
        );
    };

    const addInspector = (groupIndex: number) => {
        onChange(
            groups.map((group, idx) =>
                idx === groupIndex
                    ? { ...group, inspectors: [...group.inspectors, ''] }
                    : group
            )
        );
    };

    const removeInspector = (groupIndex: number, inspectorIndex: number) => {
        onChange(
            groups.map((group, idx) =>
                idx === groupIndex && group.inspectors.length > 1
                    ? {
                        ...group,
                        inspectors: group.inspectors.filter((_, i) => i !== inspectorIndex),
                    }
                    : group
            )
        );
    };

    const updateDate = (groupIndex: number, dateIndex: number, value: string) => {
        onChange(
            groups.map((group, idx) =>
                idx === groupIndex
                    ? {
                        ...group,
                        inspection_dates: group.inspection_dates.map((item, i) =>
                            i === dateIndex ? value : item
                        ),
                    }
                    : group
            )
        );
    };

    const addDate = (groupIndex: number) => {
        onChange(
            groups.map((group, idx) =>
                idx === groupIndex
                    ? { ...group, inspection_dates: [...group.inspection_dates, ''] }
                    : group
            )
        );
    };

    const removeDate = (groupIndex: number, dateIndex: number) => {
        onChange(
            groups.map((group, idx) =>
                idx === groupIndex && group.inspection_dates.length > 1
                    ? {
                        ...group,
                        inspection_dates: group.inspection_dates.filter((_, i) => i !== dateIndex),
                    }
                    : group
            )
        );
    };

    const addGroup = () => {
        onChange([...groups, createInspectionGroup()]);
    };

    const removeGroup = (groupIndex: number) => {
        if (groups.length <= 1) return;
        onChange(groups.filter((_, idx) => idx !== groupIndex));
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between border-b pb-2 mb-2">
                <div>
                    <h3 className="text-sm font-semibold text-foreground">
                        Inspection &amp; Acceptance Report (IAR)
                        {groups.length > 0 && (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                                {groups.length} Group{groups.length > 1 ? 's' : ''}
                            </span>
                        )}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Record IAR details generated upon delivery. These will sync in read-only mode to Purchase Order Monitoring.
                    </p>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 border-dashed"
                    onClick={addGroup}
                    disabled={disabled}
                >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Add Inspection
                </Button>
            </div>

            <div className="space-y-4">
                {groups.map((group, groupIndex) => (
                    <div
                        key={groupIndex}
                        className="rounded-md border p-3 bg-muted/30 relative"
                    >
                        <div className="flex flex-wrap items-start gap-4 md:flex-nowrap">
                            {/* IAR Number */}
                            <div className="min-w-0 w-full md:w-1/4">
                                <label
                                    htmlFor={`delivery_inspection_${groupIndex}_iar`}
                                    className="mb-1 block text-xs font-medium text-foreground"
                                >
                                    IAR Number
                                </label>
                                <Input
                                    id={`delivery_inspection_${groupIndex}_iar`}
                                    name={`inspection_entries.${groupIndex}.iar_number`}
                                    value={group.iar_number}
                                    onChange={(e) => updateIarNumber(groupIndex, e.target.value)}
                                    disabled={disabled}
                                    placeholder="e.g. 2026120001"
                                    pattern={PATTERNS.iarNumber.source}
                                    title={MESSAGES.numbersOnly}
                                    className={cn(
                                        errors[`inspection_entries.${groupIndex}.iar_number`] && 'border-red-500'
                                    )}
                                />
                                {errors[`inspection_entries.${groupIndex}.iar_number`] && (
                                    <p className="mt-1 text-[11px] font-medium text-red-500">
                                        {errors[`inspection_entries.${groupIndex}.iar_number`]}
                                    </p>
                                )}
                            </div>

                            {/* Inspectors */}
                            <div className="min-w-0 flex-1 w-full md:w-auto">
                                <label className="mb-1 block text-xs font-medium text-foreground">
                                    Inspected By
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {group.inspectors.map((inspector, inspectorIndex) => (
                                        <div
                                            key={`inspector-${groupIndex}-${inspectorIndex}`}
                                            className="flex items-center gap-1"
                                        >
                                            <div className="flex flex-col gap-1">
                                                <Input
                                                    name={`inspection_entries.${groupIndex}.inspected_by`}
                                                    value={inspector}
                                                    onChange={(e) => updateInspector(groupIndex, inspectorIndex, e.target.value)}
                                                    disabled={disabled}
                                                    placeholder="Inspector name"
                                                    pattern={PATTERNS.nameOrOffice.source}
                                                    title={MESSAGES.names}
                                                    className={cn(
                                                        'h-9 w-36',
                                                        errors[`inspection_entries.${groupIndex}.inspected_by`] && 'border-red-500'
                                                    )}
                                                />
                                            </div>
                                            {group.inspectors.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeInspector(groupIndex, inspectorIndex)}
                                                    disabled={disabled}
                                                    className="text-muted-foreground hover:text-red-600 transition-colors disabled:opacity-30"
                                                    title="Remove inspector"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => addInspector(groupIndex)}
                                        disabled={disabled}
                                        className="flex h-9 w-9 items-center justify-center rounded-md border border-dashed text-muted-foreground hover:bg-muted/40 transition-colors disabled:opacity-30"
                                        title="Add inspector"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                                {errors[`inspection_entries.${groupIndex}.inspected_by`] && (
                                    <p className="mt-1 text-[11px] font-medium text-red-500">
                                        {errors[`inspection_entries.${groupIndex}.inspected_by`]}
                                    </p>
                                )}
                            </div>

                            {/* Dates */}
                            <div className="min-w-0 flex-1 w-full md:w-auto">
                                <label className="mb-1 block text-xs font-medium text-foreground">
                                    Inspection Date
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {group.inspection_dates.map((date, dateIndex) => (
                                        <div
                                            key={`date-${groupIndex}-${dateIndex}`}
                                            className="flex items-center gap-1"
                                        >
                                            <DatePicker
                                                value={date}
                                                onChange={(value) => updateDate(groupIndex, dateIndex, value)}
                                                disabled={disabled}
                                                className="w-[150px]"
                                                ariaLabel={`Inspection date ${dateIndex + 1}`}
                                            />
                                            {group.inspection_dates.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeDate(groupIndex, dateIndex)}
                                                    disabled={disabled}
                                                    className="text-muted-foreground hover:text-red-600 transition-colors disabled:opacity-30"
                                                    title="Remove date"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => addDate(groupIndex)}
                                        disabled={disabled}
                                        className="flex h-9 w-9 items-center justify-center rounded-md border border-dashed text-muted-foreground hover:bg-muted/40 transition-colors disabled:opacity-30"
                                        title="Add date"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>

                            {/* Remove whole IAR row */}
                            <div className="flex items-center pt-5">
                                <button
                                    type="button"
                                    onClick={() => removeGroup(groupIndex)}
                                    disabled={groups.length === 1 || disabled}
                                    className="h-9 w-9 text-muted-foreground hover:text-red-600 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                    title="Remove inspection row"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
