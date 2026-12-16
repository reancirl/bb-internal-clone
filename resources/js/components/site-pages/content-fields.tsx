import InputError from '@/components/input-error';
import { ImageField } from '@/components/site-pages/image-field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ContentButton, ContentField, ContentItem, ContentValue, SiteImage } from '@/types/site-pages';
import { ArrowDown, ArrowUp, ChevronDown, Plus, RotateCcw, Trash2 } from 'lucide-react';

export type FieldErrors = Record<string, string>;

const PARAGRAPH_HELP =
    'Leave a blank line between paragraphs. Start a line with "> " to make it a large highlighted line. *Italic*, **bold**, [link text](/page).';

/** An empty value of the field's type, for a new list item. */
export function emptyValue(field: ContentField): ContentValue {
    switch (field.type) {
        case 'number':
            return null;
        case 'toggle':
            return false;
        case 'button':
            return { label: '', href: '' };
        case 'image':
            return null;
        case 'lines':
        case 'list':
            return [];
        default:
            return '';
    }
}

/** Enough rows to show the whole text (about 100 characters a line), from `min` up to 16. */
const textRows = (text: string, min: number) =>
    Math.min(
        16,
        Math.max(
            min,
            text.split('\n').reduce((rows, line) => rows + Math.max(1, Math.ceil(line.length / 100)), 0),
        ),
    );

/** The item's first text, shown beside its number so long lists are easy to scan. */
const itemSummary = (item: ContentItem, fields: ContentField[]) => {
    for (const f of fields) {
        const v = item[f.key];
        if ((f.type === 'text' || f.type === 'textarea') && typeof v === 'string' && v.trim() !== '') {
            return v.trim().length > 60 ? `${v.trim().slice(0, 60)}…` : v.trim();
        }
    }
    for (const f of fields) {
        const image = item[f.key];
        if (f.type === 'image' && image && typeof image === 'object' && !Array.isArray(image) && 'alt' in image && typeof image.alt === 'string') {
            return image.alt.slice(0, 60) || 'Photo';
        }
    }
    return '';
};

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * One field of a content page. `original` is the text the website shows when nothing is saved,
 * offered back with "Use original" once the field is changed.
 */
export function ContentFieldInput({
    field,
    value,
    original,
    errorKey,
    errors,
    onChange,
}: {
    field: ContentField;
    value: ContentValue;
    original?: ContentValue;
    errorKey: string;
    errors: FieldErrors;
    onChange: (value: ContentValue) => void;
}) {
    const id = errorKey.replace(/\./g, '-');
    const changed = original !== undefined && !same(value, original);

    return (
        <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={id}>{field.label}</Label>
                {changed && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground h-auto gap-1 px-1 py-0 text-xs"
                        onClick={() => onChange(structuredClone(original ?? null))}
                    >
                        <RotateCcw className="h-3 w-3" />
                        Use original
                    </Button>
                )}
            </div>
            <FieldControl id={id} field={field} value={value} errorKey={errorKey} errors={errors} onChange={onChange} />
            {(field.help || field.type === 'paragraphs') && (
                <p className="text-muted-foreground text-xs">
                    {[field.help, field.type === 'paragraphs' ? PARAGRAPH_HELP : null].filter(Boolean).join(' ')}
                </p>
            )}
            <InputError message={errors[errorKey]} />
        </div>
    );
}

function FieldControl({
    id,
    field,
    value,
    errorKey,
    errors,
    onChange,
}: {
    id: string;
    field: ContentField;
    value: ContentValue;
    errorKey: string;
    errors: FieldErrors;
    onChange: (value: ContentValue) => void;
}) {
    switch (field.type) {
        case 'number':
            return (
                <Input
                    id={id}
                    type="number"
                    step={field.integer ? 1 : 'any'}
                    min={field.min}
                    max={field.max}
                    value={typeof value === 'number' ? value : ''}
                    onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
                />
            );
        case 'toggle':
            return <Checkbox id={id} checked={value === true} onCheckedChange={(checked) => onChange(checked === true)} />;
        case 'text':
            return <Input id={id} value={(value as string) ?? ''} maxLength={field.max} onChange={(e) => onChange(e.target.value)} />;
        case 'textarea':
        case 'paragraphs':
            return (
                <Textarea
                    id={id}
                    value={(value as string) ?? ''}
                    maxLength={field.max}
                    rows={textRows((value as string) ?? '', field.type === 'paragraphs' ? 10 : 3)}
                    onChange={(e) => onChange(e.target.value)}
                />
            );
        case 'choice':
            return (
                <Select value={(value as string) ?? ''} onValueChange={(v) => onChange(v)}>
                    <SelectTrigger id={id}>
                        <SelectValue placeholder="Choose…" />
                    </SelectTrigger>
                    <SelectContent>
                        {(field.options ?? []).map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            );
        case 'link':
            return (
                <Input
                    id={id}
                    value={(value as string) ?? ''}
                    maxLength={500}
                    placeholder="/start-your-build or https://…"
                    onChange={(e) => onChange(e.target.value)}
                />
            );
        case 'button': {
            const button = (value as ContentButton | null) ?? { label: '', href: '' };
            return (
                <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                        <Input
                            id={id}
                            aria-label={`${field.label} text`}
                            value={button.label}
                            maxLength={80}
                            placeholder="Text"
                            onChange={(e) => onChange({ ...button, label: e.target.value })}
                        />
                        <InputError message={errors[`${errorKey}.label`]} />
                    </div>
                    <div>
                        <Input
                            aria-label={`${field.label} link`}
                            value={button.href}
                            maxLength={500}
                            placeholder="/start-your-build or https://…"
                            onChange={(e) => onChange({ ...button, href: e.target.value })}
                        />
                        <InputError message={errors[`${errorKey}.href`]} />
                    </div>
                </div>
            );
        }
        case 'image':
            return (
                <div className="max-w-xs">
                    <ImageField value={(value as SiteImage | null) ?? null} onChange={onChange} />
                    <InputError message={errors[`${errorKey}.alt`]} />
                </div>
            );
        case 'lines':
            return <LinesInput id={id} field={field} value={(value as string[]) ?? []} errorKey={errorKey} errors={errors} onChange={onChange} />;
        case 'list':
            return <ListInput field={field} value={(value as ContentItem[]) ?? []} errorKey={errorKey} errors={errors} onChange={onChange} />;
    }
}

function LinesInput({
    id,
    field,
    value,
    errorKey,
    errors,
    onChange,
}: {
    id: string;
    field: ContentField;
    value: string[];
    errorKey: string;
    errors: FieldErrors;
    onChange: (value: string[]) => void;
}) {
    const max = field.max ?? 10;
    return (
        <div className="space-y-2">
            {value.map((line, i) => (
                <div key={i}>
                    <div className="flex gap-2">
                        <Input
                            id={i === 0 ? id : undefined}
                            aria-label={`${field.label} line ${i + 1}`}
                            value={line}
                            maxLength={field.itemMax}
                            onChange={(e) => onChange(value.map((l, j) => (j === i ? e.target.value : l)))}
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove line ${i + 1}`}
                            onClick={() => onChange(value.filter((_, j) => j !== i))}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                    <InputError message={errors[`${errorKey}.${i}`]} />
                </div>
            ))}
            {value.length < max && (
                <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => onChange([...value, ''])}>
                    <Plus className="h-3.5 w-3.5" />
                    Add line
                </Button>
            )}
        </div>
    );
}

function ListInput({
    field,
    value,
    errorKey,
    errors,
    onChange,
}: {
    field: ContentField;
    value: ContentItem[];
    errorKey: string;
    errors: FieldErrors;
    onChange: (value: ContentItem[]) => void;
}) {
    const max = field.max ?? 10;
    const itemLabel = field.itemLabel ?? 'Item';
    const subFields = field.fields ?? [];
    const collapseItems = subFields.some((sub) => sub.type === 'list') || field.key === 'photos';

    const move = (from: number, to: number) => {
        const next = [...value];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        onChange(next);
    };
    const add = () => onChange([...value, Object.fromEntries(subFields.map((f) => [f.key, emptyValue(f)]))]);

    return (
        <div className="space-y-3">
            {value.map((item, i) => (
                <details
                    key={i}
                    open={!collapseItems || Object.keys(errors).some((key) => key.startsWith(`${errorKey}.${i}.`))}
                    className="group bg-muted/30 space-y-4 rounded-md border p-4"
                >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                        <p className="min-w-0 truncate text-sm font-medium">
                            {itemLabel} {i + 1}
                            {itemSummary(item, subFields) && (
                                <span className="text-muted-foreground font-normal"> · {itemSummary(item, subFields)}</span>
                            )}
                        </p>
                        <div className="flex items-center gap-1">
                            <ChevronDown aria-hidden className="text-muted-foreground h-4 w-4 group-open:rotate-180" />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Move ${itemLabel} ${i + 1} up`}
                                disabled={i === 0}
                                onClick={() => move(i, i - 1)}
                            >
                                <ArrowUp className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Move ${itemLabel} ${i + 1} down`}
                                disabled={i === value.length - 1}
                                onClick={() => move(i, i + 1)}
                            >
                                <ArrowDown className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Remove ${itemLabel} ${i + 1}`}
                                onClick={() => onChange(value.filter((_, j) => j !== i))}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>
                    </summary>
                    {subFields.map((sub) => (
                        <ContentFieldInput
                            key={sub.key}
                            field={sub}
                            value={item[sub.key] ?? emptyValue(sub)}
                            errorKey={`${errorKey}.${i}.${sub.key}`}
                            errors={errors}
                            onChange={(v) => onChange(value.map((it, j) => (j === i ? { ...it, [sub.key]: v } : it)))}
                        />
                    ))}
                </details>
            ))}
            {value.length < max && (
                <Button type="button" variant="outline" size="sm" className="gap-1" onClick={add}>
                    <Plus className="h-3.5 w-3.5" />
                    Add {itemLabel.toLowerCase()}
                </Button>
            )}
        </div>
    );
}
