import type { Data } from '@puckeditor/core';

/** Draft (never published), Published (live matches the draft), Changed (draft ahead of live). */
export type SitePageStatus = 'draft' | 'published' | 'changed';

export const SITE_PAGE_STATUS_LABEL: Record<SitePageStatus, string> = {
    draft: 'Draft',
    published: 'Published',
    changed: 'Unpublished changes',
};

export interface SitePageListItem {
    id: number;
    path: string;
    kind: 'builder' | 'content';
    title: string;
    status: SitePageStatus;
    published_at: string | null;
    updated_at: string | null;
    updated_by: string | null;
}

export type SiteTone = 'default' | 'muted' | 'ink';

/** An image is a media library item (`media` = its uuid) or a file in the website's /images folder (`src`). */
export type SiteImage = {
    media: string;
    src: string;
    alt: string;
};

export interface SitePageRootProps {
    title: string;
    seoTitle: string;
    seoDescription: string;
}

export type SitePageData = Data<Record<string, Record<string, unknown>>, SitePageRootProps>;

export interface SitePageEditable {
    version: number;
    id: number;
    path: string;
    title: string;
    data: SitePageData;
    status: SitePageStatus;
    published_at: string | null;
    updated_at: string | null;
}

/** Field types of a design-locked content page (FEAT-018); see app/Support/SiteContent.php. */
export type ContentFieldType = 'text' | 'textarea' | 'paragraphs' | 'link' | 'button' | 'image' | 'lines' | 'choice' | 'list' | 'number' | 'toggle';

export interface ContentField {
    key: string;
    label: string;
    type: ContentFieldType;
    help?: string;
    max?: number;
    min?: number;
    integer?: boolean;
    required?: boolean;
    itemMax?: number;
    itemLabel?: string;
    fields?: ContentField[];
    /** The values a choice field allows, with what the editor shows for each. */
    options?: { value: string; label: string }[];
}

export interface ContentSection {
    key: string;
    label: string;
    help?: string;
    fields: ContentField[];
}

export type ContentButton = {
    label: string;
    href: string;
};

export type ContentValue = string | number | boolean | string[] | ContentButton | SiteImage | null | ContentItem[];

export type ContentItem = Record<string, ContentValue>;

export type ContentValues = Record<string, Record<string, ContentValue>>;

export interface ContentPageEditable {
    version: number;
    id: number;
    path: string;
    title: string;
    values: ContentValues;
    status: SitePageStatus;
    published_at: string | null;
    updated_at: string | null;
}
