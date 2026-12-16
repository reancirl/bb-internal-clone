/**
 * Website blocks as the page builder previews them (FEAT-014).
 *
 * The markup and classes mirror the website's section components (bb_website_revamp, for
 * example src/app/services/eifs/page.tsx) with the colours renamed to the `site-` tokens in
 * app.css. The website renders the same blocks from /api/page with its own copies of these
 * components; when one side changes, change the other. Animations are left out of the preview.
 */
import { cn } from '@/lib/utils';
import type { SiteImage, SiteTone } from '@/types/site-pages';
import { ImageIcon } from 'lucide-react';
import { createContext, type ReactNode, useContext } from 'react';

/** The website's address, so images from its /images folder can be shown in the preview. */
export const SiteUrlContext = createContext<string | null>(null);

export function useSiteImageUrl(image: SiteImage | null | undefined): string | null {
    const siteUrl = useContext(SiteUrlContext);
    if (!image) return null;
    if (image.media) return `/blog/media/${image.media}/full`;
    if (image.src) return siteUrl ? `${siteUrl}${image.src}` : null;
    return null;
}

/** "One per line" text fields become lists; blank lines are skipped. */
export const lines = (text: string | undefined) =>
    (text ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

/** Blank lines separate paragraphs. */
export const paragraphs = (text: string | undefined) =>
    (text ?? '')
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);

/**
 * Placeholders the website fills from its home model catalogue (see SitePageBlocks::schema). The
 * preview cannot know the figures, so it shows what each one stands for.
 */
export const TOKENS: Record<string, string> = {
    modelCount: 'number of home models',
    minSqft: 'smallest sq ft',
    maxSqft: 'largest sq ft',
    startingPrice: 'starting price',
    lotsLeft: 'lots left',
};

/** Swaps {placeholders} in a block's text for a readable stand-in; Puck's own props are left alone. */
export function previewTokens<T>(value: T, key = ''): T {
    if (key === 'puck') return value;
    if (typeof value === 'string') {
        return value.replace(/\{([A-Za-z]+)\}/g, (whole, name: string) => (TOKENS[name] ? `‹${TOKENS[name]}›` : whole)) as T;
    }
    if (Array.isArray(value)) return value.map((v) => previewTokens(v)) as T;
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, previewTokens(v, k)])) as T;
    }
    return value;
}

/** The website's answer format: blank lines = paragraphs, "- " lines = bullets, **bold**, [text](address). */
const INLINE = /\*\*([^*\n]+)\*\*|\[([^\]\n]*)\]\(([^)\s]*)\)/g;

function inline(text: string): ReactNode[] {
    const out: ReactNode[] = [];
    let last = 0;
    for (const m of text.matchAll(INLINE)) {
        if (m.index > last) out.push(text.slice(last, m.index));
        out.push(
            m[1] !== undefined ? (
                <strong key={m.index} className="text-site-ink font-semibold">
                    {m[1]}
                </strong>
            ) : (
                <a
                    key={m.index}
                    href={m[3]}
                    onClick={(e) => e.preventDefault()}
                    className="text-site-accent font-medium underline-offset-4 hover:underline"
                >
                    {m[2]}
                </a>
            ),
        );
        last = m.index + m[0].length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
}

export function RichText({ text }: { text: string }) {
    return (
        <div className="space-y-3">
            {paragraphs(text).map((block, i) => {
                const rows = block.split('\n');
                if (rows.every((r) => r.trimStart().startsWith('- '))) {
                    return (
                        <ul key={i} className="marker:text-site-accent list-disc space-y-1 pl-5">
                            {rows.map((r, j) => (
                                <li key={j}>{inline(r.trimStart().slice(2))}</li>
                            ))}
                        </ul>
                    );
                }
                return <p key={i}>{inline(rows.join(' '))}</p>;
            })}
        </div>
    );
}

export function Container({ className, children }: { className?: string; children: ReactNode }) {
    return <div className={cn('mx-auto w-full max-w-7xl px-6 md:px-10', className)}>{children}</div>;
}

function Section({ tone = 'default', id, children }: { tone?: SiteTone; id?: string; children: ReactNode }) {
    const toneClass = tone === 'muted' ? 'bg-site-surface-muted/60' : tone === 'ink' ? 'bg-site-ink text-site-background' : '';
    return (
        <section id={id || undefined} className={cn('py-20 md:py-28', toneClass)}>
            <Container>{children}</Container>
        </section>
    );
}

function SectionHeader({
    eyebrow,
    title,
    description,
    tone = 'default',
}: {
    eyebrow?: string;
    title?: string;
    description?: string;
    tone?: SiteTone;
}) {
    return (
        <div className="max-w-3xl">
            {eyebrow && <p className="text-site-accent mb-4 text-xs tracking-[0.32em] uppercase">{eyebrow}</p>}
            {title && <h2 className="font-site-serif text-3xl leading-tight tracking-tight md:text-5xl">{title}</h2>}
            {paragraphs(description).map((text, i) => (
                <p
                    key={i}
                    className={cn(
                        i === 0 ? 'mt-5' : 'mt-6',
                        'text-base leading-relaxed md:text-lg',
                        tone === 'ink' ? 'text-site-background/70' : 'text-site-muted',
                    )}
                >
                    {text}
                </p>
            ))}
        </div>
    );
}

function ArrowLink({ label, href }: { label?: string; href?: string }) {
    if (!label) return null;
    return (
        <a
            href={href || '#'}
            onClick={(e) => e.preventDefault()}
            className="group border-site-foreground/30 hover:border-site-accent hover:text-site-accent inline-flex items-center gap-2 border-b pb-1 text-sm tracking-wide transition"
        >
            {label}
            <span aria-hidden className="transition group-hover:translate-x-1">
                →
            </span>
        </a>
    );
}

function PrimaryButton({ label, href }: { label?: string; href?: string }) {
    if (!label) return null;
    return (
        <a
            href={href || '#'}
            onClick={(e) => e.preventDefault()}
            className="bg-site-accent text-site-accent-foreground hover:bg-site-accent-hover inline-flex items-center gap-2 rounded-sm px-7 py-4 text-sm font-medium tracking-wide transition"
        >
            {label}
            {href?.startsWith('#') && <span aria-hidden>↓</span>}
        </a>
    );
}

export function SiteImageView({ image, className }: { image: SiteImage | null | undefined; className?: string }) {
    const url = useSiteImageUrl(image);
    return (
        <div className={cn('bg-site-surface-muted relative w-full overflow-hidden rounded-sm', className)}>
            {url ? (
                <img src={url} alt={image?.alt ?? ''} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
                <div className="text-site-muted absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs">
                    <ImageIcon className="size-6" />
                    {image?.src ? <span className="px-4 text-center break-all">{image.src}</span> : <span>No image</span>}
                </div>
            )}
        </div>
    );
}

function Check({ children }: { children: ReactNode }) {
    return (
        <li className="border-site-border flex items-start gap-4 border-t pt-4">
            <span className="font-site-serif text-site-accent mt-1 text-sm">✓</span>
            <p className="text-site-ink text-base md:text-lg">{children}</p>
        </li>
    );
}

function Card({ title, description }: { title?: string; description?: string }) {
    return (
        <div className="border-site-border bg-site-surface rounded-sm border p-8">
            <h3 className="font-site-serif text-site-ink text-xl">{title}</h3>
            {description && <p className="text-site-muted mt-3 text-sm leading-relaxed">{description}</p>}
        </div>
    );
}

export type SiteSlide = { image: SiteImage | null; label: string };

/** The website's ImageSlider as a static grid: desktop columns follow the number of photos. */
const SLIDE_COLUMNS: Record<number, string> = { 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4', 5: 'md:grid-cols-5' };

function Slides({ slides, className }: { slides: SiteSlide[] | undefined; className?: string }) {
    const list = (slides ?? []).filter((s) => s.image);
    if (list.length === 0) return null;
    return (
        <div className={cn('grid gap-4', list.length === 1 ? '' : (SLIDE_COLUMNS[list.length] ?? 'md:grid-cols-3'), className)}>
            {list.map((slide, i) => (
                <div key={i} className="relative">
                    <SiteImageView image={slide.image} className="aspect-[4/3]" />
                    {slide.label && (
                        <span className="bg-site-background/80 text-site-ink absolute top-2 left-2 rounded-sm px-2 py-0.5 text-xs font-medium">
                            {slide.label}
                        </span>
                    )}
                </div>
            ))}
        </div>
    );
}

/* ─── Blocks ──────────────────────────────────────────────── */

export interface PhotoHeroProps {
    eyebrow: string;
    title: string;
    subtitle: string;
    subtitleAccent: string;
    tagline: string;
    intro: string;
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel: string;
    secondaryHref: string;
    image: SiteImage | null;
    stats: { label: string; value: string }[];
}

export function PhotoHeroBlock(p: PhotoHeroProps) {
    const url = useSiteImageUrl(p.image);
    return (
        <section className="bg-site-ink text-site-background relative isolate overflow-hidden">
            {url && <img src={url} alt={p.image?.alt ?? ''} className="absolute inset-0 -z-10 h-full w-full object-cover" />}
            <div className="from-site-ink/40 via-site-ink/30 to-site-ink/90 absolute inset-0 -z-10 bg-gradient-to-b" aria-hidden />
            <div className="from-site-ink/85 via-site-ink/50 to-site-ink/20 absolute inset-y-0 left-0 -z-10 w-full bg-gradient-to-r" aria-hidden />
            <Container className="relative pt-28 pb-14 md:pt-36 md:pb-16 lg:pt-40 lg:pb-20">
                <div className="max-w-3xl">
                    {p.eyebrow && <p className="text-site-accent mb-6 text-xs tracking-[0.32em] uppercase">{p.eyebrow}</p>}
                    <h1 className="font-site-serif text-4xl leading-[1.02] tracking-tight text-balance sm:text-5xl md:text-6xl lg:text-7xl">
                        {p.title}
                    </h1>
                    {(p.subtitle || p.subtitleAccent) && (
                        <p className="font-site-serif text-site-background/90 mt-4 text-2xl leading-snug md:text-3xl lg:text-4xl">
                            {p.subtitle}
                            {p.subtitle && p.subtitleAccent && ' '}
                            {p.subtitleAccent && <em className="text-site-accent not-italic">{p.subtitleAccent}</em>}
                        </p>
                    )}
                    {p.tagline && <p className="font-site-serif text-site-background/90 mt-7 max-w-xl text-lg italic md:text-2xl">{p.tagline}</p>}
                    {paragraphs(p.intro).map((text, i) => (
                        <p key={i} className="text-site-background/80 mt-6 max-w-xl text-base leading-relaxed md:text-lg">
                            {text}
                        </p>
                    ))}
                    {(p.primaryLabel || p.secondaryLabel) && (
                        <div className="mt-10 flex flex-wrap items-center gap-4">
                            <PrimaryButton label={p.primaryLabel} href={p.primaryHref} />
                            {p.secondaryLabel && (
                                <a
                                    href={p.secondaryHref || '#'}
                                    onClick={(e) => e.preventDefault()}
                                    className="group border-site-background/40 hover:border-site-accent hover:text-site-accent inline-flex items-center gap-2 border-b pb-1 text-sm tracking-wide transition"
                                >
                                    {p.secondaryLabel}
                                    <span aria-hidden>→</span>
                                </a>
                            )}
                        </div>
                    )}
                    {(p.stats ?? []).length > 0 && (
                        <dl className="border-site-background/15 bg-site-background/15 mt-10 grid max-w-xl grid-cols-2 gap-px overflow-hidden rounded-sm border">
                            {p.stats.map((s, i) => (
                                <div key={i} className="bg-site-ink/60 px-4 py-4">
                                    <dt className="text-site-background/60 text-[10px] tracking-[0.24em] uppercase">{s.label}</dt>
                                    <dd className="font-site-serif text-site-background mt-1 text-2xl">{s.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </div>
            </Container>
        </section>
    );
}

export interface ImageTextProps {
    tone: SiteTone;
    anchor: string;
    imageSide: 'left' | 'right';
    imageShape: '3/2' | '4/3';
    image: SiteImage | null;
    eyebrow: string;
    title: string;
    highlight: string;
    detail: string;
    description: string;
    factsTitle: string;
    facts: { value: string; unit: string; label: string }[];
    linkLabel: string;
    linkHref: string;
    captionLabel: string;
    captionText: string;
    captionLinkLabel: string;
    captionLinkHref: string;
}

export function ImageTextBlock(p: ImageTextProps) {
    const text = (
        <div key="text" className="lg:col-span-5">
            {p.eyebrow && <p className="text-site-accent text-xs tracking-[0.32em] uppercase">{p.eyebrow}</p>}
            <h2 className="font-site-serif mt-4 text-3xl leading-tight tracking-tight md:text-5xl">{p.title}</h2>
            {p.highlight && <p className="font-site-serif text-site-ink mt-6 text-2xl">{p.highlight}</p>}
            {p.detail && <p className="text-site-muted mt-2 text-[11px] tracking-[0.2em] uppercase">{p.detail}</p>}
            {paragraphs(p.description).map((t, i) => (
                <p key={i} className="text-site-muted mt-6 text-base leading-relaxed md:text-lg">
                    {t}
                </p>
            ))}
            {p.factsTitle && <p className="text-site-accent mt-8 text-[11px] tracking-[0.24em] uppercase">{p.factsTitle}</p>}
            {(p.facts ?? []).length > 0 && (
                <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5">
                    {p.facts.map((f, i) => (
                        <li key={i}>
                            <p className="font-site-serif text-site-ink text-2xl">
                                {f.value}
                                {f.unit && <span className="text-site-muted ml-1 text-xs tracking-[0.2em] uppercase">{f.unit}</span>}
                            </p>
                            <p className="text-site-muted mt-1 text-[11px] tracking-[0.2em] uppercase">{f.label}</p>
                        </li>
                    ))}
                </ul>
            )}
            {p.linkLabel && (
                <div className="mt-8">
                    <ArrowLink label={p.linkLabel} href={p.linkHref} />
                </div>
            )}
        </div>
    );
    const photo = (
        <div key="photo" className="lg:col-span-7">
            <SiteImageView image={p.image} className={p.imageShape === '4/3' ? 'aspect-[4/3]' : 'aspect-[3/2]'} />
            {(p.captionLabel || p.captionText || p.captionLinkLabel) && (
                <p className="text-site-muted mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                    {p.captionLabel && <span className="text-site-accent text-[11px] tracking-[0.24em] uppercase">{p.captionLabel}</span>}
                    {p.captionText && <span>{p.captionText}</span>}
                    {p.captionLinkLabel && (
                        <a
                            href={p.captionLinkHref || '#'}
                            onClick={(e) => e.preventDefault()}
                            className="text-site-accent inline-flex items-center gap-1.5"
                        >
                            {p.captionLinkLabel} <span aria-hidden>→</span>
                        </a>
                    )}
                </p>
            )}
        </div>
    );
    return (
        <Section tone={p.tone} id={p.anchor}>
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">{p.imageSide === 'right' ? [text, photo] : [photo, text]}</div>
        </Section>
    );
}

/** Same drawings as the website's Features block. */
export const ICON_PATHS: Record<string, string> = {
    home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z',
    insulation: 'M12 3v18M8 7c1.5 1 2.5 1 4 0s2.5-1 4 0M8 12c1.5 1 2.5 1 4 0s2.5-1 4 0M8 17c1.5 1 2.5 1 4 0s2.5-1 4 0',
    roof: 'M3 12 12 4l9 8M6 11.5V20h12v-8.5',
    heat: 'M12 21a6 6 0 0 1-6-6c0-4 6-11 6-11s6 7 6 11a6 6 0 0 1-6 6Z',
    cool: 'M12 3v18M5.6 6.5l12.8 11M18.4 6.5 5.6 17.5M4 12h16',
    counter: 'M4 8h16v3H4V8Zm2 3v7m12-7v7M4 18h16',
    check: 'm5 12.5 4.5 4.5L19 7.5',
};

export interface FeaturesProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    description: string;
    items: { icon: string; title: string; body: string }[];
}

export function FeaturesBlock(p: FeaturesProps) {
    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} description={p.description} tone={p.tone} />
            <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {(p.items ?? []).map((item, i) => (
                    <div key={i} className="flex gap-4">
                        <span className="border-site-border text-site-accent mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border">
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
                                <path d={ICON_PATHS[item.icon] ?? ICON_PATHS.check} />
                            </svg>
                        </span>
                        <div>
                            <h3 className="font-site-serif text-site-ink text-xl">{item.title}</h3>
                            <p className="text-site-muted mt-2 text-sm leading-relaxed">{item.body}</p>
                        </div>
                    </div>
                ))}
            </div>
        </Section>
    );
}

export interface PhotoCardsProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    description: string;
    cards: { image: SiteImage | null; badge: string; title: string; href: string }[];
    linkLabel: string;
    linkHref: string;
}

export function PhotoCardsBlock(p: PhotoCardsProps) {
    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} description={p.description} tone={p.tone} />
            <div className="mt-14 grid gap-6 md:grid-cols-2">
                {(p.cards ?? []).map((card, i) => (
                    <div key={i} className="border-site-border bg-site-surface overflow-hidden rounded-sm border">
                        <SiteImageView image={card.image} className="aspect-[4/3] rounded-none" />
                        <div className="px-5 py-4">
                            {card.badge && <p className="text-site-accent text-[11px] tracking-[0.2em] uppercase">{card.badge}</p>}
                            <p className="font-site-serif text-site-ink mt-1 text-base">{card.title}</p>
                        </div>
                    </div>
                ))}
            </div>
            {p.linkLabel && (
                <div className="mt-12">
                    <ArrowLink label={p.linkLabel} href={p.linkHref} />
                </div>
            )}
        </Section>
    );
}

export interface TestimonialsProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    items: { quote: string; name: string; source: string; href: string }[];
}

export function TestimonialsBlock(p: TestimonialsProps) {
    const dark = p.tone === 'ink';
    return (
        <Section tone={p.tone}>
            <div className="text-center">
                {p.eyebrow && <p className="text-site-accent text-xs tracking-[0.32em] uppercase">{p.eyebrow}</p>}
                {p.title && <h2 className="font-site-serif mx-auto mt-4 max-w-3xl text-3xl leading-tight tracking-tight md:text-5xl">{p.title}</h2>}
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
                {(p.items ?? []).map((t, i) => (
                    <figure
                        key={i}
                        className={cn(
                            'flex h-full flex-col rounded-sm border p-8',
                            dark ? 'border-site-background/15 bg-site-background/5' : 'border-site-border bg-site-surface',
                        )}
                    >
                        <p className="text-site-accent">★★★★★</p>
                        <blockquote
                            className={cn('font-site-serif mt-4 flex-1 text-lg leading-relaxed', dark ? 'text-site-background' : 'text-site-ink')}
                        >
                            &ldquo;{t.quote}&rdquo;
                        </blockquote>
                        <figcaption className="mt-6 flex flex-col gap-2 text-sm">
                            <span className="font-medium">{t.name}</span>
                            {t.source && <span className="text-site-accent text-xs tracking-[0.24em] uppercase">{t.source}</span>}
                        </figcaption>
                    </figure>
                ))}
            </div>
        </Section>
    );
}

export interface HeroProps {
    eyebrow: string;
    title: string;
    intro: string;
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel: string;
    secondaryHref: string;
    image: SiteImage | null;
}

export function HeroBlock(p: HeroProps) {
    return (
        <section className="border-site-border/60 relative isolate overflow-hidden border-b">
            <Container className="relative grid gap-12 py-24 md:py-32 lg:grid-cols-12">
                <div className="lg:col-span-6">
                    {p.eyebrow && <p className="text-site-accent text-xs tracking-[0.32em] uppercase">{p.eyebrow}</p>}
                    <h1 className="font-site-serif text-site-ink mt-6 text-4xl leading-[1.05] tracking-tight md:text-6xl lg:text-7xl">{p.title}</h1>
                    {p.intro && <p className="text-site-muted mt-6 max-w-xl text-base leading-relaxed md:text-lg">{p.intro}</p>}
                    <div className="mt-10 flex flex-wrap items-center gap-4">
                        <PrimaryButton label={p.primaryLabel} href={p.primaryHref} />
                        <ArrowLink label={p.secondaryLabel} href={p.secondaryHref} />
                    </div>
                </div>
                <div className="lg:col-span-6">
                    <SiteImageView image={p.image} className="aspect-[4/3]" />
                </div>
            </Container>
        </section>
    );
}

export interface TextSectionProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    description: string;
}

export function TextSectionBlock(p: TextSectionProps) {
    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} description={p.description} tone={p.tone} />
        </Section>
    );
}

export interface CardGridProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    description: string;
    columns: '2' | '3' | '4';
    cards: { title: string; description: string; linkLabel: string; href: string }[];
    images: SiteSlide[];
    linkLabel: string;
    linkHref: string;
}

const GRID_COLUMNS = { '2': 'md:grid-cols-2', '3': 'md:grid-cols-2 lg:grid-cols-3', '4': 'md:grid-cols-2 lg:grid-cols-4' };

export function CardGridBlock(p: CardGridProps) {
    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} description={p.description} tone={p.tone} />
            <div className={cn('mt-14 grid gap-6', GRID_COLUMNS[p.columns] ?? GRID_COLUMNS['3'])}>
                {(p.cards ?? []).map((card, i) =>
                    card.href ? (
                        <div key={i} className="border-site-border bg-site-surface flex h-full flex-col justify-between rounded-sm border p-8">
                            <div>
                                <h3 className="font-site-serif text-site-ink text-xl">{card.title}</h3>
                                {card.description && <p className="text-site-muted mt-3 text-sm leading-relaxed">{card.description}</p>}
                            </div>
                            {card.linkLabel && (
                                <span className="text-site-accent mt-8 inline-flex items-center gap-2 text-sm">
                                    {card.linkLabel} <span aria-hidden>→</span>
                                </span>
                            )}
                        </div>
                    ) : (
                        <Card key={i} title={card.title} description={card.description} />
                    ),
                )}
            </div>
            {p.linkLabel && (
                <div className="mt-12">
                    <ArrowLink label={p.linkLabel} href={p.linkHref} />
                </div>
            )}
            <Slides slides={p.images} className="mt-14" />
        </Section>
    );
}

export interface SplitTextProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    description: string;
    body: string;
}

export function SplitTextBlock(p: SplitTextProps) {
    return (
        <Section tone={p.tone}>
            <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                    <SectionHeader eyebrow={p.eyebrow} title={p.title} description={p.description} tone={p.tone} />
                </div>
                <div className="lg:col-span-6 lg:col-start-7">
                    <div
                        className={cn(
                            'space-y-6 text-base leading-relaxed md:text-lg',
                            p.tone === 'ink' ? 'text-site-background/70' : 'text-site-muted',
                        )}
                    >
                        {paragraphs(p.body).map((text, i) => (
                            <p key={i}>{text}</p>
                        ))}
                    </div>
                </div>
            </div>
        </Section>
    );
}

export interface ChecklistProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    description: string;
    listTitle: string;
    listStyle: 'lines' | 'compact' | 'tiles';
    items: string;
    note: string;
    linkLabel: string;
    linkHref: string;
}

export function ChecklistBlock(p: ChecklistProps) {
    return (
        <Section tone={p.tone}>
            <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                    <SectionHeader eyebrow={p.eyebrow} title={p.title} description={p.description} tone={p.tone} />
                </div>
                <div className="lg:col-span-6 lg:col-start-7">
                    {p.listTitle && <h3 className="text-site-accent mb-6 text-xs tracking-[0.24em] uppercase">{p.listTitle}</h3>}
                    {p.listStyle === 'tiles' ? (
                        <ul className="grid grid-cols-2 gap-4">
                            {lines(p.items).map((item, i) => (
                                <li
                                    key={i}
                                    className="border-site-border bg-site-surface font-site-serif text-site-ink rounded-sm border px-5 py-4 text-center text-xl"
                                >
                                    {item}
                                </li>
                            ))}
                        </ul>
                    ) : p.listStyle === 'compact' ? (
                        <ul className="space-y-3">
                            {lines(p.items).map((item, i) => (
                                <li key={i} className="text-site-muted flex items-start gap-3 text-sm">
                                    <span className="font-site-serif text-site-accent mt-1">✓</span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <ul className="space-y-4">
                            {lines(p.items).map((item, i) => (
                                <Check key={i}>{item}</Check>
                            ))}
                        </ul>
                    )}
                    {p.note && <p className="text-site-muted mt-8 text-sm leading-relaxed">{p.note}</p>}
                    {p.linkLabel && (
                        <div className="mt-8">
                            <ArrowLink label={p.linkLabel} href={p.linkHref} />
                        </div>
                    )}
                </div>
            </div>
        </Section>
    );
}

export interface ComparisonProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    leftTitle: string;
    leftItems: string;
    leftStyle: 'muted' | 'checks';
    rightTitle: string;
    rightItems: string;
    note: string;
}

/** Two columns side by side, the right one black: "Traditional vs. Design-Build". */
export function ComparisonBlock(p: ComparisonProps) {
    const muted = p.leftStyle !== 'checks';
    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} tone={p.tone} />
            <div className="border-site-border mt-12 grid gap-0 overflow-hidden rounded-sm border md:grid-cols-2">
                <div className="bg-site-surface p-8 md:p-10">
                    <h3 className={cn('font-site-serif text-xl', muted ? 'text-site-muted' : 'text-site-ink')}>{p.leftTitle}</h3>
                    <ul className="mt-6 space-y-4">
                        {lines(p.leftItems).map((item, i) => (
                            <li key={i} className="text-site-muted flex items-start gap-3 text-sm">
                                {muted ? (
                                    <span className="text-site-muted/50 mt-0.5">•</span>
                                ) : (
                                    <span className="font-site-serif text-site-accent mt-0.5">✓</span>
                                )}
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="bg-site-ink p-8 md:p-10">
                    <h3 className="font-site-serif text-site-background text-xl">{p.rightTitle}</h3>
                    <ul className="mt-6 space-y-4">
                        {lines(p.rightItems).map((item, i) => (
                            <li key={i} className="text-site-background flex items-start gap-3 text-sm">
                                <span className="font-site-serif text-site-accent mt-0.5">✓</span>
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
            {p.note && <p className="text-site-muted mt-8 text-sm leading-relaxed">{p.note}</p>}
        </Section>
    );
}

export interface ProjectsProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    layout: 'list' | 'feature';
    upgradesLabel: string;
    resultLabel: string;
    projects: { title: string; description: string; upgrades: string; result: string; images: SiteSlide[] }[];
    linkLabel: string;
    linkHref: string;
}

/** "feature" shows only the first project: its name as the heading, photos, then two columns. */
export function ProjectsBlock(p: ProjectsProps) {
    const featured = p.layout === 'feature' ? p.projects?.[0] : undefined;
    if (featured) {
        return (
            <Section tone={p.tone}>
                <SectionHeader eyebrow={p.eyebrow} title={featured.title} description={featured.description} tone={p.tone} />
                <Slides slides={featured.images} className="mt-14" />
                <div className="mt-10 grid gap-6 md:grid-cols-2">
                    <div>
                        <h3 className="font-site-serif text-site-ink text-xl">{p.upgradesLabel || 'Key Upgrades'}</h3>
                        <ul className="mt-4 space-y-2">
                            {lines(featured.upgrades).map((item, j) => (
                                <li key={j} className="text-site-muted flex items-start gap-3 text-sm">
                                    <span className="font-site-serif text-site-accent mt-1">✓</span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h3 className="font-site-serif text-site-ink text-xl">{p.resultLabel || 'The Result'}</h3>
                        <p className="text-site-muted mt-4 text-sm leading-relaxed">{featured.result}</p>
                    </div>
                </div>
                {p.linkLabel && (
                    <div className="mt-12">
                        <ArrowLink label={p.linkLabel} href={p.linkHref} />
                    </div>
                )}
            </Section>
        );
    }

    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} tone={p.tone} />
            {/* Write-ups without photos sit closer together. */}
            <div className={cn('mt-14', (p.projects ?? []).some((x) => x.images?.some((s) => s.image)) ? 'space-y-20' : 'space-y-16')}>
                {(p.projects ?? []).map((project, i) => (
                    <article key={i}>
                        <div className="border-site-border border-t pt-10">
                            <h3 className="font-site-serif text-site-ink text-2xl md:text-3xl">{project.title}</h3>
                            {project.description && (
                                <p className="text-site-muted mt-3 max-w-3xl text-sm leading-relaxed md:text-base">{project.description}</p>
                            )}
                        </div>
                        <div className="mt-8 grid gap-6 md:grid-cols-2">
                            <div>
                                <h4 className="text-site-accent text-xs tracking-[0.24em] uppercase">{p.upgradesLabel || 'Key Upgrades'}</h4>
                                <ul className="mt-4 space-y-2">
                                    {lines(project.upgrades).map((item, j) => (
                                        <li key={j} className="text-site-muted flex items-start gap-3 text-sm">
                                            <span className="font-site-serif text-site-accent mt-1">✓</span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div>
                                <h4 className="text-site-accent text-xs tracking-[0.24em] uppercase">{p.resultLabel || 'The Result'}</h4>
                                <p className="text-site-muted mt-4 text-sm leading-relaxed">{project.result}</p>
                            </div>
                        </div>
                        <Slides slides={project.images} />
                    </article>
                ))}
            </div>
            {p.linkLabel && (
                <div className="mt-14">
                    <ArrowLink label={p.linkLabel} href={p.linkHref} />
                </div>
            )}
        </Section>
    );
}

export interface ProcessProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    steps: { title: string; description: string }[];
}

const STEP_COLUMNS: Record<number, string> = { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6' };

export function ProcessBlock(p: ProcessProps) {
    const steps = p.steps ?? [];
    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} tone={p.tone} />
            <ol className={cn('mt-16 grid gap-10 md:grid-cols-2', STEP_COLUMNS[steps.length] ?? 'lg:grid-cols-4')}>
                {steps.map((step, i) => (
                    <li key={i} className="border-site-border border-t pt-6">
                        <p className="font-site-serif text-site-accent text-sm">Step {String(i + 1).padStart(2, '0')}</p>
                        <h3 className="font-site-serif text-site-ink mt-3 text-xl">{step.title}</h3>
                        <p className="text-site-muted mt-3 text-sm leading-relaxed">{step.description}</p>
                    </li>
                ))}
            </ol>
        </Section>
    );
}

export interface GalleryProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    description: string;
    images: { image: SiteImage | null }[];
    linkLabel: string;
    linkHref: string;
}

export function GalleryBlock(p: GalleryProps) {
    return (
        <Section tone={p.tone}>
            <SectionHeader eyebrow={p.eyebrow} title={p.title} description={p.description} tone={p.tone} />
            <div className="mt-14 grid gap-6 md:grid-cols-3">
                {(p.images ?? []).map((item, i) => (
                    <SiteImageView key={i} image={item.image} className="border-site-border aspect-[4/3] border" />
                ))}
            </div>
            {p.linkLabel && (
                <div className="mt-12">
                    <ArrowLink label={p.linkLabel} href={p.linkHref} />
                </div>
            )}
        </Section>
    );
}

export interface FaqProps {
    tone: SiteTone;
    eyebrow: string;
    title: string;
    layout: 'side' | 'stacked' | 'wide';
    items: { question: string; answer: string }[];
}

/** The website shows an accordion; the preview opens every answer so all of it can be read. */
export function FaqBlock(p: FaqProps) {
    const header = <SectionHeader eyebrow={p.eyebrow} title={p.title} tone={p.tone} />;
    const answers = (
        <div className="divide-site-border border-site-border divide-y border-y">
            {(p.items ?? []).map((item, i) => (
                <div key={i} className="py-6">
                    <p className="font-site-serif text-site-ink text-lg md:text-xl">{item.question}</p>
                    <div className="text-site-muted mt-3 text-sm leading-relaxed md:text-base">
                        <RichText text={item.answer} />
                    </div>
                </div>
            ))}
        </div>
    );

    return (
        <Section tone={p.tone}>
            {p.layout === 'stacked' || p.layout === 'wide' ? (
                <>
                    {header}
                    <div className={cn('mt-12', p.layout === 'stacked' && 'max-w-3xl')}>{answers}</div>
                </>
            ) : (
                <div className="grid gap-12 lg:grid-cols-12">
                    <div className="lg:col-span-4">{header}</div>
                    <div className="lg:col-span-7 lg:col-start-6">{answers}</div>
                </div>
            )}
        </Section>
    );
}

export interface CallToActionProps {
    eyebrow: string;
    title: string;
    text: string;
    buttonLabel: string;
    buttonHref: string;
    secondaryLabel: string;
    secondaryHref: string;
    secondaryStyle: 'link' | 'button';
    image: SiteImage | null;
}

export function CallToActionBlock(p: CallToActionProps) {
    return (
        <Section tone="ink">
            <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
                <div className="max-w-2xl">
                    {p.eyebrow && <p className="text-site-accent mb-4 text-xs tracking-[0.32em] uppercase">{p.eyebrow}</p>}
                    <h2 className="font-site-serif text-site-background text-3xl leading-tight md:text-5xl">{p.title}</h2>
                    {p.text && <p className="text-site-background/70 mt-4 text-sm leading-relaxed md:text-base">{p.text}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-4">
                    <PrimaryButton label={p.buttonLabel} href={p.buttonHref} />
                    {p.secondaryLabel && p.secondaryStyle === 'button' && (
                        <a
                            href={p.secondaryHref || '#'}
                            onClick={(e) => e.preventDefault()}
                            className="border-site-background/40 text-site-background hover:border-site-accent-hover hover:bg-site-accent-hover hover:text-site-accent-foreground inline-flex items-center rounded-sm border px-6 py-3 text-sm font-medium tracking-wide transition"
                        >
                            {p.secondaryLabel}
                        </a>
                    )}
                    {p.secondaryLabel && p.secondaryStyle !== 'button' && (
                        <a
                            href={p.secondaryHref || '#'}
                            onClick={(e) => e.preventDefault()}
                            className="group border-site-background/40 text-site-background hover:border-site-accent hover:text-site-accent inline-flex items-center gap-2 border-b pb-1 text-sm tracking-wide transition"
                        >
                            {p.secondaryLabel}
                            <span aria-hidden className="transition group-hover:translate-x-1">
                                →
                            </span>
                        </a>
                    )}
                </div>
            </div>
            {p.image && <SiteImageView image={p.image} className="mt-12 aspect-[21/9]" />}
        </Section>
    );
}
