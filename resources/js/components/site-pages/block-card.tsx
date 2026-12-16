import { SiteUrlContext } from '@/components/site-pages/blocks';
import { sitePageConfig } from '@/components/site-pages/config';
import {
    AlignLeft,
    Columns3,
    GripVertical,
    Heading,
    Image,
    LayoutTemplate,
    ListChecks,
    ListOrdered,
    MessageSquareQuote,
    Minus,
    MousePointer2,
    MoveVertical,
    Play,
    SquareArrowOutUpRight,
    SquareStack,
    type LucideIcon,
} from 'lucide-react';
import { useContext, type ReactNode } from 'react';

type Preview =
    | 'columns'
    | 'heading'
    | 'text'
    | 'image'
    | 'button'
    | 'list'
    | 'figure'
    | 'quote'
    | 'video'
    | 'spacer'
    | 'divider'
    | 'hero'
    | 'split'
    | 'cards'
    | 'gallery'
    | 'faq'
    | 'cta';
type BlockPresentation = { icon: LucideIcon; description: string; preview: Preview };

const presentations: Record<string, BlockPresentation> = {
    Section: { icon: Columns3, description: 'Arrange widgets in one or more columns.', preview: 'columns' },
    Heading: { icon: Heading, description: 'A title, subtitle or section heading.', preview: 'heading' },
    Text: { icon: AlignLeft, description: 'Paragraphs, links and formatted wording.', preview: 'text' },
    Image: { icon: Image, description: 'A photo with an optional caption.', preview: 'image' },
    Button: { icon: MousePointer2, description: 'A clear action linking to another page.', preview: 'button' },
    List: { icon: ListChecks, description: 'An easy-to-scan list of key points.', preview: 'list' },
    IconBox: { icon: SquareStack, description: 'An icon, heading and short explanation.', preview: 'cards' },
    Figure: { icon: Heading, description: 'Highlight a number or key statistic.', preview: 'figure' },
    Quote: { icon: MessageSquareQuote, description: 'A quotation with a name or source.', preview: 'quote' },
    Video: { icon: Play, description: 'An embedded YouTube or Vimeo video.', preview: 'video' },
    Spacer: { icon: MoveVertical, description: 'Add breathing room between elements.', preview: 'spacer' },
    Divider: { icon: Minus, description: 'A simple line separating your content.', preview: 'divider' },
    PhotoHero: { icon: Image, description: 'A full photo with a headline and actions.', preview: 'hero' },
    Hero: { icon: LayoutTemplate, description: 'Introduce a page with text and a photo.', preview: 'split' },
    ImageText: { icon: Columns3, description: 'Place a photo beside a content section.', preview: 'split' },
    Features: { icon: SquareStack, description: 'Show benefits in a row of feature cards.', preview: 'cards' },
    PhotoCards: { icon: Image, description: 'A collection of linked photo cards.', preview: 'gallery' },
    Testimonials: { icon: MessageSquareQuote, description: 'Display customer comments and names.', preview: 'quote' },
    TextSection: { icon: AlignLeft, description: 'A complete section for longer wording.', preview: 'text' },
    CardGrid: { icon: SquareStack, description: 'Organize related content into a grid.', preview: 'cards' },
    SplitText: { icon: Columns3, description: 'Balance a heading and text side by side.', preview: 'columns' },
    Checklist: { icon: ListChecks, description: 'Present services or benefits as a checklist.', preview: 'list' },
    Comparison: { icon: Columns3, description: 'Compare two options side by side.', preview: 'columns' },
    Projects: { icon: Image, description: 'Show project stories and photographs.', preview: 'gallery' },
    Process: { icon: ListOrdered, description: 'Explain a process in numbered steps.', preview: 'list' },
    Gallery: { icon: Image, description: 'Arrange multiple photos in a gallery.', preview: 'gallery' },
    Faq: { icon: ListChecks, description: 'Questions with expandable answers.', preview: 'faq' },
    CallToAction: { icon: SquareArrowOutUpRight, description: 'A closing message and action button.', preview: 'cta' },
};

/** Lightweight layout illustrations; no live widgets, animations or network images in the drawer. */
function BlockThumbnail({ kind }: { kind: Preview }) {
    const line = (x: number, y: number, width: number, opacity = 0.35) => (
        <rect x={x} y={y} width={width} height="3" rx="1.5" fill="currentColor" opacity={opacity} />
    );
    const photo = (x: number, y: number, width: number, height: number) => (
        <g>
            <rect x={x} y={y} width={width} height={height} rx="3" fill="currentColor" opacity="0.12" />
            <path
                d={`M ${x + 4} ${y + height - 5} L ${x + width * 0.36} ${y + height * 0.43} L ${x + width * 0.56} ${y + height * 0.68} L ${x + width * 0.72} ${y + height * 0.5} L ${x + width - 4} ${y + height - 5} Z`}
                fill="currentColor"
                opacity="0.24"
            />
            <circle cx={x + width * 0.72} cy={y + height * 0.27} r="3" fill="#b78b4a" />
        </g>
    );
    const button = (x: number, y: number, width = 42) => <rect x={x} y={y} width={width} height="10" rx="3" fill="#b78b4a" />;

    let content: ReactNode;
    switch (kind) {
        case 'columns':
            content = (
                <>
                    {[10, 60, 110].map((x) => (
                        <g key={x}>
                            <rect
                                x={x}
                                y="10"
                                width="40"
                                height="42"
                                rx="3"
                                fill="currentColor"
                                fillOpacity="0.05"
                                stroke="currentColor"
                                strokeOpacity="0.35"
                                strokeDasharray="3 3"
                            />
                            {line(x + 6, 20, 27)}
                            {line(x + 6, 29, 22)}
                            {line(x + 6, 38, 25)}
                        </g>
                    ))}
                </>
            );
            break;
        case 'hero':
            content = (
                <>
                    {photo(8, 5, 144, 52)}
                    <rect x="8" y="5" width="144" height="52" rx="3" fill="#172332" opacity="0.65" />
                    <rect x="19" y="18" width="78" height="5" rx="2" fill="white" />
                    <rect x="19" y="29" width="57" height="3" rx="1.5" fill="white" opacity="0.6" />
                    {button(19, 39)}
                </>
            );
            break;
        case 'split':
            content = (
                <>
                    {photo(85, 8, 65, 46)}
                    {line(12, 16, 60, 0.7)}
                    {line(12, 26, 54)}
                    {line(12, 33, 47)}
                    {button(12, 43)}
                </>
            );
            break;
        case 'image':
        case 'video':
            content = (
                <>
                    {photo(25, 6, 110, 45)}
                    {kind === 'video' ? (
                        <>
                            <circle cx="80" cy="28" r="11" fill="#172332" opacity="0.8" />
                            <path d="M77 22 L86 28 L77 34 Z" fill="white" />
                        </>
                    ) : (
                        line(49, 56, 62)
                    )}
                </>
            );
            break;
        case 'cards':
        case 'gallery':
            content = (
                <>
                    {[10, 61, 112].map((x) => (
                        <g key={x}>
                            {kind === 'gallery' ? (
                                photo(x, 10, 38, 29)
                            ) : (
                                <rect x={x + 12} y="12" width="14" height="14" rx="4" fill="#b78b4a" opacity="0.8" />
                            )}
                            {line(x + 2, 44, 32, 0.65)}
                            {line(x + 5, 51, 26)}
                        </g>
                    ))}
                </>
            );
            break;
        case 'heading':
            content = (
                <>
                    {line(22, 17, 35)}
                    <rect x="22" y="27" width="110" height="8" rx="2" fill="currentColor" opacity="0.7" />
                    {line(22, 43, 73)}
                </>
            );
            break;
        case 'button':
            content = (
                <>
                    {button(45, 24, 70)}
                    <path d="M76 40 L79 52 L82 48 L87 48 Z" fill="currentColor" opacity="0.6" />
                </>
            );
            break;
        case 'list':
        case 'faq':
            content = (
                <>
                    {[14, 29, 44].map((y) => (
                        <g key={y}>
                            {kind === 'list' ? (
                                <circle cx="23" cy={y + 1} r="3" fill="#b78b4a" />
                            ) : (
                                <path d={`M22 ${y} h6 m-3 -3 v6`} stroke="#b78b4a" strokeWidth="1.5" />
                            )}
                            {line(36, y, 100)}
                            {kind === 'faq' && line(36, y + 7, 76, 0.18)}
                        </g>
                    ))}
                </>
            );
            break;
        case 'figure':
            content = (
                <>
                    <text x="80" y="37" textAnchor="middle" fill="#b78b4a" fontSize="26" fontWeight="700">
                        123
                    </text>
                    {line(52, 47, 56)}
                </>
            );
            break;
        case 'quote':
            content = (
                <>
                    <text x="16" y="33" fill="#b78b4a" fontSize="35">
                        “
                    </text>
                    {line(43, 19, 94)}
                    {line(43, 28, 84)}
                    {line(43, 37, 64)}
                    {line(43, 49, 37, 0.65)}
                </>
            );
            break;
        case 'spacer':
            content = (
                <>
                    <path d="M18 12 H142 M18 50 H142" stroke="currentColor" opacity="0.25" strokeDasharray="3 3" />
                    <path d="M80 17 v28 m-4 -24 4 -4 4 4 m-8 20 4 4 4 -4" fill="none" stroke="#b78b4a" strokeWidth="1.5" />
                </>
            );
            break;
        case 'divider':
            content = <path d="M18 31 H142" stroke="#b78b4a" strokeWidth="2" />;
            break;
        case 'cta':
            content = (
                <>
                    <rect x="8" y="8" width="144" height="46" rx="4" fill="#172332" />{' '}
                    <rect x="18" y="22" width="72" height="4" rx="2" fill="white" />
                    <rect x="18" y="33" width="58" height="3" rx="1.5" fill="white" opacity="0.5" />
                    {button(101, 26, 40)}
                </>
            );
            break;
        default:
            content = (
                <>
                    {line(18, 13, 84, 0.65)}
                    {[26, 34, 42, 50].map((y) => (
                        <g key={y}>{line(18, y, y === 50 ? 84 : 122)}</g>
                    ))}
                </>
            );
    }

    return (
        <svg viewBox="0 0 160 62" className="h-16 w-full text-slate-500 dark:text-slate-400" aria-hidden="true" focusable="false">
            {content}
        </svg>
    );
}

function PhotoThumbnail({ kind, source }: { kind: Preview; source: (path: string) => string }) {
    const exterior = '/images/cornerstone-estate/cornerstone-estate-home-dusk-buffalo-wy.webp';
    const photos = [
        '/images/gallery/custom-log-home-exterior-buffalo-wy.webp',
        '/images/gallery/custom-log-home-kitchen-interior-buffalo-wy.webp',
        '/images/gallery/dark-wood-kitchen-remodel-peninsula-buffalo-wy.webp',
    ];
    const photo = (path: string, className: string) => (
        <img
            src={source(path)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className={className}
            onError={(event) => {
                event.currentTarget.style.opacity = '0';
            }}
        />
    );

    if (kind === 'hero') {
        return (
            <div className="relative h-28 overflow-hidden bg-slate-800">
                {photo(exterior, 'absolute inset-0 h-full w-full object-cover')}
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/45 to-transparent" />
                <div className="absolute inset-x-3 top-5 space-y-2 text-white">
                    <p className="text-[7px] font-medium tracking-[0.18em] text-amber-200 uppercase">A place to call home</p>
                    <p className="font-serif text-lg leading-tight">Designed for life.</p>
                    <span className="inline-block rounded-sm bg-amber-200 px-2.5 py-1 text-[7px] font-semibold text-slate-900">Explore homes →</span>
                </div>
            </div>
        );
    }
    if (kind === 'split') {
        return (
            <div className="grid h-28 grid-cols-2 gap-3 bg-stone-50 p-3 text-slate-700">
                <div className="flex flex-col justify-center gap-2">
                    <span className="h-1 w-6 rounded bg-amber-600/50" />
                    <span className="font-serif text-[12px] leading-tight">
                        Spaces made
                        <br />
                        for living.
                    </span>
                    <span className="h-0.5 w-full rounded bg-slate-300" />
                    <span className="h-0.5 w-3/4 rounded bg-slate-300" />
                    <span className="h-2.5 w-9 rounded-sm bg-amber-600/75" />
                </div>
                <div className="overflow-hidden rounded-sm bg-stone-200">{photo(photos[0], 'h-full w-full object-cover')}</div>
            </div>
        );
    }
    if (kind === 'gallery') {
        return (
            <div className="h-28 space-y-2 bg-stone-50 px-2.5 py-3">
                <div className="mx-auto h-1 w-14 rounded bg-slate-500/60" />
                <div className="grid h-16 grid-cols-3 gap-1.5">
                    {photos.map((path) => (
                        <div key={path} className="overflow-hidden rounded-sm bg-stone-200">
                            {photo(path, 'h-full w-full object-cover')}
                        </div>
                    ))}
                </div>
            </div>
        );
    }
    return (
        <div className="h-28 bg-stone-100 p-2.5">
            <div className="h-full overflow-hidden rounded-sm bg-stone-200">{photo(photos[1], 'h-full w-full object-cover')}</div>
        </div>
    );
}

export function BlockCard({ name }: { name: string; children: ReactNode }) {
    const presentation = presentations[name] ?? { icon: LayoutTemplate, description: 'Drag this block onto your page.', preview: 'text' as const };
    const Icon = presentation.icon;
    const title = sitePageConfig.components[name as keyof typeof sitePageConfig.components]?.label ?? name;
    const siteUrl = useContext(SiteUrlContext);
    const usesPhotos = !!siteUrl && ['hero', 'split', 'image', 'gallery'].includes(presentation.preview);

    return (
        <div
            className="group border-border bg-background hover:border-primary/60 w-full min-w-0 cursor-grab overflow-hidden rounded-lg border text-left shadow-sm transition-colors select-none active:cursor-grabbing"
            data-block-preview={name}
        >
            <div className="bg-muted/50 border-border/60 pointer-events-none relative overflow-hidden border-b" aria-hidden="true">
                {usesPhotos ? (
                    <PhotoThumbnail kind={presentation.preview} source={(path) => `${siteUrl}${path}`} />
                ) : (
                    <div className="flex h-24 items-center px-2">
                        <BlockThumbnail kind={presentation.preview} />
                    </div>
                )}
            </div>
            <div className="pointer-events-none space-y-2 p-3">
                <div className="flex items-center gap-2">
                    <span className="bg-primary/10 text-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-md">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-foreground min-w-0 flex-1 text-xs leading-snug font-semibold">{title}</span>
                    <GripVertical className="text-muted-foreground/60 h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <p className="text-muted-foreground text-[11px] leading-relaxed">{presentation.description}</p>
                <p className="text-primary text-[9px] font-medium tracking-wide uppercase">Drag onto your page</p>
            </div>
        </div>
    );
}
