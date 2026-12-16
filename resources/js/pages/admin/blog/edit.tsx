import { AltTextField } from '@/components/blog/alt-text-field';
import { CharacterCounter, SideCard } from '@/components/blog/editor-parts';
import { MediaPickerDialog } from '@/components/blog/media-picker-dialog';
import { RichTextEditor, type RichTextEditorHandle } from '@/components/blog/rich-text-editor';
import { SeoPreview } from '@/components/blog/seo-preview';
import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import {
    BLOG_STATUS_LABEL,
    type BlogCategory,
    type BlogMedia,
    type BlogPostStatus,
    type BlogPostWithCover,
    SEO_DESCRIPTION_MAX,
    SEO_TITLE_MAX,
} from '@/types/blog';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { format, parseISO } from 'date-fns';
import { AlertTriangle, ExternalLink, Eye, ImageIcon, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';

interface PageProps {
    post: BlogPostWithCover | null;
    categories: BlogCategory[];
    media?: BlogMedia[];
    mediaTotal?: number;
}

type PostForm = {
    title: string;
    slug: string;
    excerpt: string;
    body: string;
    cover_media_id: number | null;
    blog_category_id: number | null;
    tags: string[];
    seo_title: string;
    seo_description: string;
    status: BlogPostStatus;
};

const NO_CATEGORY = 'none';

const slugify = (text: string) =>
    text
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 110);

/** Images in the body HTML whose alt attribute is missing or blank. */
const countImagesWithoutAlt = (html: string) => (html.match(/<img\b[^>]*>/gi) ?? []).filter((img) => !/\balt="[^"]*\S[^"]*"/i.test(img)).length;

const parseTags = (text: string) =>
    Array.from(
        new Set(
            text
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean),
        ),
    );

export default function BlogEdit({ post, categories, media, mediaTotal }: PageProps) {
    const [confirm, confirmDialog] = useConfirm();
    const editor = useRef<RichTextEditorHandle>(null);
    const [pickerFor, setPickerFor] = useState<'cover' | 'body' | null>(null);
    const [cover, setCover] = useState<BlogMedia | null>(post?.cover ?? null);
    const [tagsText, setTagsText] = useState((post?.tags ?? []).join(', '));

    const form = useForm<PostForm>({
        title: post?.title ?? '',
        slug: post?.slug ?? '',
        excerpt: post?.excerpt ?? '',
        body: post?.body ?? '',
        cover_media_id: post?.cover_media_id ?? null,
        blog_category_id: post?.blog_category_id ?? null,
        tags: post?.tags ?? [],
        seo_title: post?.seo_title ?? '',
        seo_description: post?.seo_description ?? '',
        status: post?.status ?? 'draft',
    });
    const { data, setData, errors, processing } = form;
    const isPublished = post?.status === 'published';

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Blog', href: route('admin.blog.posts.index') },
        { title: post ? post.title : 'New post', href: post ? route('admin.blog.posts.edit', post.id) : route('admin.blog.posts.create') },
    ];

    const save = (status: BlogPostStatus) => {
        form.transform((current) => ({ ...current, status }));
        const options = {
            preserveScroll: true,
            // Keep typed content when validation fails; otherwise take the saved post from the server.
            preserveState: 'errors' as const,
        };
        if (post) {
            form.put(route('admin.blog.posts.update', post.id), options);
        } else {
            form.post(route('admin.blog.posts.store'), options);
        }
    };

    const remove = async () => {
        if (!post) return;
        const ok = await confirm({
            title: 'Delete this post?',
            description: isPublished ? 'It will also be removed from the website.' : 'The draft will be deleted.',
            confirmLabel: 'Delete post',
            destructive: true,
        });
        if (ok) router.delete(route('admin.blog.posts.destroy', post.id));
    };

    const chooseImage = (item: BlogMedia) => {
        if (pickerFor === 'cover') {
            setCover(item);
            setData('cover_media_id', item.id);
        } else {
            editor.current?.insertImage(item.url, item.alt);
        }
    };

    const slugPreview = data.slug || slugify(data.title) || 'post-address';
    // Once a post has been public, a new address leaves the old one behind as a redirect (FEAT-015).
    const addressChanging = !!post?.published_at && slugPreview !== post.slug;
    const missingAlt = countImagesWithoutAlt(data.body) + (cover && !cover.alt ? 1 : 0);
    const publicUrl = post?.public_url ? post.public_url.replace(/[^/]+$/, slugPreview) : `/blog/${slugPreview}`;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={post ? `Edit: ${post.title}` : 'New post'} />

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <h1 className="text-foreground text-2xl font-semibold">{post ? 'Edit post' : 'New post'}</h1>
                        <Badge variant={isPublished ? 'default' : 'secondary'}>{BLOG_STATUS_LABEL[post?.status ?? 'draft']}</Badge>
                        {form.isDirty && <span className="text-muted-foreground text-xs">Unsaved changes</span>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {isPublished ? (
                            <>
                                <Button variant="outline" disabled={processing} onClick={() => save('draft')}>
                                    Unpublish
                                </Button>
                                <Button disabled={processing} onClick={() => save('published')}>
                                    Update
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button variant="outline" disabled={processing} onClick={() => save('draft')}>
                                    Save draft
                                </Button>
                                <Button disabled={processing} onClick={() => save('published')}>
                                    Publish
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                {missingAlt > 0 && (
                    <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>
                            {missingAlt === 1 ? '1 image has' : `${missingAlt} images have`} no alt text. Search engines and screen readers use it to
                            understand images. Describe the cover below, and body images in the{' '}
                            <a href={route('admin.blog.media.index')} target="_blank" rel="noreferrer" className="font-medium underline">
                                media library
                            </a>
                            ; saving the post picks it up.
                        </p>
                    </div>
                )}

                <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="post-title" className="sr-only">
                                Title
                            </Label>
                            <Input
                                id="post-title"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="Post title"
                                className="h-12 text-lg font-semibold md:text-xl"
                                aria-invalid={!!errors.title}
                            />
                            <InputError message={errors.title} />
                        </div>

                        <div className="space-y-1.5">
                            <RichTextEditor
                                ref={editor}
                                value={data.body}
                                onChange={(html) => setData('body', html)}
                                onRequestImage={() => setPickerFor('body')}
                                invalid={!!errors.body}
                            />
                            <InputError message={errors.body} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="post-excerpt">Excerpt</Label>
                            <Textarea
                                id="post-excerpt"
                                rows={3}
                                value={data.excerpt}
                                onChange={(e) => setData('excerpt', e.target.value)}
                                placeholder="One or two sentences shown on the blog list and in search results."
                            />
                            <InputError message={errors.excerpt} />
                        </div>
                    </div>

                    <aside className="space-y-4">
                        {post && (
                            <SideCard title="Status">
                                <dl className="text-muted-foreground space-y-1 text-sm">
                                    <div className="flex justify-between gap-2">
                                        <dt>Published</dt>
                                        <dd className="text-foreground">
                                            {post.published_at ? format(parseISO(post.published_at), 'MMM d, yyyy') : 'Not yet'}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt>Last saved</dt>
                                        <dd className="text-foreground">
                                            {post.updated_at ? format(parseISO(post.updated_at), 'MMM d, h:mm a') : '—'}
                                        </dd>
                                    </div>
                                </dl>
                                <div className="flex flex-col gap-2 pt-1">
                                    <Button variant="outline" size="sm" className="gap-2" asChild>
                                        <a href={route('admin.blog.posts.preview', post.id)} target="_blank" rel="noreferrer">
                                            <Eye className="h-4 w-4" /> Preview last saved version
                                        </a>
                                    </Button>
                                    {isPublished && (
                                        <Button variant="ghost" size="sm" className="gap-2" asChild>
                                            <a href={post.public_url} target="_blank" rel="noreferrer">
                                                <ExternalLink className="h-4 w-4" /> View on website
                                            </a>
                                        </Button>
                                    )}
                                    <Button variant="ghost" size="sm" className="text-destructive gap-2" onClick={remove}>
                                        <Trash2 className="h-4 w-4" /> Delete post
                                    </Button>
                                </div>
                            </SideCard>
                        )}

                        <SideCard title="Cover image">
                            {cover ? (
                                <div className="space-y-2">
                                    <img src={cover.thumb_url} alt={cover.alt ?? ''} className="aspect-[16/10] w-full rounded-md object-cover" />
                                    {!cover.alt && (
                                        <div className="space-y-1.5">
                                            <p className="text-xs text-amber-700 dark:text-amber-400">
                                                Describe this image for search engines (alt text).
                                            </p>
                                            <AltTextField key={cover.id} media={cover} onSaved={(alt) => setCover({ ...cover, alt })} />
                                        </div>
                                    )}
                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={() => setPickerFor('cover')}>
                                            Change
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="gap-1"
                                            onClick={() => {
                                                setCover(null);
                                                setData('cover_media_id', null);
                                            }}
                                        >
                                            <X className="h-3.5 w-3.5" /> Remove
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setPickerFor('cover')}
                                    className="text-muted-foreground hover:bg-muted/50 flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed text-sm"
                                >
                                    <ImageIcon className="h-6 w-6" />
                                    Choose a cover image
                                </button>
                            )}
                            <InputError message={errors.cover_media_id} />
                        </SideCard>

                        <SideCard title="Organize">
                            <div className="space-y-1.5">
                                <Label htmlFor="post-category">Category</Label>
                                <Select
                                    value={data.blog_category_id ? String(data.blog_category_id) : NO_CATEGORY}
                                    onValueChange={(value) => setData('blog_category_id', value === NO_CATEGORY ? null : Number(value))}
                                >
                                    <SelectTrigger id="post-category">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={NO_CATEGORY}>No category</SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem key={category.id} value={String(category.id)}>
                                                {category.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {categories.length === 0 && (
                                    <p className="text-muted-foreground text-xs">
                                        Add categories from the{' '}
                                        <Link href={route('admin.blog.posts.index')} className="underline">
                                            blog list
                                        </Link>
                                        .
                                    </p>
                                )}
                                <InputError message={errors.blog_category_id} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="post-tags">Tags</Label>
                                <Input
                                    id="post-tags"
                                    value={tagsText}
                                    onChange={(e) => {
                                        setTagsText(e.target.value);
                                        setData('tags', parseTags(e.target.value));
                                    }}
                                    placeholder="decks, winter, maintenance"
                                />
                                <p className="text-muted-foreground text-xs">Separate with commas. Up to 10.</p>
                                <InputError message={errors.tags ?? Object.entries(errors).find(([key]) => key.startsWith('tags.'))?.[1]} />
                            </div>
                        </SideCard>

                        <SideCard title="Search engines">
                            <div className="space-y-1.5">
                                <Label htmlFor="post-slug">Web address</Label>
                                <Input
                                    id="post-slug"
                                    value={data.slug}
                                    onChange={(e) => setData('slug', e.target.value)}
                                    placeholder={slugify(data.title) || 'made-from-the-title'}
                                />
                                <p className="text-muted-foreground text-xs">Leave empty to use the title.</p>
                                {addressChanging && (
                                    <p className="text-xs text-amber-700 dark:text-amber-400">
                                        The old address /blog/{post?.slug} will redirect to the new one, so existing links keep working.
                                    </p>
                                )}
                                {(post?.old_slugs.length ?? 0) > 0 && (
                                    <p className="text-muted-foreground text-xs break-words">
                                        Also reachable from: {post?.old_slugs.map((slug) => `/blog/${slug}`).join(', ')}
                                    </p>
                                )}
                                <InputError message={errors.slug} />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex justify-between">
                                    <Label htmlFor="post-seo-title">Search title</Label>
                                    <CharacterCounter value={data.seo_title} max={SEO_TITLE_MAX} />
                                </div>
                                <Input
                                    id="post-seo-title"
                                    value={data.seo_title}
                                    maxLength={SEO_TITLE_MAX}
                                    onChange={(e) => setData('seo_title', e.target.value)}
                                    placeholder={data.title || 'Defaults to the post title'}
                                />
                                <InputError message={errors.seo_title} />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex justify-between">
                                    <Label htmlFor="post-seo-description">Search description</Label>
                                    <CharacterCounter value={data.seo_description} max={SEO_DESCRIPTION_MAX} />
                                </div>
                                <Textarea
                                    id="post-seo-description"
                                    rows={3}
                                    value={data.seo_description}
                                    maxLength={SEO_DESCRIPTION_MAX}
                                    onChange={(e) => setData('seo_description', e.target.value)}
                                    placeholder="Defaults to the excerpt"
                                />
                                <InputError message={errors.seo_description} />
                            </div>
                            <SeoPreview title={data.seo_title || data.title} description={data.seo_description || data.excerpt} url={publicUrl} />
                        </SideCard>
                    </aside>
                </div>
            </div>

            <MediaPickerDialog
                open={pickerFor !== null}
                onOpenChange={(open) => !open && setPickerFor(null)}
                media={media}
                total={mediaTotal}
                onSelect={chooseImage}
                title={pickerFor === 'cover' ? 'Choose a cover image' : 'Insert an image'}
            />
            {confirmDialog}
        </AppLayout>
    );
}
