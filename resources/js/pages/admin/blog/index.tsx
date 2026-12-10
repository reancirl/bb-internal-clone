import { BlogTabs } from '@/components/blog/blog-tabs';
import { CategoriesDialog } from '@/components/blog/categories-dialog';
import { Pagination } from '@/components/buffalobuilt/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { BLOG_STATUS_LABEL, type BlogCategory, type BlogPostListItem, type BlogPostStatus } from '@/types/blog';
import { type Paginated } from '@/types/directory';
import { Head, Link, router } from '@inertiajs/react';
import { format, parseISO } from 'date-fns';
import { ImageIcon, Newspaper, Plus, Search, Tags } from 'lucide-react';
import { type FormEvent, useState } from 'react';

interface PageProps {
    posts: Paginated<BlogPostListItem>;
    filters: { search: string; status: BlogPostStatus | null; category: number | null; per_page: number };
    categories: BlogCategory[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin Dashboard', href: '/admin/dashboard' },
    { title: 'Blog', href: '/admin/blog' },
];

const ALL = 'all';

const formatDate = (iso: string | null) => (iso ? format(parseISO(iso), 'MMM d, yyyy') : '—');

export default function BlogIndex({ posts, filters, categories }: PageProps) {
    const [search, setSearch] = useState(filters.search);
    const [categoriesOpen, setCategoriesOpen] = useState(false);

    const applyFilters = (next: Partial<PageProps['filters']>) => {
        const params = { ...filters, search, ...next, page: 1 };
        router.get(
            route('admin.blog.posts.index'),
            Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null && value !== '')),
            { preserveState: true, preserveScroll: true, replace: true, only: ['posts', 'filters'] },
        );
    };

    const submitSearch = (e: FormEvent) => {
        e.preventDefault();
        applyFilters({ search });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Blog" />

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-foreground text-2xl font-semibold">Blog</h1>
                        <p className="text-muted-foreground text-sm">Write posts for the website. Published posts appear on the site's blog.</p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" className="gap-2" onClick={() => setCategoriesOpen(true)}>
                            <Tags className="h-4 w-4" />
                            Categories
                        </Button>
                        <Button asChild className="gap-2">
                            <Link href={route('admin.blog.posts.create')}>
                                <Plus className="h-4 w-4" />
                                New post
                            </Link>
                        </Button>
                    </div>
                </div>

                <BlogTabs current="posts" />

                <div className="flex flex-wrap items-center gap-2">
                    <form onSubmit={submitSearch} className="relative w-full sm:w-72">
                        <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search titles and excerpts"
                            className="pl-9"
                            aria-label="Search posts"
                        />
                    </form>
                    <Select
                        value={filters.status ?? ALL}
                        onValueChange={(value) => applyFilters({ status: value === ALL ? null : (value as BlogPostStatus) })}
                    >
                        <SelectTrigger className="w-40" aria-label="Status">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>All statuses</SelectItem>
                            <SelectItem value="draft">Drafts</SelectItem>
                            <SelectItem value="published">Published</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select
                        value={filters.category ? String(filters.category) : ALL}
                        onValueChange={(value) => applyFilters({ category: value === ALL ? null : Number(value) })}
                    >
                        <SelectTrigger className="w-48" aria-label="Category">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>All categories</SelectItem>
                            {categories.map((category) => (
                                <SelectItem key={category.id} value={String(category.id)}>
                                    {category.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[44rem] text-sm">
                            <thead className="bg-muted/50">
                                <tr className="text-muted-foreground text-left text-xs font-semibold tracking-wider uppercase">
                                    <th className="px-6 py-3">Post</th>
                                    <th className="px-6 py-3">Category</th>
                                    <th className="px-6 py-3">Status</th>
                                    <th className="px-6 py-3">Published</th>
                                    <th className="px-6 py-3">Last edited</th>
                                </tr>
                            </thead>
                            <tbody className="divide-border divide-y">
                                {posts.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="text-muted-foreground px-6 py-12 text-center">
                                            <Newspaper className="mx-auto mb-2 h-6 w-6" />
                                            {filters.search || filters.status || filters.category
                                                ? 'No posts match these filters.'
                                                : 'No posts yet. Write the first one.'}
                                        </td>
                                    </tr>
                                ) : (
                                    posts.data.map((post) => (
                                        <tr key={post.id} className="hover:bg-muted/30">
                                            <td className="px-6 py-3">
                                                <Link href={route('admin.blog.posts.edit', post.id)} className="group flex items-center gap-3">
                                                    {post.cover_thumb_url ? (
                                                        <img src={post.cover_thumb_url} alt="" className="h-10 w-14 shrink-0 rounded object-cover" />
                                                    ) : (
                                                        <span className="bg-muted text-muted-foreground flex h-10 w-14 shrink-0 items-center justify-center rounded">
                                                            <ImageIcon className="h-4 w-4" />
                                                        </span>
                                                    )}
                                                    <span className="min-w-0">
                                                        <span className="group-hover:text-primary block truncate font-medium group-hover:underline">
                                                            {post.title}
                                                        </span>
                                                        <span className="text-muted-foreground block truncate text-xs">/blog/{post.slug}</span>
                                                    </span>
                                                </Link>
                                            </td>
                                            <td className="text-muted-foreground px-6 py-3">{post.category ?? '—'}</td>
                                            <td className="px-6 py-3">
                                                <Badge variant={post.status === 'published' ? 'default' : 'secondary'}>
                                                    {BLOG_STATUS_LABEL[post.status]}
                                                </Badge>
                                            </td>
                                            <td className="text-muted-foreground px-6 py-3 tabular-nums">
                                                {post.status === 'published' ? formatDate(post.published_at) : '—'}
                                            </td>
                                            <td className="text-muted-foreground px-6 py-3 tabular-nums">{formatDate(post.updated_at)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Pagination
                    paginator={posts}
                    routeName="admin.blog.posts.index"
                    params={{ search: filters.search || null, status: filters.status, category: filters.category, per_page: filters.per_page }}
                    propKey="posts"
                />
            </div>

            <CategoriesDialog open={categoriesOpen} onOpenChange={setCategoriesOpen} categories={categories} />
        </AppLayout>
    );
}
