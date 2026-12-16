import type { SiteImage } from '@/types/site-pages';

/** A gallery photo keeps its size for website files; library photos take the library's size. */
export type HomeModelGalleryImage = SiteImage & { width: number | null; height: number | null; caption?: string | null };

export interface HomeModelListItem {
    id: number;
    slug: string;
    name: string;
    collection: string | null;
    sqft: number;
    beds: number | null;
    baths: number | null;
    garage: number | null;
    price_from_cents: number | null;
    image: SiteImage | null;
    hidden: boolean;
    state: 'draft' | 'review' | 'published';
    is_published: boolean;
}

/** The edit form. The price is in dollars here; the server stores cents. */
export type HomeModelFormData = {
    version?: number;
    name: string;
    slug: string;
    collection: string;
    sqft: number | '';
    beds: number | '';
    baths: number | '';
    garage: number | '';
    price_from: number | '';
    description: string;
    features: string[];
    image: SiteImage | null;
    floor_plan: SiteImage | null;
    gallery: HomeModelGalleryImage[];
    built_label: string;
    hidden: boolean;
};

export interface HomeModelRecord
    extends Omit<HomeModelFormData, 'collection' | 'description' | 'built_label' | 'beds' | 'baths' | 'garage' | 'price_from'> {
    id: number;
    collection: string | null;
    description: string | null;
    built_label: string | null;
    beds: number | null;
    baths: number | null;
    garage: number | null;
    price_from: number | null;
    updated_at: string | null;
    version: number;
    state: 'draft' | 'review' | 'published';
    is_published: boolean;
}

export interface CornerstoneLots {
    total: number;
    available: number;
}

/** "The Outlaw" becomes "the-outlaw". */
export const slugify = (name: string) =>
    name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
