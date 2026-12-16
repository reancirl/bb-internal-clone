<?php

namespace App\Support;

use App\Models\BlogMedia;
use App\Models\BlogPost;

/**
 * The public shape of a blog post, shared by the JSON feed and the RSS feed. Only published
 * fields go out: no author account, no internal ids beyond the post id.
 */
class BlogFeed
{
    /**
     * @return array<string, mixed>
     */
    public static function post(BlogPost $post, bool $withBody = false): array
    {
        $data = [
            'id' => $post->id,
            'slug' => $post->slug,
            'title' => $post->title,
            'excerpt' => $post->excerpt,
            'url' => self::postUrl($post),
            'published_at' => $post->published_at?->toIso8601String(),
            'updated_at' => $post->updated_at?->toIso8601String(),
            'category' => $post->category
                ? ['name' => $post->category->name, 'slug' => $post->category->slug]
                : null,
            'tags' => $post->tags ?? [],
            'cover' => $post->cover ? self::image($post->cover) : null,
            'seo' => [
                'title' => $post->seo_title ?: $post->title,
                'description' => $post->seo_description ?: $post->excerpt,
            ],
        ];

        if ($withBody) {
            $data['body_html'] = self::absoluteBody($post->body);
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    public static function image(BlogMedia $media): array
    {
        return [
            'url' => $media->url(),
            'thumb_url' => $media->url('thumb'),
            // Smaller WebP versions of the same images (FEAT-017); null for an image not converted yet.
            'webp_url' => $media->hasWebp() ? $media->url('webp') : null,
            'webp_thumb_url' => $media->hasWebp() ? $media->url('thumb-webp') : null,
            'alt' => $media->alt,
            'width' => $media->width,
            'height' => $media->height,
        ];
    }

    /**
     * The post's address on the public website, or on this app when no site URL is set.
     */
    public static function postUrl(BlogPost $post): string
    {
        return self::siteUrl().'/blog/'.$post->slug;
    }

    public static function siteUrl(): string
    {
        return rtrim((string) (config('services.static_site.url') ?: config('app.url')), '/');
    }

    /**
     * Bodies store media library images as site-relative URLs; the website needs absolute ones.
     * Images still without alt text get the library's, in case it was added after the post was saved.
     */
    public static function absoluteBody(?string $html): ?string
    {
        if ($html === null) {
            return null;
        }

        $html = self::withWebp(BlogHtml::fillImageAlts($html));

        return str_replace(
            ['src="/blog/media/', 'srcset="/blog/media/'],
            ['src="'.url('/blog/media').'/', 'srcset="'.url('/blog/media').'/'],
            $html,
        );
    }

    /**
     * Wrap each media library image that has a WebP version in <picture>, so browsers that can
     * show WebP load the smaller file and the rest keep the JPEG (FEAT-017).
     */
    private static function withWebp(string $html): string
    {
        $pattern = '#<img\b[^>]*\bsrc="/blog/media/([0-9a-f-]{36})(?:/(full|thumb))?"[^>]*>#i';

        if (! preg_match_all($pattern, $html, $found)) {
            return $html;
        }

        $converted = BlogMedia::whereIn('uuid', array_unique($found[1]))
            ->whereNotNull('webp_path')
            ->whereNotNull('webp_thumb_path')
            ->pluck('uuid')
            ->flip();

        return preg_replace_callback($pattern, function (array $img) use ($converted): string {
            if (! isset($converted[$img[1]])) {
                return $img[0];
            }

            $size = ($img[2] ?? '') === 'thumb' ? 'thumb-webp' : 'webp';

            return '<picture><source srcset="/blog/media/'.$img[1].'/'.$size.'" type="image/webp">'.$img[0].'</picture>';
        }, $html);
    }
}
