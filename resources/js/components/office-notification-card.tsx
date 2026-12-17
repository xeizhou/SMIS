import { useState } from 'react';
import { CheckCircle2, Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import DatePicker from '@/components/date-picker';
import { cn } from '@/lib/utils';
import { getTodayDateString } from '@/lib/date';

export interface NotificationCardProps {
    title: string;
    description?: string;
    notifiedDate?: string;
    notifiedVia?: string;
    onNotifiedDateChange: (val: string) => void;
    onNotifiedViaChange: (val: string) => void;
    onNotify: () => void;
    isNotified?: boolean;
    processing?: boolean;
    errorDate?: string;
    errorVia?: string;
    disabled?: boolean;
    dateDisabled?: boolean;
    notifyDisabled?: boolean;
    buttonLabel?: string;
    className?: string;
}

/**
 * Shared office notification card with uniformly aligned Contact Method,
 * Notified Date picker, and Notify button controls.
 */
export function NotificationCard({
    title,
    description,
    notifiedDate,
    notifiedVia,
    onNotifiedDateChange,
    onNotifiedViaChange,
    onNotify,
    isNotified = false,
    processing = false,
    errorDate,
    errorVia,
    disabled = false,
    dateDisabled = false,
    notifyDisabled = false,
    buttonLabel = 'Notify Office',
    className,
}: NotificationCardProps) {
    const [contactMethod, setContactMethod] = useState<'email' | 'phone'>(() => {
        if (notifiedVia && !notifiedVia.includes('@') && /^[0-9+\s\-()]+$/.test(notifiedVia)) {
            return 'phone';
        }
        return 'email';
    });

    return (
        <div className={cn('rounded-lg border p-4 bg-muted/20 space-y-3', className)}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-2">
                <div>
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Mail className="size-3.5 text-primary" />
                        {title}
                    </h5>
                    {description && (
                        <p className="text-[11px] text-muted-foreground mt-0.5">{description}</p>
                    )}
                </div>
                {isNotified && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start sm:self-auto">
                        <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Notified on {notifiedDate || getTodayDateString()}</span>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 items-start">
                {/* Contact Method & Recipient Field */}
                <div className="space-y-1.5">
                    <div className="flex h-7 items-center justify-between">
                        <label className="text-xs font-medium text-foreground">Contact Method</label>
                        <div className="inline-flex items-center rounded border border-border p-0.5 bg-muted/60 text-[11px]">
                            <button
                                type="button"
                                onClick={() => setContactMethod('email')}
                                className={cn(
                                    'px-2 py-0.5 rounded transition-colors cursor-pointer',
                                    contactMethod === 'email'
                                        ? 'bg-background text-foreground shadow-xs font-semibold'
                                        : 'text-muted-foreground hover:text-foreground'
                                )}
                            >
                                Email
                            </button>
                            <button
                                type="button"
                                onClick={() => setContactMethod('phone')}
                                className={cn(
                                    'px-2 py-0.5 rounded transition-colors cursor-pointer',
                                    contactMethod === 'phone'
                                        ? 'bg-background text-foreground shadow-xs font-semibold'
                                        : 'text-muted-foreground hover:text-foreground'
                                )}
                            >
                                Phone
                            </button>
                        </div>
                    </div>
                    <Input
                        type={contactMethod === 'email' ? 'email' : 'text'}
                        value={notifiedVia ?? ''}
                        onChange={(e) => onNotifiedViaChange(e.target.value)}
                        placeholder={
                            contactMethod === 'email'
                                ? 'Enter email (e.g. office@smu.edu.ph)'
                                : 'Enter phone (e.g. 0917-123-4567)'
                        }
                        disabled={disabled}
                        className={cn('h-9', errorVia && 'border-red-500')}
                    />
                    {errorVia && <p className="text-[11px] font-medium text-red-500">{errorVia}</p>}
                </div>

                {/* Notified Date */}
                <div className="space-y-1.5">
                    <div className="flex h-7 items-center justify-between">
                        <label className="text-xs font-medium text-foreground">Notified Date</label>
                        {Boolean(notifiedDate) && notifiedDate === getTodayDateString() && (
                            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700">
                                Today
                            </span>
                        )}
                    </div>
                    <DatePicker
                        name="notified_date"
                        value={notifiedDate ?? ''}
                        onChange={(date) => onNotifiedDateChange(date)}
                        error={errorDate}
                        disabled={disabled || dateDisabled}
                    />
                    {errorDate && <p className="text-[11px] font-medium text-red-500">{errorDate}</p>}
                </div>

                {/* Action Button */}
                <div className="space-y-1.5">
                    <div className="hidden md:block h-7" aria-hidden="true" />
                    <Button
                        type="button"
                        variant={isNotified ? 'outline' : 'default'}
                        onClick={onNotify}
                        disabled={disabled || notifyDisabled || processing}
                        className={cn(
                            'w-full gap-2 h-9',
                            !isNotified && 'bg-primary text-primary-foreground hover:bg-primary/90'
                        )}
                    >
                        {contactMethod === 'email' ? <Mail className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                        {buttonLabel}
                    </Button>
                </div>
            </div>
        </div>
    );
}
