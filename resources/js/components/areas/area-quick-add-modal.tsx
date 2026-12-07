import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface CreatedArea {
    id: number;
    name: string;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initialName?: string;
    onCreated: (area: CreatedArea) => void;
}

const labelClass = 'mb-1 block text-sm text-foreground';

export default function AreaQuickAddModal({ open, onOpenChange, initialName = '', onCreated }: Props) {
    const [name, setName] = useState(initialName);
    const [error, setError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (open) {
            setName(initialName);
            setError(null);
        }
    }, [open, initialName]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!name.trim()) {
            setError('Area Name is required.');
            return;
        }

        setProcessing(true);
        setError(null);

        try {
            const token = document
                .querySelector('meta[name="csrf-token"]')
                ?.getAttribute('content');

            const res = await fetch('/areas/quick-add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': token ?? '',
                },
                body: JSON.stringify({ name: name.trim() }),
            });

            if (!res.ok) {
                const body = await res.json();
                if (body.errors?.name?.[0]) {
                    setError(body.errors.name[0]);
                } else {
                    setError('Something went wrong. Please try again.');
                }
                return;
            }

            const created: CreatedArea = await res.json();
            onCreated(created);
            onOpenChange(false);
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-sm">
                <DialogHeader>
                    <DialogTitle>Quick-Add Area</DialogTitle>
                </DialogHeader>

                <form onSubmit={submit} noValidate className="mt-2 space-y-3">
                    <div>
                        <label htmlFor="quick_area_name" className={labelClass}>
                            Area Name<span className="text-red-500"> *</span>
                        </label>
                        <Input
                            id="quick_area_name"
                            name="name"
                            value={name}
                            onChange={(e) => {
                                setName(e.target.value);
                                if (error) setError(null);
                            }}
                            placeholder="e.g. Registrar Office"
                            required
                            autoFocus
                            className={cn(error && 'border-red-500')}
                        />
                        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={processing} style={{ backgroundColor: '#612A35' }} className="text-white">
                            {processing ? 'Adding...' : 'Add Area'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
