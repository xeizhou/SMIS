import { File, FileImage, FileText, Paperclip, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';

export interface PoAttachment {
    id: number;
    original_name: string;
    file_size: number;
    file_path: string;
}

export interface StagedFile {
    id: string;
    file: File;
    previewUrl: string | null; // objectURL for images, null otherwise
}

interface Props {
    existing: PoAttachment[];
    staged: StagedFile[];
    onAdd: (files: StagedFile[]) => void;
    /** Leave out to keep existing files from being removed. */
    onRemoveExisting?: (id: number) => void;
    onRemoveStaged: (id: string) => void;
    error?: string;
}

const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB, matches server-side limit

let fileIdCounter = 0;

function formatBytes(bytes: number) {
    const kb = bytes / 1024;
    return kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb.toFixed(0)} KB`;
}

function getFileType(filename: string) {
    const ext = filename.split('.').pop()?.toLowerCase() ?? '';
    if (['jpg', 'jpeg', 'png'].includes(ext)) return 'image';
    if (ext === 'pdf') return 'pdf';
    return 'file';
}

function FileRow({ name, size, imageUrl, onOpen, onRemove }: {
    name: string;
    size: number;
    imageUrl: string | null;
    onOpen: () => void;
    onRemove?: () => void;
}) {
    const type = getFileType(name);

    return (
        <li className="flex w-full items-center gap-2 px-2 py-1.5 transition-colors hover:bg-muted/30 sm:gap-3 sm:px-3 sm:py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded border bg-muted sm:h-9 sm:w-9">
                {type === 'image' && imageUrl ? (
                    <img src={imageUrl} alt={name} className="h-full w-full object-cover" />
                ) : type === 'image' ? (
                    <FileImage className="h-5 w-5 text-blue-500" />
                ) : type === 'pdf' ? (
                    <FileText className="h-5 w-5 text-red-500" />
                ) : (
                    <File className="h-5 w-5 text-muted-foreground" />
                )}
            </div>
            <button type="button" onClick={onOpen} className="min-w-0 flex-1 truncate text-left text-xs hover:underline sm:text-sm">
                {name}
            </button>
            <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{formatBytes(size)}</span>
            {onRemove && (
                <button type="button" onClick={onRemove} className="shrink-0 text-red-600 hover:text-red-800" title="Remove file">
                    <X className="size-3.5 sm:size-4" />
                </button>
            )}
        </li>
    );
}

export default function PoAttachmentsField({ existing, staged, onAdd, onRemoveExisting, onRemoveStaged, error }: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [skipped, setSkipped] = useState<string | null>(null);
    const [preview, setPreview] = useState<{ name: string; url: string } | null>(null);

    const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;

        const accepted: StagedFile[] = [];
        const rejected: string[] = [];

        for (const file of Array.from(e.target.files)) {
            if (!ALLOWED_FILE_TYPES.includes(file.type)) {
                rejected.push(`${file.name} (unsupported type)`);
            } else if (file.size > MAX_FILE_SIZE) {
                rejected.push(`${file.name} (over 10MB)`);
            } else {
                fileIdCounter += 1;
                accepted.push({
                    file,
                    id: `file-${Date.now()}-${fileIdCounter}`,
                    previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
                });
            }
        }

        setSkipped(rejected.length > 0 ? `Skipped: ${rejected.join(', ')}` : null);
        onAdd(accepted);
        e.target.value = '';
    };

    const openFile = (name: string, url: string) => {
        if (getFileType(name) === 'image') {
            setPreview({ name, url });
        } else {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    };

    const openStaged = ({ file, previewUrl }: StagedFile) => {
        if (previewUrl) {
            openFile(file.name, previewUrl);
            return;
        }
        const url = URL.createObjectURL(file);
        openFile(file.name, url);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    };

    return (
        <div>
            <p className="mb-1 block text-sm text-foreground">Attachments</p>
            <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-input px-3 py-4 text-sm text-muted-foreground hover:bg-muted/40"
            >
                <Paperclip className="size-4" />
                Click to select files (PDF, JPG, PNG)
            </button>
            <input ref={inputRef} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleSelect} />
            {(skipped || error) && <p className="mt-1 text-[11px] font-medium text-red-500">{skipped || error}</p>}

            {existing.length > 0 && (
                <div className="mt-3">
                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">Existing Attachments</p>
                    <ul className="divide-y divide-border rounded-md border border-border">
                        {existing.map((att) => (
                            <FileRow
                                key={att.id}
                                name={att.original_name}
                                size={att.file_size}
                                imageUrl={`/storage/${att.file_path}`}
                                onOpen={() => openFile(att.original_name, `/storage/${att.file_path}`)}
                                onRemove={onRemoveExisting && (() => onRemoveExisting(att.id))}
                            />
                        ))}
                    </ul>
                </div>
            )}

            {staged.length > 0 && (
                <div className="mt-3">
                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">New Files to Upload</p>
                    <ul className="divide-y divide-border rounded-md border border-border">
                        {staged.map((item) => (
                            <FileRow
                                key={item.id}
                                name={item.file.name}
                                size={item.file.size}
                                imageUrl={item.previewUrl}
                                onOpen={() => openStaged(item)}
                                onRemove={() => onRemoveStaged(item.id)}
                            />
                        ))}
                    </ul>
                </div>
            )}

            <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
                <DialogContent className="max-w-3xl p-2">
                    {preview && (
                        <div className="flex flex-col items-center">
                            <img src={preview.url} alt={preview.name} className="max-h-[80vh] w-auto rounded object-contain" />
                            <p className="mt-2 text-xs text-muted-foreground">{preview.name}</p>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
