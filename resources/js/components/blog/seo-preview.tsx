/** Rough preview of how the post may appear in a Google result. */
export function SeoPreview({ title, description, url }: { title: string; description: string; url: string }) {
    return (
        <div className="bg-background space-y-0.5 rounded-md border p-3" aria-label="Search result preview">
            <p className="text-muted-foreground truncate text-xs">{url}</p>
            <p className="truncate text-base leading-snug text-[#1a0dab] dark:text-[#8ab4f8]">{title || 'Post title'}</p>
            <p className="text-muted-foreground line-clamp-2 text-xs">{description || 'Add an excerpt or a search description.'}</p>
        </div>
    );
}
