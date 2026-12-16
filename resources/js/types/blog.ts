export type BlogPostStatus = 'draft' | 'published';

export const BLOG_STATUS_LABEL: Record<BlogPostStatus, string> = {
    draft: 'Draft',
    published: 'Published',
};

export interface BlogMedia {
    id: number;
    /** Public id used in the image's address; website pages store it (FEAT-014). */
    uuid: string;
    /** Site-relative URL of the full image (what post bodies store). */
    url: string;
    thumb_url: string;
    alt: string | null;
    width: number;
    height: number;
    original_name: string | null;
    size_bytes: number;
    created_at: string | null;
}

export interface BlogCategory {
    id: number;
    name: string;
    slug?: string;
    posts_count?: number;
}

export interface BlogPostListItem {
    id: number;
    title: string;
    slug: string;
    status: BlogPostStatus;
    published_at: string | null;
    updated_at: string | null;
    category: string | null;
    cover_thumb_url: string | null;
}

export interface BlogPost {
    id: number;
    title: string;
    slug: string;
    excerpt: string | null;
    body: string | null;
    cover_media_id: number | null;
    blog_category_id: number | null;
    tags: string[];
    seo_title: string | null;
    seo_description: string | null;
    status: BlogPostStatus;
    published_at: string | null;
    updated_at: string | null;
}

export interface BlogPostWithCover extends BlogPost {
    cover: BlogMedia | null;
    public_url: string;
    /** Addresses the post had while published; each redirects to the current one. */
    old_slugs: string[];
}

export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 160;

/** The server's real upload limits (BlogMediaStorage::limits), shared on pages with an upload button. */
export interface BlogUploadLimits {
    max_file_bytes: number;
    max_total_bytes: number | null;
    max_files: number;
}
