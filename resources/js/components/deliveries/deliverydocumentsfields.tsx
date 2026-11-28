import { Input } from '@/components/ui/input';
import { Plus, X } from 'lucide-react';
import DatePicker from '@/components/date-picker';

export interface DeliveryDocumentInput {
    [key: string]: string;
    number: string;
    date: string;
}

export type DeliveryDocumentKind = 'delivery_receipts' | 'invoices';

export type DeliveryDocumentLists = Record<
    DeliveryDocumentKind,
    DeliveryDocumentInput[]
>;

interface Props {
    value: DeliveryDocumentLists;
    errors: Record<string, string>;
    onChange: (value: DeliveryDocumentLists, changedField?: string) => void;
}

const SECTIONS: {
    key: DeliveryDocumentKind;
    label: string;
    numberLabel: string;
    placeholder: string;
}[] = [
    {
        key: 'delivery_receipts',
        label: 'Delivery Receipts (DR)',
        numberLabel: 'DR Number',
        placeholder: 'Enter delivery receipt number',
    },
    {
        key: 'invoices',
        label: 'Invoices',
        numberLabel: 'Invoice Number',
        placeholder: 'Enter invoice number',
    },
];

export default function DeliveryDocumentsFields({
    value,
    errors,
    onChange,
}: Props) {
    const updateEntry = (
        kind: DeliveryDocumentKind,
        index: number,
        field: keyof DeliveryDocumentInput,
        fieldValue: string,
    ) => {
        onChange(
            {
                ...value,
                [kind]: value[kind].map((entry, entryIndex) =>
                    entryIndex === index
                        ? { ...entry, [field]: fieldValue }
                        : entry,
                ),
            },
            `${kind}.${index}.${field}`,
        );
    };

    const addEntry = (kind: DeliveryDocumentKind) => {
        onChange({
            ...value,
            [kind]: [...value[kind], { number: '', date: '' }],
        });
    };

    const removeEntry = (kind: DeliveryDocumentKind, index: number) => {
        onChange({
            ...value,
            [kind]: value[kind].filter((_, entryIndex) => entryIndex !== index),
        });
    };

    return (
        <div className="space-y-4">
            {SECTIONS.map((section) => (
                <section
                    key={section.key}
                    className="space-y-3 rounded-md border p-4"
                >
                    <div className="flex items-center justify-between gap-3">
                        <h4 className="text-sm font-semibold">
                            {section.label}
                        </h4>
                        <button
                            type="button"
                            onClick={() => addEntry(section.key)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                            <Plus className="size-3.5" />
                            Add
                        </button>
                    </div>

                    {value[section.key].map((entry, index) => {
                        const numberError =
                            errors[`${section.key}.${index}.number`];
                        const dateError =
                            errors[`${section.key}.${index}.date`];

                        return (
                            <div
                                key={`${section.key}-${index}`}
                                className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,220px)_auto]"
                            >
                                <div className="space-y-1">
                                    <label
                                        htmlFor={`${section.key}-${index}-number`}
                                        className="text-xs font-medium"
                                    >
                                        {section.numberLabel}
                                    </label>
                                    <Input
                                        id={`${section.key}-${index}-number`}
                                        value={entry.number}
                                        onChange={(event) =>
                                            updateEntry(
                                                section.key,
                                                index,
                                                'number',
                                                event.target.value,
                                            )
                                        }
                                        placeholder={section.placeholder}
                                        aria-invalid={Boolean(numberError)}
                                    />
                                    {numberError && (
                                        <p className="text-xs text-destructive">
                                            {numberError}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <label
                                        htmlFor={`${section.key}-${index}-date`}
                                        className="text-xs font-medium"
                                    >
                                        Date
                                    </label>
                                    <DatePicker
                                        id={`${section.key}-${index}-date`}
                                        value={entry.date}
                                        onChange={(date) =>
                                            updateEntry(
                                                section.key,
                                                index,
                                                'date',
                                                date,
                                            )
                                        }
                                        placeholder="Pick date"
                                    />
                                    {dateError && (
                                        <p className="text-xs text-destructive">
                                            {dateError}
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        removeEntry(section.key, index)
                                    }
                                    className="self-end rounded-md p-2 text-muted-foreground hover:text-destructive sm:mb-0.5"
                                    title={`Remove ${section.numberLabel}`}
                                    aria-label={`Remove ${section.numberLabel}`}
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                        );
                    })}
                </section>
            ))}
        </div>
    );
}
