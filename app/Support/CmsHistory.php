<?php

namespace App\Support;

use App\Models\BlogMedia;
use App\Models\CmsRevision;
use App\Models\SitePage;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class CmsHistory
{
    /** Call inside the transaction that saves the content. Older clients may omit the token. */
    public static function lock(Request $request, Model $entity): void
    {
        $request->validate(['version' => ['nullable', 'integer', 'min:1']]);
        $current = $entity->newQuery()->lockForUpdate()->findOrFail($entity->getKey());
        if ($request->filled('version') && (int) $request->input('version') !== (int) $current->cms_version) {
            throw ValidationException::withMessages(['version' => 'Another admin changed this content. Reload the page before saving so their changes are not overwritten.']);
        }
        $type = $entity instanceof SitePage ? 'page' : 'model';
        if (! CmsRevision::where('entity_type', $type)->where('entity_id', $entity->getKey())->exists()) {
            if ($type === 'page') {
                self::page($current, 'initial_version');
            } else {
                self::record('model', $current, 'initial_version', $current->draftRecord?->payload ?? $current->only($current->getFillable()));
            }
        }
        $entity->setRawAttributes($current->getAttributes(), true);
        $entity->forceFill(['cms_version' => $current->cms_version + 1]);
    }

    public static function record(string $type, Model $entity, string $action, array $snapshot): void
    {
        CmsRevision::create(['entity_type' => $type, 'entity_id' => $entity->getKey(), 'action' => $action, 'snapshot' => $snapshot, 'user_id' => auth()->id()]);
    }

    public static function page(Model $page, string $action): void
    {
        self::record('page', $page, $action, ['kind' => $page->kind, 'title' => $page->title, 'draft' => $page->draft]);
    }

    public static function checkImages(array $snapshot): void
    {
        $uuids = [];
        array_walk_recursive($snapshot, function ($value, $key) use (&$uuids) {
            if ($key === 'media' && is_string($value) && $value !== '') {
                $uuids[] = $value;
            }
        });
        if (count(array_unique($uuids)) !== BlogMedia::whereIn('uuid', $uuids)->count()) {
            throw ValidationException::withMessages(['revision' => 'An image in that revision has been deleted. The current draft was kept; choose another revision or replace the image manually.']);
        }
    }
}
