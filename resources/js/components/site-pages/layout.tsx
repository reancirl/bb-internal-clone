/**
 * The page builder's Elementor-style layer as the editor previews it (FEAT-014): a Section split
 * into columns that widgets are dragged into. Mirrors the website's src/components/cms/layout.tsx
 * with the colours renamed to the `site-` tokens; keep both and App\Support\SitePageBlocks in step.
 */
import { Container, ICON_PATHS, RichText, SiteImageView } from '@/components/site-pages/blocks';
import { cn } from '@/lib/utils';
import type { SiteImage, SiteTone } from '@/types/site-pages';
import type { Slot, SlotComponent } from '@puckeditor/core';
import { createContext, type ReactNode, useContext } from 'react';

/** Set by a Section with a dark background, so "auto" colours flip to light inside it. */
const DarkContext = createContext(false);

type Align = 'left' | 'center' | 'right';
type Color = 'auto' | 'accent' | 'muted';

const ALIGN: Record<Align, string> = { left: 'text-left', center: 'text-center', right: 'text-right' };
const JUSTIFY: Record<Align, string> = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };

function colorClass(c: Color | undefined, dark: boolean, fallback: 'ink' | 'muted') {
    if (c === 'accent') return 'text-site-accent';
    if (c === 'muted' || fallback === 'muted') return dark ? 'text-site-background/70' : 'text-site-muted';
    return dark ? 'text-site-background' : 'text-site-ink';
}

const preventNav = (e: React.MouseEvent) => e.preventDefault();

/** A widget dropped on the page itself, outside a Section, gets the page's side margins. */
function Loose({ loose, children }: { loose?: boolean; children: ReactNode }) {
    return loose ? <Container className="py-6">{children}</Container> : <>{children}</>;
}

/* ─── Widgets ─────────────────────────────────────────────── */

export interface HeadingProps {
    loose?: boolean;
    text: string;
    style: 'title' | 'display' | 'subtitle' | 'eyebrow';
    level: 'h1' | 'h2' | 'h3' | 'h4' | 'p';
    align: Align;
    color: Color;
}

const HEADING = {
    display: 'font-site-serif text-4xl leading-[1.05] tracking-tight md:text-6xl lg:text-7xl',
    title: 'font-site-serif text-3xl leading-tight tracking-tight md:text-5xl',
    subtitle: 'font-site-serif text-xl md:text-2xl',
    eyebrow: 'text-xs tracking-[0.32em] uppercase',
};

export function HeadingWidget(p: HeadingProps) {
    const dark = useContext(DarkContext);
    const Tag = p.level || 'h2';
    const tone = p.color === 'auto' && p.style === 'eyebrow' ? 'text-site-accent' : colorClass(p.color, dark, 'ink');
    return (
        <Loose loose={p.loose}>
            <Tag className={cn(HEADING[p.style] ?? HEADING.title, ALIGN[p.align] ?? ALIGN.left, tone)}>{p.text}</Tag>
        </Loose>
    );
}

export interface TextProps {
    loose?: boolean;
    text: string;
    size: 'normal' | 'large' | 'small';
    align: Align;
    color: Color;
}

const TEXT_SIZE = { small: 'text-sm', normal: 'text-base', large: 'text-base md:text-lg' };

export function TextWidget(p: TextProps) {
    const dark = useContext(DarkContext);
    return (
        <Loose loose={p.loose}>
            <div
                className={cn(
                    'leading-relaxed',
                    TEXT_SIZE[p.size] ?? TEXT_SIZE.normal,
                    ALIGN[p.align] ?? ALIGN.left,
                    colorClass(p.color, dark, 'muted'),
                )}
            >
                <RichText text={p.text ?? ''} />
            </div>
        </Loose>
    );
}

export interface ImageProps {
    loose?: boolean;
    image: SiteImage | null;
    shape: '4/3' | '3/2' | '1/1' | '3/4' | '16/9' | '21/9' | 'original';
    caption: string;
    href: string;
}

const SHAPE = {
    '4/3': 'aspect-[4/3]',
    '3/2': 'aspect-[3/2]',
    '1/1': 'aspect-square',
    '3/4': 'aspect-[3/4]',
    '16/9': 'aspect-video',
    '21/9': 'aspect-[21/9]',
    original: 'aspect-[4/3]',
};

export function ImageWidget(p: ImageProps) {
    const dark = useContext(DarkContext);
    return (
        <Loose loose={p.loose}>
            <figure>
                <SiteImageView image={p.image} className={SHAPE[p.shape] ?? SHAPE['4/3']} />
                {p.caption && (
                    <figcaption className={cn('mt-3 text-sm', dark ? 'text-site-background/70' : 'text-site-muted')}>{p.caption}</figcaption>
                )}
            </figure>
        </Loose>
    );
}

export interface ButtonProps {
    loose?: boolean;
    label: string;
    href: string;
    style: 'primary' | 'outline' | 'arrow';
    align: Align;
}

export function ButtonWidget(p: ButtonProps) {
    const dark = useContext(DarkContext);
    if (!p.label) return null;
    const cls =
        p.style === 'outline'
            ? cn(
                  'inline-flex items-center rounded-sm border px-6 py-3 text-sm font-medium tracking-wide',
                  dark ? 'border-site-background/40 text-site-background' : 'border-site-ink/40 text-site-ink',
              )
            : p.style === 'arrow'
              ? cn(
                    'inline-flex items-center gap-2 border-b pb-1 text-sm tracking-wide',
                    dark ? 'border-site-background/40 text-site-background' : 'border-site-foreground/30 text-site-foreground',
                )
              : 'bg-site-accent text-site-accent-foreground inline-flex items-center rounded-sm px-7 py-4 text-sm font-medium tracking-wide';
    return (
        <Loose loose={p.loose}>
            <div className={cn('flex', JUSTIFY[p.align] ?? JUSTIFY.left)}>
                <a href={p.href || '#'} onClick={preventNav} className={cls}>
                    {p.label}
                    {p.style === 'arrow' && <span aria-hidden>→</span>}
                </a>
            </div>
        </Loose>
    );
}

export interface ListProps {
    loose?: boolean;
    items: string;
    style: 'checks' | 'bullets' | 'numbers' | 'lines';
    color: Color;
}

export function ListWidget(p: ListProps) {
    const dark = useContext(DarkContext);
    const items = (p.items ?? '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
    const text = colorClass(p.color, dark, 'muted');
    let list: ReactNode;
    if (p.style === 'bullets' || p.style === 'numbers') {
        const Tag = p.style === 'numbers' ? 'ol' : 'ul';
        list = (
            <Tag
                className={cn(
                    'marker:text-site-accent space-y-2 pl-5 text-base leading-relaxed',
                    p.style === 'numbers' ? 'list-decimal' : 'list-disc',
                    text,
                )}
            >
                {items.map((item, i) => (
                    <li key={i}>{item}</li>
                ))}
            </Tag>
        );
    } else if (p.style === 'lines') {
        list = (
            <ul className="space-y-4">
                {items.map((item, i) => (
                    <li key={i} className={cn('flex items-start gap-4 border-t pt-4', dark ? 'border-site-background/15' : 'border-site-border')}>
                        <span className="font-site-serif text-site-accent mt-1 text-sm">✓</span>
                        <p className={cn('text-base md:text-lg', dark ? 'text-site-background' : 'text-site-ink')}>{item}</p>
                    </li>
                ))}
            </ul>
        );
    } else {
        list = (
            <ul className="space-y-3">
                {items.map((item, i) => (
                    <li key={i} className={cn('flex items-start gap-3 text-sm md:text-base', text)}>
                        <span className="font-site-serif text-site-accent mt-0.5">✓</span>
                        <span>{item}</span>
                    </li>
                ))}
            </ul>
        );
    }
    return <Loose loose={p.loose}>{list}</Loose>;
}

export interface IconBoxProps {
    loose?: boolean;
    icon: string;
    title: string;
    text: string;
    layout: 'side' | 'top';
}

export function IconBoxWidget(p: IconBoxProps) {
    const dark = useContext(DarkContext);
    const top = p.layout === 'top';
    return (
        <Loose loose={p.loose}>
            <div className={cn('flex gap-4', top && 'flex-col')}>
                <span
                    className={cn(
                        'text-site-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border',
                        dark ? 'border-site-background/20' : 'border-site-border',
                        !top && 'mt-1',
                    )}
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                        className="h-5 w-5"
                    >
                        <path d={ICON_PATHS[p.icon] ?? ICON_PATHS.check} />
                    </svg>
                </span>
                <div>
                    <h3 className={cn('font-site-serif text-xl', dark ? 'text-site-background' : 'text-site-ink')}>{p.title}</h3>
                    {p.text && <p className={cn('mt-2 text-sm leading-relaxed', dark ? 'text-site-background/70' : 'text-site-muted')}>{p.text}</p>}
                </div>
            </div>
        </Loose>
    );
}

export interface FigureProps {
    loose?: boolean;
    value: string;
    unit: string;
    label: string;
    align: Align;
}

export function FigureWidget(p: FigureProps) {
    const dark = useContext(DarkContext);
    return (
        <Loose loose={p.loose}>
            <div className={ALIGN[p.align] ?? ALIGN.left}>
                <p className={cn('font-site-serif text-4xl md:text-5xl', dark ? 'text-site-background' : 'text-site-ink')}>
                    {p.value}
                    {p.unit && (
                        <span className={cn('ml-1 text-sm tracking-[0.2em] uppercase', dark ? 'text-site-background/60' : 'text-site-muted')}>
                            {p.unit}
                        </span>
                    )}
                </p>
                {p.label && (
                    <p className={cn('mt-2 text-[11px] tracking-[0.2em] uppercase', dark ? 'text-site-background/60' : 'text-site-muted')}>
                        {p.label}
                    </p>
                )}
            </div>
        </Loose>
    );
}

export interface QuoteProps {
    loose?: boolean;
    quote: string;
    name: string;
    source: string;
}

export function QuoteWidget(p: QuoteProps) {
    const dark = useContext(DarkContext);
    return (
        <Loose loose={p.loose}>
            <figure
                className={cn(
                    'rounded-sm border p-8',
                    dark ? 'border-site-background/15 bg-site-background/5' : 'border-site-border bg-site-surface',
                )}
            >
                <blockquote className={cn('font-site-serif text-lg leading-relaxed md:text-xl', dark ? 'text-site-background' : 'text-site-ink')}>
                    &ldquo;{p.quote}&rdquo;
                </blockquote>
                {(p.name || p.source) && (
                    <figcaption className="mt-6 flex flex-col gap-1 text-sm">
                        {p.name && <span className="font-medium">{p.name}</span>}
                        {p.source && <span className="text-site-accent text-xs tracking-[0.24em] uppercase">{p.source}</span>}
                    </figcaption>
                )}
            </figure>
        </Loose>
    );
}

export interface VideoProps {
    loose?: boolean;
    url: string;
    title: string;
}

/** Same rule as the website: only the video id is taken from the address. */
export function videoEmbedUrl(url: string): string | null {
    const yt = url.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/);
    if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
    const vimeo = url.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d{6,20})/);
    return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
}

export function VideoWidget(p: VideoProps) {
    const src = videoEmbedUrl(p.url ?? '');
    return (
        <Loose loose={p.loose}>
            <div className="bg-site-ink relative aspect-video overflow-hidden rounded-sm">
                {src ? (
                    // pointer-events-none keeps clicks selecting the widget in the editor instead of playing it
                    <iframe src={src} title={p.title || 'Video'} className="pointer-events-none absolute inset-0 h-full w-full border-0" />
                ) : (
                    <div className="text-site-background/70 absolute inset-0 flex items-center justify-center text-sm">
                        Paste a YouTube or Vimeo address
                    </div>
                )}
            </div>
        </Loose>
    );
}

export interface SpacerProps {
    loose?: boolean;
    size: 'small' | 'medium' | 'large' | 'xlarge';
}

const SPACER = { small: 'h-4', medium: 'h-8', large: 'h-16', xlarge: 'h-24' };

export function SpacerWidget(p: SpacerProps) {
    // A faint outline so an empty gap can still be found and selected in the editor.
    return <div aria-hidden className={cn('outline-site-border/60 outline-1 outline-dashed', SPACER[p.size] ?? SPACER.medium)} />;
}

export interface DividerProps {
    loose?: boolean;
    spacing: 'small' | 'medium' | 'large';
}

const DIVIDER = { small: 'my-2', medium: 'my-6', large: 'my-12' };

export function DividerWidget(p: DividerProps) {
    const dark = useContext(DarkContext);
    return (
        <Loose loose={p.loose}>
            <hr className={cn('border-t', dark ? 'border-site-background/15' : 'border-site-border', DIVIDER[p.spacing] ?? DIVIDER.medium)} />
        </Loose>
    );
}

/* ─── Section ─────────────────────────────────────────────── */

export interface SectionProps {
    tone: SiteTone;
    backgroundImage: SiteImage | null;
    overlay: 'dark' | 'darker' | 'none';
    padding: 'normal' | 'small' | 'large' | 'none';
    width: 'normal' | 'narrow' | 'full';
    layout: '1' | '1-1' | '1-2' | '2-1' | '1-1-1' | '1-1-1-1';
    gap: 'normal' | 'small' | 'large';
    verticalAlign: 'top' | 'center' | 'bottom';
    anchor: string;
    col1: Slot;
    col2: Slot;
    col3: Slot;
    col4: Slot;
}

const LAYOUTS = {
    '1': { grid: '', spans: [''] },
    '1-1': { grid: 'md:grid-cols-2', spans: ['', ''] },
    '1-2': { grid: 'md:grid-cols-3', spans: ['', 'md:col-span-2'] },
    '2-1': { grid: 'md:grid-cols-3', spans: ['md:col-span-2', ''] },
    '1-1-1': { grid: 'md:grid-cols-3', spans: ['', '', ''] },
    '1-1-1-1': { grid: 'md:grid-cols-2 lg:grid-cols-4', spans: ['', '', '', ''] },
};
const PADDING = { none: 'py-0', small: 'py-12 md:py-16', normal: 'py-20 md:py-28', large: 'py-28 md:py-40' };
const GAP = { small: 'gap-6', normal: 'gap-10 lg:gap-16', large: 'gap-12 lg:gap-24' };
const VALIGN = { top: 'items-start', center: 'items-center', bottom: 'items-end' };
const OVERLAY = { dark: 'bg-site-ink/60', darker: 'bg-site-ink/80', none: '' };

/** In the editor each column arrives as a drop zone to render, not as the stored list. */
export function SectionBlock(p: Omit<SectionProps, 'col1' | 'col2' | 'col3' | 'col4'> & Record<'col1' | 'col2' | 'col3' | 'col4', SlotComponent>) {
    const dark = Boolean(p.backgroundImage) || p.tone === 'ink';
    const layout = LAYOUTS[p.layout] ?? LAYOUTS['1-1'];
    const slots = [p.col1, p.col2, p.col3, p.col4].slice(0, layout.spans.length);
    const grid = (
        <div className={cn('grid', layout.grid, GAP[p.gap] ?? GAP.normal, VALIGN[p.verticalAlign] ?? VALIGN.top)}>
            {slots.map((Column, i) => (
                <div key={i} className={layout.spans[i]}>
                    <Column className="flex flex-col gap-6" minEmptyHeight={120} />
                </div>
            ))}
        </div>
    );
    return (
        <DarkContext.Provider value={dark}>
            <section
                id={p.anchor || undefined}
                className={cn(
                    'relative isolate overflow-hidden',
                    PADDING[p.padding] ?? PADDING.normal,
                    dark ? 'bg-site-ink text-site-background' : p.tone === 'muted' ? 'bg-site-surface-muted/60' : '',
                )}
            >
                {p.backgroundImage && (
                    <>
                        <SiteImageView image={p.backgroundImage} className="absolute inset-0 -z-10 h-full rounded-none" />
                        <div aria-hidden className={cn('absolute inset-0 -z-10', OVERLAY[p.overlay] ?? OVERLAY.dark)} />
                    </>
                )}
                {p.width === 'full' ? (
                    <div className="px-6 md:px-10">{grid}</div>
                ) : p.width === 'narrow' ? (
                    <div className="mx-auto w-full max-w-4xl px-6 md:px-10">{grid}</div>
                ) : (
                    <Container>{grid}</Container>
                )}
            </section>
        </DarkContext.Provider>
    );
}
