<?php

namespace App\Support;

use App\Models\BlogMedia;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * The page builder's block catalogue and the gate every saved page passes through (FEAT-014).
 *
 * The editor sends Puck data; `clean()` rebuilds it from this schema, so only known blocks and
 * known fields are stored, every string has a length cap, links can only be site paths, https,
 * mailto or tel, and images are either a media library item or a file under the website's
 * /images folder. `forFeed()` turns stored data into what the website renders.
 *
 * Keep the block names and fields in step with resources/js/components/site-pages/config.tsx
 * and with the website's block components.
 */
final class SitePageBlocks
{
    public const MAX_BLOCKS = 60;

    public const TONES = ['default', 'muted', 'ink'];

    private const LINK = '~^(?:/[^\s<>"]*|#[A-Za-z0-9_-]*|https?://[^\s<>"]+|mailto:[^\s<>"]+|tel:[+0-9 ().-]+)$~';

    private const SITE_IMAGE = '~^/images/(?:[A-Za-z0-9_-][A-Za-z0-9._-]*/)*[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:webp|jpe?g|png|avif|gif)$~i';

    private const BLOCK_ID = '/^[A-Za-z0-9_-]{1,80}$/';

    /** In-page anchor a link can jump to, e.g. "home-models" for "#home-models". */
    private const ANCHOR = '/^[a-z0-9]+(?:-[a-z0-9]+)*$/';

    /** Icons the Features block can show; the website and the preview draw the same set. */
    public const ICONS = ['home', 'insulation', 'roof', 'heat', 'cool', 'counter', 'check'];

    /** Small blocks that go inside a Section's columns (the Elementor-style widgets). */
    public const WIDGETS = ['Heading', 'Text', 'Image', 'Button', 'List', 'IconBox', 'Figure', 'Quote', 'Video', 'Spacer', 'Divider'];

    /** Most widgets one column can hold. */
    public const MAX_PER_COLUMN = 30;

    /** YouTube or Vimeo address; the website builds the embed address from the id alone. */
    private const VIDEO = '~^https://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?v=|shorts/)|youtu\.be/|vimeo\.com/)[A-Za-z0-9_-]{6,20}(?:[?&#][^\s<>"]*)?$~';

    /**
     * Field specs: ['text', max], ['textarea', max], ['rich', max], ['link'], ['anchor'], ['tone'],
     * ['image'], ['video'], ['enum', options], ['list', max items, item fields], ['slot'] (a column
     * of widgets).
     *
     * 'rich' is a textarea that may use **bold**, [link text](/path) and "- " list lines; every
     * link in it must pass the same check as a link field.
     *
     * Text may also hold {modelCount}, {minSqft}, {maxSqft}, {startingPrice} or {lotsLeft}; the
     * website fills these from its home model catalogue so the figures cannot drift.
     *
     * @return array<string, array<string, array<int, mixed>>>
     */
    public static function schema(): array
    {
        $header = ['eyebrow' => ['text', 150], 'title' => ['text', 250]];
        $link = ['linkLabel' => ['text', 80], 'linkHref' => ['link']];
        $tone = ['tone' => ['tone']];
        // Photos shown as the website's slider; the label is the small tag on a photo ("During").
        $slides = ['list', 12, ['image' => ['image'], 'label' => ['text', 40]]];

        $align = ['align' => ['enum', ['left', 'center', 'right']]];
        $color = ['color' => ['enum', ['auto', 'accent', 'muted']]];

        return [
            'Section' => [
                'tone' => ['tone'],
                'backgroundImage' => ['image'],
                'overlay' => ['enum', ['dark', 'darker', 'none']],
                'padding' => ['enum', ['normal', 'small', 'large', 'none']],
                'width' => ['enum', ['normal', 'narrow', 'full']],
                'layout' => ['enum', ['1-1', '1', '1-2', '2-1', '1-1-1', '1-1-1-1']],
                'gap' => ['enum', ['normal', 'small', 'large']],
                'verticalAlign' => ['enum', ['top', 'center', 'bottom']],
                'anchor' => ['anchor'],
                'col1' => ['slot'],
                'col2' => ['slot'],
                'col3' => ['slot'],
                'col4' => ['slot'],
            ],
            'Heading' => [
                'text' => ['text', 300],
                'style' => ['enum', ['title', 'display', 'subtitle', 'eyebrow']],
                'level' => ['enum', ['h2', 'h1', 'h3', 'h4', 'p']],
                ...$align,
                ...$color,
            ],
            'Text' => ['text' => ['rich', 6000], 'size' => ['enum', ['normal', 'large', 'small']], ...$align, ...$color],
            'Image' => [
                'image' => ['image'],
                'shape' => ['enum', ['4/3', '3/2', '1/1', '3/4', '16/9', '21/9', 'original']],
                'caption' => ['text', 300],
                'href' => ['link'],
            ],
            'Button' => [
                'label' => ['text', 80],
                'href' => ['link'],
                'style' => ['enum', ['primary', 'outline', 'arrow']],
                ...$align,
            ],
            'List' => ['items' => ['textarea', 3000], 'style' => ['enum', ['checks', 'bullets', 'numbers', 'lines']], ...$color],
            'IconBox' => ['icon' => ['enum', self::ICONS], 'title' => ['text', 150], 'text' => ['textarea', 1000], 'layout' => ['enum', ['side', 'top']]],
            'Figure' => ['value' => ['text', 40], 'unit' => ['text', 20], 'label' => ['text', 100], ...$align],
            'Quote' => ['quote' => ['textarea', 1500], 'name' => ['text', 100], 'source' => ['text', 60]],
            'Video' => ['url' => ['video'], 'title' => ['text', 150]],
            'Spacer' => ['size' => ['enum', ['medium', 'small', 'large', 'xlarge']]],
            'Divider' => ['spacing' => ['enum', ['medium', 'small', 'large']]],
            'PhotoHero' => [
                ...$header,
                'subtitle' => ['text', 200],
                'subtitleAccent' => ['text', 100],
                'tagline' => ['text', 200],
                'intro' => ['textarea', 2000],
                'primaryLabel' => ['text', 80],
                'primaryHref' => ['link'],
                'secondaryLabel' => ['text', 80],
                'secondaryHref' => ['link'],
                'image' => ['image'],
                'stats' => ['list', 6, ['label' => ['text', 40], 'value' => ['text', 60]]],
            ],
            'Hero' => [
                ...$header,
                'intro' => ['textarea', 2000],
                'primaryLabel' => ['text', 80],
                'primaryHref' => ['link'],
                'secondaryLabel' => ['text', 80],
                'secondaryHref' => ['link'],
                'image' => ['image'],
            ],
            'TextSection' => [...$tone, ...$header, 'description' => ['textarea', 4000]],
            'CardGrid' => [
                ...$tone,
                ...$header,
                'description' => ['textarea', 2000],
                'columns' => ['enum', ['3', '2', '4']],
                'cards' => ['list', 24, [
                    'title' => ['text', 150],
                    'description' => ['textarea', 1000],
                    'linkLabel' => ['text', 80],
                    'href' => ['link'],
                ]],
                'images' => $slides,
                ...$link,
            ],
            'ImageText' => [
                ...$tone,
                'anchor' => ['anchor'],
                'imageSide' => ['enum', ['left', 'right']],
                'imageShape' => ['enum', ['3/2', '4/3']],
                'image' => ['image'],
                ...$header,
                'highlight' => ['text', 150],
                'detail' => ['text', 200],
                'description' => ['textarea', 2000],
                'factsTitle' => ['text', 100],
                'facts' => ['list', 8, ['value' => ['text', 20], 'unit' => ['text', 20], 'label' => ['text', 60]]],
                ...$link,
                'captionLabel' => ['text', 60],
                'captionText' => ['text', 200],
                'captionLinkLabel' => ['text', 60],
                'captionLinkHref' => ['link'],
            ],
            'Features' => [
                ...$tone,
                ...$header,
                'description' => ['textarea', 2000],
                'items' => ['list', 12, ['icon' => ['enum', self::ICONS], 'title' => ['text', 100], 'body' => ['textarea', 500]]],
            ],
            'PhotoCards' => [
                ...$tone,
                ...$header,
                'description' => ['textarea', 2000],
                'cards' => ['list', 12, ['image' => ['image'], 'badge' => ['text', 40], 'title' => ['text', 150], 'href' => ['link']]],
                ...$link,
            ],
            'Testimonials' => [
                ...$tone,
                ...$header,
                'items' => ['list', 9, [
                    'quote' => ['textarea', 1500],
                    'name' => ['text', 100],
                    'source' => ['text', 60],
                    'href' => ['link'],
                ]],
            ],
            'SplitText' => [...$tone, ...$header, 'description' => ['textarea', 2000], 'body' => ['textarea', 6000]],
            'Checklist' => [
                ...$tone,
                ...$header,
                'description' => ['textarea', 2000],
                'listTitle' => ['text', 150],
                'listStyle' => ['enum', ['lines', 'compact', 'tiles']],
                'items' => ['textarea', 4000],
                'note' => ['textarea', 2000],
                ...$link,
            ],
            'Comparison' => [
                ...$tone,
                ...$header,
                'leftTitle' => ['text', 150],
                'leftItems' => ['textarea', 2000],
                'leftStyle' => ['enum', ['muted', 'checks']],
                'rightTitle' => ['text', 150],
                'rightItems' => ['textarea', 2000],
                'note' => ['textarea', 1000],
            ],
            'Projects' => [
                ...$tone,
                ...$header,
                'layout' => ['enum', ['list', 'feature']],
                'upgradesLabel' => ['text', 80],
                'resultLabel' => ['text', 80],
                'projects' => ['list', 12, [
                    'title' => ['text', 250],
                    'description' => ['textarea', 2000],
                    'upgrades' => ['textarea', 2000],
                    'result' => ['textarea', 2000],
                    'images' => $slides,
                ]],
                ...$link,
            ],
            'Process' => [
                ...$tone,
                ...$header,
                'steps' => ['list', 12, ['title' => ['text', 150], 'description' => ['textarea', 1000]]],
            ],
            'Gallery' => [
                ...$tone,
                ...$header,
                'description' => ['textarea', 2000],
                'images' => ['list', 24, ['image' => ['image']]],
                ...$link,
            ],
            'Faq' => [
                ...$tone,
                ...$header,
                'layout' => ['enum', ['side', 'stacked', 'wide']],
                'items' => ['list', 40, ['question' => ['text', 300], 'answer' => ['rich', 3000]]],
            ],
            'CallToAction' => [
                'eyebrow' => ['text', 150],
                'title' => ['text', 400],
                'text' => ['textarea', 1500],
                'buttonLabel' => ['text', 80],
                'buttonHref' => ['link'],
                'secondaryLabel' => ['text', 80],
                'secondaryHref' => ['link'],
                'secondaryStyle' => ['enum', ['link', 'button']],
                'image' => ['image'],
            ],
        ];
    }

    /**
     * Rebuild Puck data from the schema. Throws a ValidationException listing every problem.
     *
     * @param  mixed  $data
     * @return array{root: array{props: array<string, string>}, content: list<array<string, mixed>>}
     */
    public static function clean($data): array
    {
        $errors = [];
        $data = is_array($data) ? $data : [];

        $rootProps = is_array($data['root']['props'] ?? null) ? $data['root']['props'] : [];
        $root = [];
        foreach (['title' => 150, 'seoTitle' => 120, 'seoDescription' => 320] as $field => $max) {
            $root[$field] = self::string($rootProps[$field] ?? '', $max, "root.$field", self::rootLabel($field), $errors);
        }
        if ($root['title'] === '' && ! isset($errors['root.title'])) {
            $errors['root.title'] = 'The page needs a title.';
        }

        $content = $data['content'] ?? [];
        if (! is_array($content) || ! array_is_list($content)) {
            $errors['content'] = 'The page content is not a list of blocks.';
            $content = [];
        }
        if (count($content) > self::MAX_BLOCKS) {
            $errors['content'] = 'A page can hold at most '.self::MAX_BLOCKS.' blocks.';
            $content = array_slice($content, 0, self::MAX_BLOCKS);
        }

        $schema = self::schema();
        $mediaUuids = [];
        $blocks = self::blocks($content, array_keys($schema), 'content', 'Block', $errors, $mediaUuids);

        if ($mediaUuids !== []) {
            $found = BlogMedia::whereIn('uuid', array_keys($mediaUuids))->pluck('uuid')->all();
            foreach (array_diff(array_keys($mediaUuids), $found) as $missing) {
                $errors[$mediaUuids[$missing]] = 'An image is no longer in the media library. Choose another.';
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return ['root' => ['props' => $root], 'content' => $blocks];
    }

    /**
     * Cleans a list of blocks: the page's own content, or the widgets in one Section column.
     *
     * @param  list<mixed>  $content
     * @param  list<string>  $allowed  block types this list may hold
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids
     * @return list<array{type: string, props: array<string, mixed>}>
     */
    private static function blocks(array $content, array $allowed, string $key, string $label, array &$errors, array &$mediaUuids): array
    {
        $schema = self::schema();
        $blocks = [];

        foreach ($content as $i => $block) {
            $n = $i + 1;
            $type = is_array($block) ? ($block['type'] ?? null) : null;

            if (! is_string($type) || ! isset($schema[$type]) || ! in_array($type, $allowed, true)) {
                $errors["$key.$i"] = "$label $n is not a block type that can go here.";

                continue;
            }

            $props = is_array($block['props'] ?? null) ? $block['props'] : [];
            $id = is_string($props['id'] ?? null) && preg_match(self::BLOCK_ID, $props['id'])
                ? $props['id']
                : $type.'-'.Str::uuid();

            $blocks[] = [
                'type' => $type,
                'props' => ['id' => $id, ...self::fields($schema[$type], $props, "$key.$i", "$label $n ($type)", $errors, $mediaUuids)],
            ];
        }

        return $blocks;
    }

    /**
     * What the website renders: page details plus blocks, with images resolved to addresses.
     *
     * @param  array<string, mixed>  $data  cleaned Puck data
     * @return array{title: string, seo: array{title: string, description: string}, blocks: list<array<string, mixed>>}
     */
    public static function forFeed(array $data): array
    {
        $uuids = [];
        array_walk_recursive($data, function ($value, $key) use (&$uuids) {
            if ($key === 'media' && is_string($value) && $value !== '') {
                $uuids[] = $value;
            }
        });
        $media = $uuids === [] ? collect() : BlogMedia::whereIn('uuid', array_unique($uuids))->get()->keyBy('uuid');

        $schema = self::schema();
        $blocks = [];
        foreach ($data['content'] ?? [] as $block) {
            if (! isset($schema[$block['type']])) {
                continue;
            }
            $blocks[] = [
                'type' => $block['type'],
                'props' => self::resolveImages($schema[$block['type']], $block['props'], $media),
            ];
        }

        $root = $data['root']['props'] ?? [];

        return [
            'title' => (string) ($root['title'] ?? ''),
            'seo' => [
                'title' => (string) ($root['seoTitle'] ?? ''),
                'description' => (string) ($root['seoDescription'] ?? ''),
            ],
            'blocks' => $blocks,
        ];
    }

    /**
     * @param  array<string, array<int, mixed>>  $fields
     * @param  array<string, mixed>  $props
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids  uuid => error key
     * @return array<string, mixed>
     */
    private static function fields(array $fields, array $props, string $key, string $label, array &$errors, array &$mediaUuids): array
    {
        $clean = [];

        foreach ($fields as $name => $spec) {
            $value = $props[$name] ?? null;
            $fieldKey = "$key.$name";
            $fieldLabel = "$label: ".Str::headline($name);

            $clean[$name] = match ($spec[0]) {
                'text', 'textarea' => self::string($value ?? '', $spec[1], $fieldKey, $fieldLabel, $errors),
                'rich' => self::rich($value ?? '', $spec[1], $fieldKey, $fieldLabel, $errors),
                'link' => self::link($value ?? '', $fieldKey, $fieldLabel, $errors),
                'anchor' => self::anchor($value ?? '', $fieldKey, $fieldLabel, $errors),
                'tone' => in_array($value, self::TONES, true) ? $value : self::TONES[0],
                'enum' => in_array((string) $value, $spec[1], true) ? (string) $value : $spec[1][0],
                'image' => self::image($value, $fieldKey, $fieldLabel, $errors, $mediaUuids),
                'list' => self::items($value, $spec[1], $spec[2], $fieldKey, $fieldLabel, $errors, $mediaUuids),
                'video' => self::video($value ?? '', $fieldKey, $fieldLabel, $errors),
                'slot' => self::slot($value, $fieldKey, $fieldLabel, $errors, $mediaUuids),
            };
        }

        return $clean;
    }

    /**
     * @param  array<string, array<int, mixed>>  $itemFields
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids
     * @return list<array<string, mixed>>
     */
    private static function items(mixed $value, int $max, array $itemFields, string $key, string $label, array &$errors, array &$mediaUuids): array
    {
        if ($value === null || $value === '') {
            return [];
        }
        if (! is_array($value) || ! array_is_list($value)) {
            $errors[$key] = "$label is not a list.";

            return [];
        }
        if (count($value) > $max) {
            $errors[$key] = "$label can hold at most $max items.";
            $value = array_slice($value, 0, $max);
        }

        $items = [];
        foreach ($value as $i => $item) {
            $items[] = self::fields($itemFields, is_array($item) ? $item : [], "$key.$i", "$label item ".($i + 1), $errors, $mediaUuids);
        }

        return $items;
    }

    /**
     * @param  array<string, string>  $errors
     */
    public static function string(mixed $value, int $max, string $key, string $label, array &$errors): string
    {
        if (! is_string($value) && ! is_int($value) && ! is_float($value)) {
            $errors[$key] = "$label must be text.";

            return '';
        }

        $value = str_replace("\r\n", "\n", (string) $value);

        if (mb_strlen($value) > $max) {
            $errors[$key] = "$label is longer than $max characters.";
        }

        return $value;
    }

    /**
     * @param  array<string, string>  $errors
     */
    public static function link(mixed $value, string $key, string $label, array &$errors): string
    {
        $value = trim(self::string($value, 500, $key, $label, $errors));

        if ($value !== '' && ! preg_match(self::LINK, $value)) {
            $errors[$key] = "$label must be a site path such as /services, a full https:// address, mailto: or tel:.";

            return '';
        }

        return $value;
    }

    /**
     * Text with **bold**, [link text](address) and "- " list lines. The links are checked like
     * link fields; the website escapes everything else.
     *
     * @param  array<string, string>  $errors
     */
    public static function rich(mixed $value, int $max, string $key, string $label, array &$errors): string
    {
        $value = self::string($value, $max, $key, $label, $errors);

        preg_match_all('~\[[^\]\n]*\]\(([^)\s]*)\)~', $value, $matches);
        foreach ($matches[1] as $href) {
            if (! preg_match(self::LINK, $href)) {
                $errors[$key] = "$label has a link to \"$href\"; links must be a site path such as /services, a full https:// address, mailto: or tel:.";
                break;
            }
        }

        return $value;
    }

    /**
     * A column of widgets inside a Section. Widgets hold no columns themselves, so nesting stops here.
     *
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids
     * @return list<array{type: string, props: array<string, mixed>}>
     */
    private static function slot(mixed $value, string $key, string $label, array &$errors, array &$mediaUuids): array
    {
        if ($value === null || $value === '') {
            return [];
        }
        if (! is_array($value) || ! array_is_list($value)) {
            $errors[$key] = "$label is not a list of widgets.";

            return [];
        }
        if (count($value) > self::MAX_PER_COLUMN) {
            $errors[$key] = "$label can hold at most ".self::MAX_PER_COLUMN.' widgets.';
            $value = array_slice($value, 0, self::MAX_PER_COLUMN);
        }

        return self::blocks($value, self::WIDGETS, $key, "$label widget", $errors, $mediaUuids);
    }

    /**
     * @param  array<string, string>  $errors
     */
    private static function video(mixed $value, string $key, string $label, array &$errors): string
    {
        $value = trim(self::string($value, 300, $key, $label, $errors));

        if ($value !== '' && ! preg_match(self::VIDEO, $value)) {
            $errors[$key] = "$label must be a YouTube or Vimeo address, e.g. https://www.youtube.com/watch?v=…";

            return '';
        }

        return $value;
    }

    /**
     * @param  array<string, string>  $errors
     */
    private static function anchor(mixed $value, string $key, string $label, array &$errors): string
    {
        $value = strtolower(trim(self::string($value, 60, $key, $label, $errors)));

        if ($value !== '' && ! preg_match(self::ANCHOR, $value)) {
            $errors[$key] = "$label may use only lowercase letters, numbers and dashes, e.g. home-models.";

            return '';
        }

        return $value;
    }

    /**
     * Either {media: uuid} from the media library or {src: /images/...} from the website, plus alt text.
     *
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids
     * @return array{media: string, src: string, alt: string}|null
     */
    public static function image(mixed $value, string $key, string $label, array &$errors, array &$mediaUuids): ?array
    {
        if (! is_array($value)) {
            return null;
        }

        $media = is_string($value['media'] ?? null) ? $value['media'] : '';
        $src = is_string($value['src'] ?? null) ? trim($value['src']) : '';
        $alt = self::string($value['alt'] ?? '', 500, "$key.alt", "$label alt text", $errors);

        if ($media !== '') {
            if (! Str::isUuid($media)) {
                $errors[$key] = "$label is not a media library image.";

                return null;
            }
            $mediaUuids[$media] = $key;
            $src = '';
        } elseif ($src !== '' && $src !== '/logo-web.png' && (! preg_match(self::SITE_IMAGE, $src) || str_contains($src, '..'))) {
            $errors[$key] = "$label must be a media library image or a file under the website's /images folder.";

            return null;
        }

        if ($media === '' && $src === '') {
            return null;
        }

        return ['media' => $media, 'src' => $src, 'alt' => $alt];
    }

    /**
     * @param  array<string, array<int, mixed>>  $fields
     * @param  array<string, mixed>  $props
     * @param  Collection<string, BlogMedia>  $media
     * @return array<string, mixed>
     */
    private static function resolveImages(array $fields, array $props, $media): array
    {
        foreach ($fields as $name => $spec) {
            if ($spec[0] === 'image') {
                $props[$name] = self::resolveImage($props[$name] ?? null, $media);
            } elseif ($spec[0] === 'slot') {
                $schema = self::schema();
                $props[$name] = array_map(
                    fn ($child) => [
                        'type' => $child['type'],
                        'props' => self::resolveImages($schema[$child['type']] ?? [], $child['props'] ?? [], $media),
                    ],
                    $props[$name] ?? [],
                );
            } elseif ($spec[0] === 'list') {
                $props[$name] = array_map(
                    fn ($item) => self::resolveImages($spec[2], is_array($item) ? $item : [], $media),
                    $props[$name] ?? [],
                );
            }
        }

        return $props;
    }

    /**
     * @param  Collection<string, BlogMedia>  $media
     * @return array{url: string, webp_url: string|null, width: int|null, height: int|null, alt: string}|null
     */
    private static function resolveImage(mixed $image, $media): ?array
    {
        if (! is_array($image)) {
            return null;
        }

        if (($image['media'] ?? '') !== '') {
            $item = $media->get($image['media']);
            if (! $item) {
                return null; // deleted from the library since publishing
            }

            return [
                'url' => $item->url(),
                'webp_url' => $item->webp_path ? $item->url('webp') : null,
                'width' => $item->width,
                'height' => $item->height,
                // Alt text written on the block wins; otherwise the library's (FEAT-016).
                'alt' => ($image['alt'] ?? '') !== '' ? $image['alt'] : (string) $item->alt,
            ];
        }

        return [
            'url' => $image['src'],
            'webp_url' => null,
            'width' => null,
            'height' => null,
            'alt' => (string) ($image['alt'] ?? ''),
        ];
    }

    private static function rootLabel(string $field): string
    {
        return match ($field) {
            'title' => 'Page title',
            'seoTitle' => 'Search title',
            default => 'Search description',
        };
    }
}
