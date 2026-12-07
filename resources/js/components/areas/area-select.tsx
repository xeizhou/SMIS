import { useState } from 'react';
import { Check, ChevronsUpDown, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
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

interface AreaSelectProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    areas: string[];
    onRefresh?: () => void;
    onAddNew: (query: string) => void;
    placeholder?: string;
}

export default function AreaSelect({
    id,
    value,
    onChange,
    areas,
    onRefresh,
    onAddNew,
    placeholder = 'Select Area',
}: AreaSelectProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');

    const trimmedQuery = query.trim();
    const hasExactMatch = areas.some(
        (area) => area.trim().toLowerCase() === trimmedQuery.toLowerCase(),
    );
    const showAddNew = !hasExactMatch;

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between">
                <Label htmlFor={id}>Area</Label>
                {onRefresh && (
                    <button
                        type="button"
                        onClick={onRefresh}
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        title="Refresh Areas"
                    >
                        <RefreshCw className="size-3.5" />
                    </button>
                )}
            </div>

            <Popover open={open} onOpenChange={setOpen} modal={true}>
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        className={cn(
                            'w-full justify-between font-normal',
                            !value && 'text-muted-foreground',
                        )}
                    >
                        <span className="truncate">{value || placeholder}</span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>

                <PopoverContent className="p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
                    <Command>
                        <CommandInput
                            placeholder="Search Area..."
                            value={query}
                            onValueChange={setQuery}
                        />
                        <CommandList style={{ maxHeight: '200px', overflowY: 'auto' }}>
                            <CommandEmpty>
                                <p className="px-2 py-3 text-center text-sm text-muted-foreground">
                                    No area found.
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
                                        className="text-primary"
                                    >
                                        <Plus className="mr-2 h-4 w-4" />
                                        {trimmedQuery ? `Add "${trimmedQuery}" as new area` : 'Add new area'}
                                    </CommandItem>
                                </CommandGroup>
                            )}

                            <CommandGroup>
                                {areas.map((area) => (
                                    <CommandItem
                                        key={area}
                                        value={area}
                                        onSelect={() => {
                                            onChange(area);
                                            setOpen(false);
                                            setQuery('');
                                        }}
                                    >
                                        <Check
                                            className={cn(
                                                'mr-2 h-4 w-4',
                                                value === area ? 'opacity-100' : 'opacity-0',
                                            )}
                                        />
                                        {area}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
        </div>
    );
}
