/**
 * Puck configuration for the website page builder (FEAT-014): which blocks exist, their fields,
 * and their defaults. Keep block names and field names in step with App\Support\SitePageBlocks
 * (which validates every save) and with the website's block components.
 */
import {
    CallToActionBlock,
    type CallToActionProps,
    CardGridBlock,
    type CardGridProps,
    ChecklistBlock,
    type ChecklistProps,
    ComparisonBlock,
    type ComparisonProps,
    FaqBlock,
    type FaqProps,
    FeaturesBlock,
    type FeaturesProps,
    GalleryBlock,
    type GalleryProps,
    HeroBlock,
    type HeroProps,
    ImageTextBlock,
    type ImageTextProps,
    PhotoCardsBlock,
    type PhotoCardsProps,
    PhotoHeroBlock,
    type PhotoHeroProps,
    previewTokens,
    ProcessBlock,
    type ProcessProps,
    ProjectsBlock,
    type ProjectsProps,
    SplitTextBlock,
    type SplitTextProps,
    TestimonialsBlock,
    type TestimonialsProps,
    TextSectionBlock,
    type TextSectionProps,
    TOKENS,
} from '@/components/site-pages/blocks';
import { ImageField } from '@/components/site-pages/image-field';
import {
    type ButtonProps,
    ButtonWidget,
    type DividerProps,
    DividerWidget,
    type FigureProps,
    FigureWidget,
    type HeadingProps,
    HeadingWidget,
    type IconBoxProps,
    IconBoxWidget,
    type ImageProps,
    ImageWidget,
    type ListProps,
    ListWidget,
    type QuoteProps,
    QuoteWidget,
    SectionBlock,
    type SectionProps,
    type SpacerProps,
    SpacerWidget,
    type TextProps,
    TextWidget,
    type VideoProps,
    VideoWidget,
} from '@/components/site-pages/layout';
import type { SiteImage, SitePageRootProps } from '@/types/site-pages';
import type { Config, CustomField, Field } from '@puckeditor/core';

type Blocks = {
    Section: SectionProps;
    Heading: HeadingProps;
    Text: TextProps;
    Image: ImageProps;
    Button: ButtonProps;
    List: ListProps;
    IconBox: IconBoxProps;
    Figure: FigureProps;
    Quote: QuoteProps;
    Video: VideoProps;
    Spacer: SpacerProps;
    Divider: DividerProps;
    PhotoHero: PhotoHeroProps;
    Hero: HeroProps;
    ImageText: ImageTextProps;
    Features: FeaturesProps;
    PhotoCards: PhotoCardsProps;
    Testimonials: TestimonialsProps;
    TextSection: TextSectionProps;
    CardGrid: CardGridProps;
    SplitText: SplitTextProps;
    Checklist: ChecklistProps;
    Comparison: ComparisonProps;
    Projects: ProjectsProps;
    Process: ProcessProps;
    Gallery: GalleryProps;
    Faq: FaqProps;
    CallToAction: CallToActionProps;
};

const text = (label: string, placeholder?: string): Field<string> => ({ type: 'text', label, placeholder });
const textarea = (label: string, placeholder?: string): Field<string> => ({ type: 'textarea', label, placeholder });
const link = (label: string): Field<string> => ({ type: 'text', label, placeholder: '/services or https://…' });

const tone: Field<'default' | 'muted' | 'ink'> = {
    type: 'radio',
    label: 'Background',
    options: [
        { label: 'White', value: 'default' },
        { label: 'Grey', value: 'muted' },
        { label: 'Black', value: 'ink' },
    ],
};

const image = (label: string): CustomField<SiteImage | null> => ({
    type: 'custom',
    label,
    render: ({ value, onChange, readOnly }) => <ImageField value={value ?? null} onChange={onChange} readOnly={readOnly} />,
});

/** Photos shown as the website's slider, each with an optional tag such as "During" or "After". */
const slides = (label: string): Field<{ image: SiteImage | null; label: string }[]> => ({
    type: 'array',
    label,
    max: 12,
    arrayFields: { image: image('Photo'), label: text('Tag on the photo (optional)', 'e.g. During, After') },
    defaultItemProps: { image: null, label: '' },
    getItemSummary: (item, i) => item.label || item.image?.alt || `Photo ${(i ?? 0) + 1}`,
});

/** The widgets a Section's columns accept; same list as SitePageBlocks::WIDGETS. */
const WIDGETS = ['Heading', 'Text', 'Image', 'Button', 'List', 'IconBox', 'Figure', 'Quote', 'Video', 'Spacer', 'Divider'];

const column = { type: 'slot' as const, allow: WIDGETS };

const alignField: Field<'left' | 'center' | 'right'> = {
    type: 'radio',
    label: 'Alignment',
    options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
    ],
};

const colorField: Field<'auto' | 'accent' | 'muted'> = {
    type: 'radio',
    label: 'Colour',
    options: [
        { label: 'Normal', value: 'auto' },
        { label: 'Gold', value: 'accent' },
        { label: 'Soft', value: 'muted' },
    ],
};

/**
 * A widget knows whether it sits in a column or straight on the page, so on the page it can take
 * the page's side margins. `loose` is not saved: the server keeps known fields only.
 */
const widget = {
    resolveData: <D extends { props: object }>(data: D, { parent }: { parent: unknown }) => ({ ...data, props: { ...data.props, loose: !parent } }),
};

/** Shown under fields where the website's catalogue figures are most useful. */
const TOKEN_HELP = `Figures that update themselves: ${Object.keys(TOKENS)
    .map((t) => `{${t}}`)
    .join(' ')}`;

const header = {
    eyebrow: text('Small heading', 'e.g. Why Choose EIFS?'),
    title: text('Heading'),
};

export const sitePageConfig: Config<Blocks, SitePageRootProps> = {
    categories: {
        layout: { title: 'Layout', components: ['Section'] },
        widgets: {
            title: 'Widgets (drag into a section)',
            components: ['Heading', 'Text', 'Image', 'Button', 'List', 'IconBox', 'Figure', 'Quote', 'Video', 'Spacer', 'Divider'],
        },
        top: { title: 'Ready-made: page top', components: ['PhotoHero', 'Hero'] },
        content: {
            title: 'Ready-made: content',
            components: ['TextSection', 'SplitText', 'ImageText', 'CardGrid', 'Features', 'Checklist', 'Comparison', 'Process'],
        },
        work: { title: 'Ready-made: work and media', components: ['Projects', 'Gallery', 'PhotoCards', 'Testimonials'] },
        closing: { title: 'Ready-made: closing', components: ['Faq', 'CallToAction'] },
    },
    root: {
        fields: {
            title: text('Page title (shown in the page list)'),
            seoTitle: text('Search title (about 60 characters show in Google)', 'Blank uses the page title'),
            seoDescription: textarea('Search description (about 160 characters show in Google)'),
        },
        defaultProps: { title: '', seoTitle: '', seoDescription: '' },
        render: ({ children }) => <div className="font-site-sans bg-site-background text-site-foreground min-h-screen antialiased">{children}</div>,
    },
    components: {
        Section: {
            label: 'Section with columns',
            fields: {
                layout: {
                    type: 'select',
                    label: 'Columns',
                    options: [
                        { label: 'One column', value: '1' },
                        { label: 'Two equal columns', value: '1-1' },
                        { label: 'Narrow left, wide right (1/3 + 2/3)', value: '1-2' },
                        { label: 'Wide left, narrow right (2/3 + 1/3)', value: '2-1' },
                        { label: 'Three columns', value: '1-1-1' },
                        { label: 'Four columns', value: '1-1-1-1' },
                    ],
                },
                tone,
                backgroundImage: image('Background photo (optional, makes text light)'),
                overlay: {
                    type: 'radio',
                    label: 'Darken the photo',
                    options: [
                        { label: 'Some', value: 'dark' },
                        { label: 'More', value: 'darker' },
                        { label: 'None', value: 'none' },
                    ],
                },
                padding: {
                    type: 'radio',
                    label: 'Space above and below',
                    options: [
                        { label: 'Small', value: 'small' },
                        { label: 'Normal', value: 'normal' },
                        { label: 'Large', value: 'large' },
                        { label: 'None', value: 'none' },
                    ],
                },
                width: {
                    type: 'radio',
                    label: 'Width',
                    options: [
                        { label: 'Narrow', value: 'narrow' },
                        { label: 'Normal', value: 'normal' },
                        { label: 'Full width', value: 'full' },
                    ],
                },
                gap: {
                    type: 'radio',
                    label: 'Space between columns',
                    options: [
                        { label: 'Small', value: 'small' },
                        { label: 'Normal', value: 'normal' },
                        { label: 'Large', value: 'large' },
                    ],
                },
                verticalAlign: {
                    type: 'radio',
                    label: 'Line columns up at the',
                    options: [
                        { label: 'Top', value: 'top' },
                        { label: 'Middle', value: 'center' },
                        { label: 'Bottom', value: 'bottom' },
                    ],
                },
                anchor: text('Section name for links (optional)', 'e.g. pricing, then link to #pricing'),
                col1: column,
                col2: column,
                col3: column,
                col4: column,
            },
            defaultProps: {
                tone: 'default',
                backgroundImage: null,
                overlay: 'dark',
                padding: 'normal',
                width: 'normal',
                layout: '1-1',
                gap: 'normal',
                verticalAlign: 'top',
                anchor: '',
                col1: [],
                col2: [],
                col3: [],
                col4: [],
            },
            render: (props) => <SectionBlock {...props} />,
        },
        Heading: {
            ...widget,
            label: 'Heading',
            fields: {
                text: text('Text'),
                style: {
                    type: 'select',
                    label: 'Style',
                    options: [
                        { label: 'Section heading', value: 'title' },
                        { label: 'Very large (page top)', value: 'display' },
                        { label: 'Small heading', value: 'subtitle' },
                        { label: 'Small gold label', value: 'eyebrow' },
                    ],
                },
                level: {
                    type: 'select',
                    label: 'For search engines',
                    options: [
                        { label: 'Main page heading (H1, once per page)', value: 'h1' },
                        { label: 'Section heading (H2)', value: 'h2' },
                        { label: 'Sub-heading (H3)', value: 'h3' },
                        { label: 'Minor heading (H4)', value: 'h4' },
                        { label: 'Not a heading', value: 'p' },
                    ],
                },
                align: alignField,
                color: colorField,
            },
            defaultProps: { text: 'A short heading', style: 'title', level: 'h2', align: 'left', color: 'auto' },
            render: (props) => <HeadingWidget {...previewTokens(props)} />,
        },
        Text: {
            ...widget,
            label: 'Text',
            fields: {
                text: textarea('Text: **bold**, [link text](/page), "- " for a list, a blank line for a new paragraph'),
                size: {
                    type: 'radio',
                    label: 'Size',
                    options: [
                        { label: 'Small', value: 'small' },
                        { label: 'Normal', value: 'normal' },
                        { label: 'Large', value: 'large' },
                    ],
                },
                align: alignField,
                color: colorField,
            },
            defaultProps: { text: 'A paragraph of text.', size: 'normal', align: 'left', color: 'auto' },
            render: (props) => <TextWidget {...previewTokens(props)} />,
        },
        Image: {
            ...widget,
            label: 'Image',
            fields: {
                image: image('Photo'),
                shape: {
                    type: 'select',
                    label: 'Shape',
                    options: [
                        { label: 'Standard (4:3)', value: '4/3' },
                        { label: 'Wide (3:2)', value: '3/2' },
                        { label: 'Square', value: '1/1' },
                        { label: 'Tall (3:4)', value: '3/4' },
                        { label: 'Video shape (16:9)', value: '16/9' },
                        { label: 'Banner (21:9)', value: '21/9' },
                        { label: 'As uploaded', value: 'original' },
                    ],
                },
                caption: text('Caption (optional)'),
                href: link('Link when clicked (optional)'),
            },
            defaultProps: { image: null, shape: '4/3', caption: '', href: '' },
            render: (props) => <ImageWidget {...previewTokens(props)} />,
        },
        Button: {
            ...widget,
            label: 'Button',
            fields: {
                label: text('Text'),
                href: link('Link'),
                style: {
                    type: 'radio',
                    label: 'Style',
                    options: [
                        { label: 'Gold button', value: 'primary' },
                        { label: 'Outlined', value: 'outline' },
                        { label: 'Text with arrow', value: 'arrow' },
                    ],
                },
                align: alignField,
            },
            defaultProps: { label: 'Contact Us', href: '/start-your-build?type=contact', style: 'primary', align: 'left' },
            render: (props) => <ButtonWidget {...previewTokens(props)} />,
        },
        List: {
            ...widget,
            label: 'List',
            fields: {
                items: textarea('Items (one per line)'),
                style: {
                    type: 'radio',
                    label: 'Style',
                    options: [
                        { label: 'Check marks', value: 'checks' },
                        { label: 'Large with lines', value: 'lines' },
                        { label: 'Bullets', value: 'bullets' },
                        { label: 'Numbers', value: 'numbers' },
                    ],
                },
                color: colorField,
            },
            defaultProps: { items: 'First item\nSecond item\nThird item', style: 'checks', color: 'auto' },
            render: (props) => <ListWidget {...previewTokens(props)} />,
        },
        IconBox: {
            ...widget,
            label: 'Icon box',
            fields: {
                icon: {
                    type: 'select',
                    label: 'Icon',
                    options: [
                        { label: 'Check mark', value: 'check' },
                        { label: 'House', value: 'home' },
                        { label: 'Insulation', value: 'insulation' },
                        { label: 'Roof', value: 'roof' },
                        { label: 'Heat (flame)', value: 'heat' },
                        { label: 'Cooling (snowflake)', value: 'cool' },
                        { label: 'Countertop', value: 'counter' },
                    ],
                },
                title: text('Title'),
                text: textarea('Text'),
                layout: {
                    type: 'radio',
                    label: 'Icon position',
                    options: [
                        { label: 'Beside', value: 'side' },
                        { label: 'Above', value: 'top' },
                    ],
                },
            },
            defaultProps: { icon: 'check', title: 'A feature', text: 'A sentence about it.', layout: 'side' },
            render: (props) => <IconBoxWidget {...previewTokens(props)} />,
        },
        Figure: {
            ...widget,
            label: 'Figure',
            fields: {
                value: text(`Figure. ${TOKEN_HELP}`, 'e.g. 37.9 or {lotsLeft}'),
                unit: text('Unit (optional)', 'e.g. acres'),
                label: text('Label'),
                align: alignField,
            },
            defaultProps: { value: '15', unit: '', label: 'Home models', align: 'left' },
            render: (props) => <FigureWidget {...previewTokens(props)} />,
        },
        Quote: {
            ...widget,
            label: 'Quote',
            fields: { quote: textarea('Quote'), name: text('Name'), source: text('Source (optional)', 'e.g. Google Review') },
            defaultProps: { quote: 'What the customer said.', name: 'Customer name', source: '' },
            render: (props) => <QuoteWidget {...previewTokens(props)} />,
        },
        Video: {
            ...widget,
            label: 'Video',
            fields: {
                url: text('YouTube or Vimeo address', 'https://www.youtube.com/watch?v=…'),
                title: text('What the video shows (for screen readers)'),
            },
            defaultProps: { url: '', title: '' },
            render: (props) => <VideoWidget {...previewTokens(props)} />,
        },
        Spacer: {
            ...widget,
            label: 'Spacer',
            fields: {
                size: {
                    type: 'radio',
                    label: 'Height',
                    options: [
                        { label: 'Small', value: 'small' },
                        { label: 'Medium', value: 'medium' },
                        { label: 'Large', value: 'large' },
                        { label: 'Extra large', value: 'xlarge' },
                    ],
                },
            },
            defaultProps: { size: 'medium' },
            render: (props) => <SpacerWidget {...props} />,
        },
        Divider: {
            ...widget,
            label: 'Divider line',
            fields: {
                spacing: {
                    type: 'radio',
                    label: 'Space around it',
                    options: [
                        { label: 'Small', value: 'small' },
                        { label: 'Medium', value: 'medium' },
                        { label: 'Large', value: 'large' },
                    ],
                },
            },
            defaultProps: { spacing: 'medium' },
            render: (props) => <DividerWidget {...props} />,
        },
        PhotoHero: {
            label: 'Hero over a full photo',
            fields: {
                ...header,
                subtitle: text('Line under the heading'),
                subtitleAccent: text('Highlighted end of that line (optional)', 'e.g. Buffalo, Wyoming'),
                tagline: text('Short italic line (optional)'),
                intro: textarea('Intro'),
                primaryLabel: text('Button text'),
                primaryHref: link('Button link (#section-name scrolls down the page)'),
                secondaryLabel: text('Second link text'),
                secondaryHref: link('Second link'),
                image: image('Background photo'),
                stats: {
                    type: 'array',
                    label: `Figures in boxes. ${TOKEN_HELP}`,
                    max: 6,
                    arrayFields: { label: text('Label', 'e.g. Starting At'), value: text('Figure', 'e.g. {startingPrice}') },
                    defaultItemProps: { label: 'Label', value: 'Figure' },
                    getItemSummary: (item) => item.label || 'Figure',
                },
            },
            defaultProps: {
                eyebrow: 'Introducing',
                title: 'A clear promise',
                subtitle: '',
                subtitleAccent: '',
                tagline: '',
                intro: 'One or two sentences about what visitors will find here.',
                primaryLabel: 'Learn More',
                primaryHref: '/start-your-build?type=contact',
                secondaryLabel: '',
                secondaryHref: '',
                image: null,
                stats: [],
            },
            render: (props) => <PhotoHeroBlock {...previewTokens(props)} />,
        },
        ImageText: {
            label: 'Photo beside text',
            fields: {
                tone,
                imageSide: {
                    type: 'radio',
                    label: 'Photo side',
                    options: [
                        { label: 'Left', value: 'left' },
                        { label: 'Right', value: 'right' },
                    ],
                },
                imageShape: {
                    type: 'radio',
                    label: 'Photo shape',
                    options: [
                        { label: 'Wide (3:2)', value: '3/2' },
                        { label: 'Standard (4:3)', value: '4/3' },
                    ],
                },
                image: image('Photo'),
                ...header,
                highlight: text(`Large line (optional). ${TOKEN_HELP}`),
                detail: text('Small line under it (optional)'),
                description: textarea('Text'),
                factsTitle: text('Heading above the figures (optional)', 'e.g. Approximate Drive Times'),
                facts: {
                    type: 'array',
                    label: 'Figures (optional)',
                    max: 8,
                    arrayFields: { value: text('Figure', 'e.g. 5'), unit: text('Unit', 'e.g. min'), label: text('Label', 'e.g. Downtown') },
                    defaultItemProps: { value: '', unit: '', label: '' },
                    getItemSummary: (item) => [item.value, item.unit, item.label].filter(Boolean).join(' ') || 'Figure',
                },
                linkLabel: text('Link text (optional)'),
                linkHref: link('Link'),
                captionLabel: text('Under the photo: small label (optional)', 'e.g. Our Office'),
                captionText: text('Under the photo: text'),
                captionLinkLabel: text('Under the photo: link text'),
                captionLinkHref: link('Under the photo: link'),
                anchor: text('Section name for links (optional)', 'e.g. home-models, then link to #home-models'),
            },
            defaultProps: {
                tone: 'default',
                anchor: '',
                imageSide: 'left',
                imageShape: '3/2',
                image: null,
                eyebrow: 'Section',
                title: 'A short heading',
                highlight: '',
                detail: '',
                description: 'A paragraph of supporting text.',
                factsTitle: '',
                facts: [],
                linkLabel: '',
                linkHref: '',
                captionLabel: '',
                captionText: '',
                captionLinkLabel: '',
                captionLinkHref: '',
            },
            render: (props) => <ImageTextBlock {...previewTokens(props)} />,
        },
        Features: {
            label: 'Features with icons',
            fields: {
                tone,
                ...header,
                description: textarea('Text under the heading (optional)'),
                items: {
                    type: 'array',
                    label: 'Features',
                    max: 12,
                    arrayFields: {
                        icon: {
                            type: 'select',
                            label: 'Icon',
                            options: [
                                { label: 'House', value: 'home' },
                                { label: 'Insulation', value: 'insulation' },
                                { label: 'Roof', value: 'roof' },
                                { label: 'Heat (flame)', value: 'heat' },
                                { label: 'Cooling (snowflake)', value: 'cool' },
                                { label: 'Countertop', value: 'counter' },
                                { label: 'Check mark', value: 'check' },
                            ],
                        },
                        title: text('Title'),
                        body: textarea('Text'),
                    },
                    defaultItemProps: { icon: 'check', title: 'Feature', body: 'A sentence about it.' },
                    getItemSummary: (item) => item.title || 'Feature',
                },
            },
            defaultProps: {
                tone: 'default',
                eyebrow: 'Included',
                title: 'Built in from the start.',
                description: '',
                items: [{ icon: 'check', title: 'Feature', body: 'A sentence about it.' }],
            },
            render: (props) => <FeaturesBlock {...previewTokens(props)} />,
        },
        PhotoCards: {
            label: 'Photo cards',
            fields: {
                tone,
                ...header,
                description: textarea('Text under the heading (optional)'),
                cards: {
                    type: 'array',
                    label: 'Cards',
                    max: 12,
                    arrayFields: {
                        image: image('Photo'),
                        badge: text('Small label', 'e.g. Exterior'),
                        title: text('Title'),
                        href: link('Link'),
                    },
                    defaultItemProps: { image: null, badge: '', title: 'Project name', href: '/gallery' },
                    getItemSummary: (item) => item.title || 'Card',
                },
                linkLabel: text('Link text under the cards (optional)'),
                linkHref: link('Link'),
            },
            defaultProps: {
                tone: 'muted',
                eyebrow: 'Our Work',
                title: 'See what we have built.',
                description: '',
                cards: [],
                linkLabel: '',
                linkHref: '',
            },
            render: (props) => <PhotoCardsBlock {...previewTokens(props)} />,
        },
        Testimonials: {
            label: 'Customer reviews',
            fields: {
                tone,
                ...header,
                items: {
                    type: 'array',
                    label: 'Reviews',
                    max: 9,
                    arrayFields: {
                        quote: textarea('Review'),
                        name: text('Name'),
                        source: text('Source', 'e.g. Google Review'),
                        href: link('Link to the review (optional)'),
                    },
                    defaultItemProps: { quote: 'What the customer said.', name: 'Customer name', source: 'Google Review', href: '' },
                    getItemSummary: (item) => item.name || 'Review',
                },
            },
            defaultProps: {
                tone: 'ink',
                eyebrow: 'What Our Customers Say',
                title: '',
                items: [{ quote: 'What the customer said.', name: 'Customer name', source: 'Google Review', href: '' }],
            },
            render: (props) => <TestimonialsBlock {...previewTokens(props)} />,
        },
        Hero: {
            label: 'Hero',
            fields: {
                ...header,
                intro: textarea('Intro'),
                primaryLabel: text('Button text'),
                primaryHref: link('Button link'),
                secondaryLabel: text('Second link text'),
                secondaryHref: link('Second link'),
                image: image('Image'),
            },
            defaultProps: {
                eyebrow: 'Service name',
                title: 'A clear promise in a few words',
                intro: 'One or two sentences about what this page offers and who it is for.',
                primaryLabel: 'Contact Us',
                primaryHref: '/start-your-build?type=contact',
                secondaryLabel: 'Start Your Project',
                secondaryHref: '/start-your-build',
                image: null,
            },
            render: (props) => <HeroBlock {...previewTokens(props)} />,
        },
        TextSection: {
            label: 'Heading and text',
            fields: { tone, ...header, description: textarea('Text') },
            defaultProps: { tone: 'default', eyebrow: 'Section', title: 'A short heading', description: 'A paragraph of supporting text.' },
            render: (props) => <TextSectionBlock {...previewTokens(props)} />,
        },
        SplitText: {
            label: 'Heading beside paragraphs',
            fields: {
                tone,
                ...header,
                description: textarea('Text under the heading'),
                body: textarea('Paragraphs (leave a blank line between them)'),
            },
            defaultProps: {
                tone: 'default',
                eyebrow: 'Section',
                title: 'A short heading',
                description: '',
                body: 'First paragraph.\n\nSecond paragraph.',
            },
            render: (props) => <SplitTextBlock {...previewTokens(props)} />,
        },
        CardGrid: {
            label: 'Cards',
            fields: {
                tone,
                ...header,
                description: textarea('Text under the heading'),
                columns: {
                    type: 'radio',
                    label: 'Cards per row',
                    options: [
                        { label: '2', value: '2' },
                        { label: '3', value: '3' },
                        { label: '4', value: '4' },
                    ],
                },
                cards: {
                    type: 'array',
                    label: 'Cards',
                    max: 24,
                    arrayFields: {
                        title: text('Title'),
                        description: textarea(`Text. ${TOKEN_HELP}`),
                        linkLabel: text('Link text (optional)'),
                        href: link('Link (makes the whole card clickable)'),
                    },
                    defaultItemProps: { title: 'Card title', description: 'A sentence about this point.', linkLabel: '', href: '' },
                    getItemSummary: (item) => item.title || 'Card',
                },
                images: slides('Photos under the cards (optional)'),
                linkLabel: text('Link text (optional)'),
                linkHref: link('Link'),
            },
            defaultProps: {
                tone: 'muted',
                eyebrow: 'Section',
                title: 'A short heading',
                description: '',
                columns: '3',
                cards: [
                    { title: 'First point', description: 'A sentence about it.', linkLabel: '', href: '' },
                    { title: 'Second point', description: 'A sentence about it.', linkLabel: '', href: '' },
                    { title: 'Third point', description: 'A sentence about it.', linkLabel: '', href: '' },
                ],
                images: [],
                linkLabel: '',
                linkHref: '',
            },
            render: (props) => <CardGridBlock {...previewTokens(props)} />,
        },
        Checklist: {
            label: 'Heading beside a checklist',
            fields: {
                tone,
                ...header,
                description: textarea('Text under the heading'),
                listTitle: text('List heading (optional)'),
                listStyle: {
                    type: 'radio',
                    label: 'List style',
                    options: [
                        { label: 'Large, with lines', value: 'lines' },
                        { label: 'Compact', value: 'compact' },
                        { label: 'Boxes, two per row', value: 'tiles' },
                    ],
                },
                items: textarea('Checklist (one item per line)'),
                note: textarea('Note under the list (optional)'),
                linkLabel: text('Link text (optional)'),
                linkHref: link('Link'),
            },
            defaultProps: {
                tone: 'default',
                eyebrow: 'Section',
                title: 'A short heading',
                description: '',
                listTitle: '',
                listStyle: 'lines',
                items: 'First item\nSecond item\nThird item',
                note: '',
                linkLabel: '',
                linkHref: '',
            },
            render: (props) => <ChecklistBlock {...previewTokens(props)} />,
        },
        Comparison: {
            label: 'Side-by-side comparison',
            fields: {
                tone,
                ...header,
                leftTitle: text('Left column heading'),
                leftItems: textarea('Left column (one item per line)'),
                leftStyle: {
                    type: 'radio',
                    label: 'Left column style',
                    options: [
                        { label: 'Greyed, with bullets', value: 'muted' },
                        { label: 'Normal, with ticks', value: 'checks' },
                    ],
                },
                rightTitle: text('Right column heading (black)'),
                rightItems: textarea('Right column (one item per line)'),
                note: textarea('Note under the columns (optional)'),
            },
            defaultProps: {
                tone: 'muted',
                eyebrow: 'Compare',
                title: 'How the approaches compare.',
                leftTitle: 'The usual way',
                leftItems: 'First point\nSecond point',
                leftStyle: 'muted',
                rightTitle: 'Our way',
                rightItems: 'First point\nSecond point',
                note: '',
            },
            render: (props) => <ComparisonBlock {...previewTokens(props)} />,
        },
        Process: {
            label: 'Process steps',
            fields: {
                tone,
                ...header,
                steps: {
                    type: 'array',
                    label: 'Steps (numbered in order)',
                    max: 12,
                    arrayFields: { title: text('Step name'), description: textarea('What happens') },
                    defaultItemProps: { title: 'Step', description: 'What happens in this step.' },
                    getItemSummary: (item, i) => `${(i ?? 0) + 1}. ${item.title || 'Step'}`,
                },
            },
            defaultProps: {
                tone: 'default',
                eyebrow: 'Our Process',
                title: 'How it works',
                steps: [
                    { title: 'Plan', description: 'What happens first.' },
                    { title: 'Build', description: 'What happens next.' },
                    { title: 'Finish', description: 'How it wraps up.' },
                ],
            },
            render: (props) => <ProcessBlock {...previewTokens(props)} />,
        },
        Projects: {
            label: 'Project write-ups',
            fields: {
                tone,
                ...header,
                layout: {
                    type: 'radio',
                    label: 'Layout',
                    options: [
                        { label: 'Several projects, photos under each', value: 'list' },
                        { label: 'One featured project, photos first', value: 'feature' },
                    ],
                },
                upgradesLabel: text('Label above the upgrades', 'Key Upgrades'),
                resultLabel: text('Label above the result', 'The Result'),
                projects: {
                    type: 'array',
                    label: 'Projects',
                    max: 12,
                    arrayFields: {
                        title: text('Project name'),
                        description: textarea('Description'),
                        upgrades: textarea('Key upgrades (one per line)'),
                        result: textarea('The result'),
                        images: slides('Photos'),
                    },
                    defaultItemProps: { title: 'Project name', description: '', upgrades: '', result: '', images: [] },
                    getItemSummary: (item) => item.title || 'Project',
                },
                linkLabel: text('Link text (optional)'),
                linkHref: link('Link'),
            },
            defaultProps: {
                tone: 'muted',
                eyebrow: 'Recent Projects',
                title: 'Recent work',
                layout: 'list',
                upgradesLabel: 'Key Upgrades',
                resultLabel: 'The Result',
                projects: [
                    {
                        title: 'Project name',
                        description: 'What the project was.',
                        upgrades: 'First upgrade\nSecond upgrade',
                        result: 'How it turned out.',
                        images: [],
                    },
                ],
                linkLabel: 'View More Projects',
                linkHref: '/projects',
            },
            render: (props) => <ProjectsBlock {...previewTokens(props)} />,
        },
        Gallery: {
            label: 'Image gallery',
            fields: {
                tone,
                ...header,
                description: textarea('Text under the heading'),
                images: {
                    type: 'array',
                    label: 'Images',
                    max: 24,
                    arrayFields: { image: image('Image') },
                    defaultItemProps: { image: null },
                    getItemSummary: (item, i) => item.image?.alt || `Image ${(i ?? 0) + 1}`,
                },
                linkLabel: text('Link text (optional)'),
                linkHref: link('Link'),
            },
            defaultProps: {
                tone: 'default',
                eyebrow: 'Recent Work',
                title: 'From our recent projects',
                description: '',
                images: [{ image: null }, { image: null }, { image: null }],
                linkLabel: 'View More Projects',
                linkHref: '/projects',
            },
            render: (props) => <GalleryBlock {...previewTokens(props)} />,
        },
        Faq: {
            label: 'Questions and answers',
            fields: {
                tone,
                ...header,
                layout: {
                    type: 'radio',
                    label: 'Layout',
                    options: [
                        { label: 'Heading beside the questions', value: 'side' },
                        { label: 'Heading above the questions', value: 'stacked' },
                        { label: 'Heading above, full width', value: 'wide' },
                    ],
                },
                items: {
                    type: 'array',
                    label: 'Questions',
                    max: 40,
                    arrayFields: {
                        question: text('Question'),
                        answer: textarea(
                            'Answer: **bold**, [link text](/page), lines starting with "- " make a list, a blank line starts a new paragraph',
                        ),
                    },
                    defaultItemProps: { question: 'A common question?', answer: 'A straight answer.' },
                    getItemSummary: (item) => item.question || 'Question',
                },
            },
            defaultProps: {
                tone: 'muted',
                eyebrow: 'Frequently Asked Questions',
                title: 'Answered.',
                layout: 'side',
                items: [{ question: 'A common question?', answer: 'A straight answer.' }],
            },
            render: (props) => <FaqBlock {...previewTokens(props)} />,
        },
        CallToAction: {
            label: 'Call to action',
            fields: {
                eyebrow: text('Small heading (optional)'),
                title: text('Heading'),
                text: textarea('Text'),
                buttonLabel: text('Button text'),
                buttonHref: link('Button link'),
                secondaryLabel: text('Second link text (optional)'),
                secondaryHref: link('Second link'),
                secondaryStyle: {
                    type: 'radio',
                    label: 'Second link looks like',
                    options: [
                        { label: 'Text with an arrow', value: 'link' },
                        { label: 'Outlined button', value: 'button' },
                    ],
                },
                image: image('Wide photo under it (optional)'),
            },
            defaultProps: {
                eyebrow: '',
                title: 'Ready to start?',
                text: 'One sentence that tells visitors what happens when they get in touch.',
                buttonLabel: 'Contact Us',
                buttonHref: '/start-your-build?type=contact',
                secondaryLabel: '',
                secondaryHref: '',
                secondaryStyle: 'link',
                image: null,
            },
            render: (props) => <CallToActionBlock {...previewTokens(props)} />,
        },
    },
};
