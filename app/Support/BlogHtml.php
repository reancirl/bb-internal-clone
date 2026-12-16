<?php

namespace App\Support;

use App\Models\BlogMedia;
use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Cleans blog post bodies before they are stored. The feed hands this HTML to a public website,
 * so only the editor's own formatting survives: no scripts, styles, event handlers, iframes, or
 * images from other sites (images must come from the media library, which stores relative URLs).
 */
class BlogHtml
{
    public const MAX_LENGTH = 200000;

    /** A media library image in a body: src="/blog/media/{uuid}" or with a size suffix. */
    private const MEDIA_SRC = '#src="/blog/media/([0-9a-f-]{36})(?:/[a-z]+)?"#i';

    public static function sanitize(?string $html): ?string
    {
        if ($html === null || trim($html) === '') {
            return null;
        }

        $clean = self::sanitizer()->sanitize($html);

        return self::isEmpty($clean) ? null : $clean;
    }

    /**
     * Give media library images without alt text the library's alt text, so describing an image
     * once in the library covers every post that uses it (FEAT-016). Alt text written into the
     * post is left alone.
     */
    public static function fillImageAlts(?string $html): ?string
    {
        if ($html === null || ! preg_match_all(self::MEDIA_SRC, $html, $found)) {
            return $html;
        }

        $alts = BlogMedia::whereIn('uuid', array_unique($found[1]))
            ->whereNotNull('alt')
            ->where('alt', '!=', '')
            ->pluck('alt', 'uuid');

        if ($alts->isEmpty()) {
            return $html;
        }

        return preg_replace_callback('/<img\b[^>]*>/i', function (array $tag) use ($alts): string {
            $img = $tag[0];

            if (! preg_match(self::MEDIA_SRC, $img, $src) || ! isset($alts[$src[1]])
                || preg_match('/\balt="[^"]*\S[^"]*"/i', $img)) {
                return $img;
            }

            $alt = 'alt="'.htmlspecialchars($alts[$src[1]], ENT_QUOTES | ENT_HTML5).'"';
            // Drop the blank alt first: the sanitizer writes it as a bare `alt`, the editor as alt="".
            $img = preg_replace('#\s+alt(?:="[^"]*")?(?=[\s/>])#i', '', $img);

            return preg_replace('/^<img\b/i', '<img '.$alt, $img);
        }, $html);
    }

    /**
     * True when the HTML has no visible text and no image, e.g. the editor's empty "<p></p>".
     */
    public static function isEmpty(?string $html): bool
    {
        if ($html === null) {
            return true;
        }

        return ! str_contains($html, '<img') && trim(html_entity_decode(strip_tags($html))) === '';
    }

    private static function sanitizer(): HtmlSanitizer
    {
        $config = (new HtmlSanitizerConfig)
            ->allowElement('p')
            ->allowElement('br')
            ->allowElement('h2')
            ->allowElement('h3')
            ->allowElement('h4')
            ->allowElement('strong')
            ->allowElement('b')
            ->allowElement('em')
            ->allowElement('i')
            ->allowElement('u')
            ->allowElement('s')
            ->allowElement('ul')
            ->allowElement('ol')
            ->allowElement('li')
            ->allowElement('blockquote')
            ->allowElement('code')
            ->allowElement('pre')
            ->allowElement('hr')
            ->allowElement('a', ['href', 'title'])
            ->allowElement('img', ['src', 'alt', 'title'])
            ->allowLinkSchemes(['https', 'http', 'mailto', 'tel'])
            ->allowRelativeLinks()
            ->forceAttribute('a', 'rel', 'noopener noreferrer')
            ->allowRelativeMedias()
            ->allowMediaHosts([])
            ->withMaxInputLength(self::MAX_LENGTH + 1000);

        return new HtmlSanitizer($config);
    }
}
