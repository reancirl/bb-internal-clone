<?php

namespace App\Http\Requests;

use App\Models\BlogMedia;
use App\Models\HomeModel;
use App\Support\SitePageBlocks;
use App\Support\TakeoffCosting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A home model from the admin form (FEAT-020). Images are checked like the page editor's: a media
 * library image that still exists, or a file under the website's /images folder.
 */
class HomeModelRequest extends FormRequest
{
    /** @var array<string, mixed> */
    private array $images = [];

    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'slug' => is_string($this->slug) ? strtolower(trim($this->slug)) : $this->slug,
            'features' => is_array($this->features) ? array_values(array_filter(
                $this->features,
                fn ($line) => $line !== null && (! is_string($line) || trim($line) !== ''),
            )) : $this->features,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var ?HomeModel $model */
        $model = $this->route('homeModel');

        return [
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::notIn(['the-tie-hack-lot-12']), Rule::unique('home_models', 'slug')->ignore($model),
                Rule::unique('home_model_slug_redirects', 'slug')->where(fn ($query) => $query->where('home_model_id', '!=', $model?->id ?? 0)),
                Rule::unique('home_model_drafts', 'slug')->where(fn ($query) => $query->where('home_model_id', '!=', $model?->id ?? 0))],
            'version' => ['nullable', 'integer', 'min:1'],
            'collection' => ['nullable', 'string', 'max:60'],
            'sqft' => ['required', 'integer', 'min:100', 'max:20000'],
            'beds' => ['nullable', 'integer', 'min:0', 'max:20'],
            'baths' => ['nullable', 'integer', 'min:0', 'max:20'],
            'garage' => ['nullable', 'integer', 'min:0', 'max:20'],
            'price_from' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:100000000'],
            'description' => ['nullable', 'string', 'max:1500'],
            'features' => ['array', 'max:20'],
            'features.*' => ['string', 'max:200'],
            'image' => ['nullable', 'array'],
            'floor_plan' => ['nullable', 'array'],
            'gallery' => ['array', 'max:40'],
            'gallery.*' => ['array'],
            'gallery.*.width' => ['nullable', 'integer', 'min:1', 'max:20000'],
            'gallery.*.height' => ['nullable', 'integer', 'min:1', 'max:20000'],
            'gallery.*.caption' => ['nullable', 'string', 'max:200'],
            'built_label' => ['nullable', 'string', 'max:100'],
            'hidden' => ['boolean'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'slug.regex' => 'The web address may use lowercase letters, numbers and single dashes only.',
            'slug.unique' => 'Another home model already uses this web address.',
            'slug.not_in' => 'This web address belongs to an existing completed project.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['slug' => 'web address', 'sqft' => 'square feet', 'price_from' => 'starting price', 'built_label' => 'built label'];
    }

    public function after(): array
    {
        return [function (Validator $validator) {
            $errors = [];
            $uuids = [];
            $this->images['image'] = SitePageBlocks::image($this->input('image'), 'image', 'Main photo', $errors, $uuids);
            $this->images['floor_plan'] = SitePageBlocks::image($this->input('floor_plan'), 'floor_plan', 'Floor plan', $errors, $uuids);

            $gallery = [];
            foreach (array_values((array) $this->input('gallery', [])) as $i => $item) {
                $image = SitePageBlocks::image($item, "gallery.$i", 'Gallery photo '.($i + 1), $errors, $uuids);
                if ($image !== null) {
                    $gallery[] = [
                        ...$image,
                        'width' => is_numeric($item['width'] ?? null) ? (int) $item['width'] : null,
                        'height' => is_numeric($item['height'] ?? null) ? (int) $item['height'] : null,
                        'caption' => is_string($item['caption'] ?? null) ? trim($item['caption']) : null,
                    ];
                }
            }
            $this->images['gallery'] = $gallery;

            if ($uuids !== []) {
                $found = BlogMedia::whereIn('uuid', array_keys($uuids))->pluck('uuid')->all();
                foreach (array_diff(array_keys($uuids), $found) as $missing) {
                    $errors[$uuids[$missing]] = 'An image is no longer in the media library. Choose another.';
                }
            }

            foreach ($errors as $key => $message) {
                $validator->errors()->add($key, $message);
            }
        }];
    }

    /**
     * The model's columns, with the price converted to cents once, here.
     *
     * @return array<string, mixed>
     */
    public function modelData(): array
    {
        $data = $this->validated();
        $price = $data['price_from'] ?? null;

        return [
            'name' => trim($data['name']),
            'slug' => $data['slug'],
            'collection' => filled($data['collection'] ?? null) ? trim($data['collection']) : null,
            'sqft' => (int) $data['sqft'],
            'beds' => $data['beds'] ?? null,
            'baths' => $data['baths'] ?? null,
            'garage' => $data['garage'] ?? null,
            'price_from_cents' => TakeoffCosting::toCents($price === null ? null : (float) $price),
            'description' => filled($data['description'] ?? null) ? trim($data['description']) : null,
            'features' => array_map('trim', $data['features'] ?? []),
            'image' => $this->images['image'] ?? null,
            'floor_plan' => $this->images['floor_plan'] ?? null,
            'gallery' => $this->images['gallery'] ?? [],
            'built_label' => filled($data['built_label'] ?? null) ? trim($data['built_label']) : null,
            'hidden' => (bool) ($data['hidden'] ?? false),
        ];
    }
}
