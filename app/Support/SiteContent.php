<?php

namespace App\Support;

use App\Models\BlogMedia;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Editable text, photos and links of the website's hand-written pages, with the design locked
 * (FEAT-018). Each page's fields are defined in resources/site-content/*.json: sections of
 * fields, each with a type, a length cap and the text the website shows today as its default.
 * The website keeps its layout in code and reads only these values, falling back to its own
 * defaults for missing fields or an unavailable feed. Explicitly empty text and lists stay empty.
 *
 * Field types: text (one line), textarea (plain text), paragraphs (blank lines separate
 * paragraphs; "> " starts a highlighted one; *italic*, **bold**, [text](link)), link, button
 * (label and link), image, lines (a list of short lines), choice (one of the field's options, each
 * {value, label}) and list (repeating items of fields).
 *
 * Keep each file in step with the page's code in bb_website_revamp and with its copy in
 * src/content/pages there.
 */
final class SiteContent
{
    private const TYPES = ['text', 'textarea', 'paragraphs', 'link', 'button', 'image', 'lines', 'choice', 'list'];

    /** @var array<string, array<string, mixed>>|null */
    private static ?array $definitions = null;

    /**
     * Every content page definition, by website address.
     *
     * @return array<string, array<string, mixed>>
     */
    public static function definitions(): array
    {
        if (self::$definitions !== null) {
            return self::$definitions;
        }

        $definitions = [];
        foreach (glob(resource_path('site-content/*.json')) ?: [] as $file) {
            $definition = json_decode((string) file_get_contents($file), true, 64, JSON_THROW_ON_ERROR);
            $definitions[$definition['path']] = $definition;
        }
        ksort($definitions);

        return self::$definitions = $definitions;
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function definition(string $path): ?array
    {
        return self::definitions()[$path] ?? null;
    }

    /**
     * The values the website shows today, from each field's default.
     *
     * @param  array<string, mixed>  $definition
     * @return array<string, array<string, mixed>>
     */
    public static function defaults(array $definition): array
    {
        $values = [];
        foreach ($definition['sections'] as $section) {
            foreach ($section['fields'] as $field) {
                $values[$section['key']][$field['key']] = self::defaultFor($field, $field['default'] ?? null);
            }
        }

        return $values;
    }

    /**
     * Rebuild the values from the definition: unknown keys are dropped, every field is checked.
     * Throws a ValidationException naming each problem by section and field.
     *
     * @param  array<string, mixed>  $definition
     * @return array<string, array<string, mixed>>
     */
    public static function clean(array $definition, mixed $values): array
    {
        $values = is_array($values) ? $values : [];
        $errors = [];
        $mediaUuids = [];
        $clean = [];

        foreach ($definition['sections'] as $section) {
            $given = is_array($values[$section['key']] ?? null) ? $values[$section['key']] : [];
            $clean[$section['key']] = self::fields(
                $section['fields'], $given, 'values.'.$section['key'], $section['label'], $errors, $mediaUuids,
            );
        }

        if ($mediaUuids !== []) {
            $found = BlogMedia::whereIn('uuid', array_keys($mediaUuids))->pluck('uuid')->all();
            foreach (array_diff(array_keys($mediaUuids), $found) as $missing) {
                $errors[$mediaUuids[$missing]] = 'An image is no longer in the media library. Choose another.';
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $clean;
    }

    /**
     * What the website reads: the values with images turned into addresses.
     *
     * @param  array<string, mixed>  $definition
     * @param  array<string, mixed>  $values
     * @return array<string, array<string, mixed>>
     */
    public static function forFeed(array $definition, array $values): array
    {
        $uuids = [];
        array_walk_recursive($values, function ($value, $key) use (&$uuids) {
            if ($key === 'media' && is_string($value) && $value !== '') {
                $uuids[] = $value;
            }
        });
        $media = $uuids === [] ? collect() : BlogMedia::whereIn('uuid', array_unique($uuids))->get()->keyBy('uuid');

        $out = [];
        foreach ($definition['sections'] as $section) {
            $out[$section['key']] = self::resolve($section['fields'], $values[$section['key']] ?? [], $media);
        }

        return $out;
    }

    /**
     * Problems in the definition files themselves, for the test suite.
     *
     * @return list<string>
     */
    public static function definitionProblems(): array
    {
        $problems = [];
        foreach (self::definitions() as $path => $definition) {
            if (! is_string($definition['title'] ?? null) || ! is_array($definition['sections'] ?? null)) {
                $problems[] = "$path: needs a title and sections.";

                continue;
            }
            foreach ($definition['sections'] as $section) {
                foreach ($section['fields'] ?? [] as $field) {
                    $type = $field['type'] ?? null;
                    if (! in_array($type, self::TYPES, true)) {
                        $problems[] = "$path {$section['key']}.{$field['key']}: unknown type.";
                    }
                    if ($type === 'choice' && ! self::options($field)) {
                        $problems[] = "$path {$section['key']}.{$field['key']}: a choice needs options.";
                    }
                    if ($type === 'list') {
                        foreach ($field['fields'] as $item) {
                            if (! in_array($item['type'] ?? null, array_diff(self::TYPES, ['list']), true)) {
                                $problems[] = "$path {$section['key']}.{$field['key']}.{$item['key']}: unknown type.";
                            }
                            if (($item['type'] ?? null) === 'choice' && ! self::options($item)) {
                                $problems[] = "$path {$section['key']}.{$field['key']}.{$item['key']}: a choice needs options.";
                            }
                        }
                    }
                }
            }
            try {
                self::clean($definition, self::defaults($definition));
            } catch (ValidationException $e) {
                $problems[] = "$path: defaults do not pass: ".implode(' ', $e->validator->errors()->all());
            }
        }

        return $problems;
    }

    /**
     * @param  array<string, mixed>  $field
     */
    private static function defaultFor(array $field, mixed $default): mixed
    {
        return match ($field['type']) {
            'image' => is_array($default) ? ['media' => '', 'src' => $default['src'], 'alt' => $default['alt'] ?? ''] : null,
            'button' => ['label' => $default['label'] ?? '', 'href' => $default['href'] ?? ''],
            'lines' => is_array($default) ? array_values($default) : [],
            'list' => array_map(
                fn ($item) => collect($field['fields'])->mapWithKeys(
                    fn ($sub) => [$sub['key'] => self::defaultFor($sub, $item[$sub['key']] ?? null)],
                )->all(),
                is_array($default) ? $default : [],
            ),
            default => is_string($default) ? $default : '',
        };
    }

    /**
     * @param  list<array<string, mixed>>  $fields
     * @param  array<string, mixed>  $given
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids
     * @return array<string, mixed>
     */
    private static function fields(array $fields, array $given, string $key, string $label, array &$errors, array &$mediaUuids): array
    {
        $clean = [];
        foreach ($fields as $field) {
            $clean[$field['key']] = self::field($field, $given[$field['key']] ?? null, $key.'.'.$field['key'], "$label: {$field['label']}", $errors, $mediaUuids);
        }

        return $clean;
    }

    /**
     * @param  array<string, mixed>  $field
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids
     */
    private static function field(array $field, mixed $value, string $key, string $label, array &$errors, array &$mediaUuids): mixed
    {
        $max = (int) ($field['max'] ?? 150);

        switch ($field['type']) {
            case 'text':
                // One line: a pasted line break would show as nothing in a heading anyway.
                return trim(preg_replace('/\s*\n\s*/', ' ', SitePageBlocks::string($value ?? '', $max, $key, $label, $errors)) ?? '');
            case 'textarea':
                return SitePageBlocks::string($value ?? '', $max, $key, $label, $errors);
            case 'paragraphs':
                return SitePageBlocks::rich($value ?? '', $max, $key, $label, $errors);
            case 'link':
                return SitePageBlocks::link($value ?? '', $key, $label, $errors);
            case 'button':
                $value = is_array($value) ? $value : [];

                return [
                    'label' => trim(SitePageBlocks::string($value['label'] ?? '', 80, "$key.label", "$label text", $errors)),
                    'href' => SitePageBlocks::link($value['href'] ?? '', "$key.href", "$label link", $errors),
                ];
            case 'image':
                return SitePageBlocks::image($value, $key, $label, $errors, $mediaUuids);
            case 'choice':
                $value = is_string($value) ? trim($value) : '';
                if ($value !== '' && ! in_array($value, self::options($field), true)) {
                    $errors[$key] = "$label must be one of the listed options.";

                    return '';
                }

                return $value;
            case 'lines':
                return self::lines($value, (int) ($field['max'] ?? 10), (int) ($field['itemMax'] ?? 100), $key, $label, $errors);
            default: // list
                return self::items($field, $value, $key, $label, $errors, $mediaUuids);
        }
    }

    /**
     * The values a choice field allows.
     *
     * @param  array<string, mixed>  $field
     * @return list<string>
     */
    private static function options(array $field): array
    {
        return array_values(array_filter(array_map(
            fn ($option) => is_array($option) ? (string) ($option['value'] ?? '') : '',
            is_array($field['options'] ?? null) ? $field['options'] : [],
        ), fn ($value) => $value !== ''));
    }

    /**
     * @param  array<string, string>  $errors
     * @return list<string>
     */
    private static function lines(mixed $value, int $max, int $itemMax, string $key, string $label, array &$errors): array
    {
        if ($value === null || $value === '') {
            return [];
        }
        if (! is_array($value) || ! array_is_list($value)) {
            $errors[$key] = "$label is not a list.";

            return [];
        }
        if (count($value) > $max) {
            $errors[$key] = "$label can hold at most $max lines.";
            $value = array_slice($value, 0, $max);
        }

        $lines = [];
        foreach ($value as $i => $line) {
            $line = trim(SitePageBlocks::string($line ?? '', $itemMax, "$key.$i", "$label line ".($i + 1), $errors));
            if ($line !== '') {
                $lines[] = $line;
            }
        }

        return $lines;
    }

    /**
     * @param  array<string, mixed>  $field
     * @param  array<string, string>  $errors
     * @param  array<string, string>  $mediaUuids
     * @return list<array<string, mixed>>
     */
    private static function items(array $field, mixed $value, string $key, string $label, array &$errors, array &$mediaUuids): array
    {
        $max = (int) ($field['max'] ?? 10);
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

        $itemLabel = $field['itemLabel'] ?? 'Item';
        $items = [];
        foreach ($value as $i => $item) {
            $items[] = self::fields($field['fields'], is_array($item) ? $item : [], "$key.$i", "$label: $itemLabel ".($i + 1), $errors, $mediaUuids);
        }

        return $items;
    }

    /**
     * @param  list<array<string, mixed>>  $fields
     * @param  Collection<string, BlogMedia>  $media
     * @return array<string, mixed>
     */
    private static function resolve(array $fields, mixed $values, Collection $media): array
    {
        $values = is_array($values) ? $values : [];
        $out = [];
        foreach ($fields as $field) {
            $value = $values[$field['key']] ?? null;
            $out[$field['key']] = match ($field['type']) {
                'image' => self::resolveImage($value, $media),
                'list' => array_map(fn ($item) => self::resolve($field['fields'], $item, $media), is_array($value) ? $value : []),
                default => $value,
            };
        }

        return $out;
    }

    /**
     * @param  Collection<string, BlogMedia>  $media
     * @return array{src: string, alt: string}|null
     */
    public static function resolveImage(mixed $image, Collection $media): ?array
    {
        if (! is_array($image)) {
            return null;
        }

        if (($image['media'] ?? '') !== '') {
            $item = $media->get($image['media']);
            if (! $item) {
                return null; // deleted from the library since publishing: the website shows its own photo
            }

            return [
                'src' => $item->webp_path ? $item->url('webp') : $item->url(),
                'alt' => ($image['alt'] ?? '') !== '' ? $image['alt'] : (string) $item->alt,
            ];
        }

        return ($image['src'] ?? '') === '' ? null : ['src' => $image['src'], 'alt' => (string) ($image['alt'] ?? '')];
    }
}
