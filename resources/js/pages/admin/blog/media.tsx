import { BlogTabs } from '@/components/blog/blog-tabs';
import { MediaCard } from '@/components/blog/media-card';
import { MediaUploadButton } from '@/components/blog/media-upload-button';
import { PageLink } from '@/components/blog/page-link';
import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type BlogMedia } from '@/types/blog';
import { type Paginated } from '@/types/directory';
import { Head, router } from '@inertiajs/react';
import { ImageIcon } from 'lucide-react';

interface PageProps {
    media: Paginated<BlogMedia> & { prev_page_url: string | null; next_page_url: string | null };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Blog', href: '/admin/blog' },
    { title: 'Media library', href: '/admin/blog/media' },
];

export default function BlogMediaLibrary({ media }: PageProps) {
    const [confirm, confirmDialog] = useConfirm();

    const remove = async (item: BlogMedia) => {
        const ok = await confirm({
            title: 'Delete this image?',
            description: 'Images used in a post cannot be deleted until they are removed from it.',
            confirmLabel: 'Delete',
            destructive: true,
        });
        if (ok) router.delete(route('admin.blog.media.destroy', item.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Media library" />

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-foreground text-2xl font-semibold">Blog</h1>
                        <p className="text-muted-foreground text-sm">
                            Images for posts. Large photos are resized on upload; add alt text so everyone can follow the post.
                        </p>
                    </div>
                    <MediaUploadButton />
                </div>

                <BlogTabs current="media" />

                {media.data.length === 0 ? (
                    <div className="text-muted-foreground flex flex-col items-center justify-center gap-2 py-16 text-sm">
                        <ImageIcon className="h-8 w-8" />
                        No images yet. Upload photos of your work to use in posts.
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                        {media.data.map((item) => (
                            <MediaCard key={item.id} media={item} onDelete={remove} />
                        ))}
                    </div>
                )}

                {media.last_page > 1 && (
                    <div className="flex items-center justify-end gap-3 text-sm">
                        <span className="text-muted-foreground tabular-nums">
                            {media.from}–{media.to} of {media.total}
                        </span>
                        <PageLink href={media.prev_page_url} label="Previous" icon="prev" />
                        <PageLink href={media.next_page_url} label="Next" icon="next" />
                    </div>
                )}
            </div>
            {confirmDialog}
        </AppLayout>
    );
}
