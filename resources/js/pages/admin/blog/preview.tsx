import { Button } from '@/components/ui/button';
import { BLOG_STATUS_LABEL, type BlogPost } from '@/types/blog';
import { Head, Link } from '@inertiajs/react';
import { format, parseISO } from 'date-fns';
import { ArrowLeft } from 'lucide-react';

interface PageProps {
    post: BlogPost & { category: string | null; cover: { url: string; alt: string | null } | null };
}

/**
 * The last saved version of a post, laid out as an article. The website applies its own design;
 * this checks the words, headings, and images. The body was sanitized on save.
 */
export default function BlogPreview({ post }: PageProps) {
    return (
        <div className="bg-background min-h-screen">
            <Head title={`Preview: ${post.title}`} />

            <div className="bg-muted/60 sticky top-0 z-10 border-b backdrop-blur">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2 text-sm">
                    <span className="text-muted-foreground">Preview · {BLOG_STATUS_LABEL[post.status]} · last saved version</span>
                    <Button variant="outline" size="sm" className="gap-1.5" asChild>
                        <Link href={route('admin.blog.posts.edit', post.id)}>
                            <ArrowLeft className="h-4 w-4" /> Back to editor
                        </Link>
                    </Button>
                </div>
            </div>

            <article className="mx-auto max-w-3xl px-4 py-10">
                <header className="mb-8 space-y-3">
                    <p className="text-muted-foreground text-sm">
                        {[post.category, post.published_at ? format(parseISO(post.published_at), 'MMMM d, yyyy') : 'Not published yet']
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                    <h1 className="text-foreground text-3xl font-bold tracking-tight md:text-4xl">{post.title}</h1>
                    {post.excerpt && <p className="text-muted-foreground text-lg">{post.excerpt}</p>}
                </header>

                {post.cover && <img src={post.cover.url} alt={post.cover.alt ?? ''} className="mb-8 w-full rounded-lg object-cover" />}

                {post.body ? (
                    <div className="blog-prose" dangerouslySetInnerHTML={{ __html: post.body }} />
                ) : (
                    <p className="text-muted-foreground italic">This post has no content yet.</p>
                )}

                {post.tags.length > 0 && <p className="text-muted-foreground mt-10 border-t pt-4 text-sm">Tags: {post.tags.join(', ')}</p>}
            </article>
        </div>
    );
}
