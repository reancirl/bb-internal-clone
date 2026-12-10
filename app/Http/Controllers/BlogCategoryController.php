<?php

namespace App\Http\Controllers;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BlogCategoryController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80', $this->uniqueName(null)],
        ]);

        BlogCategory::create([
            'name' => $data['name'],
            'slug' => $this->uniqueSlug($data['name']),
        ]);

        return back()->with('success', 'Category added.');
    }

    /**
     * Renaming keeps the slug, so category links on the website do not break.
     */
    public function update(Request $request, BlogCategory $category): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80', $this->uniqueName($category)],
        ]);

        $category->update(['name' => $data['name']]);
        $this->notifyIfShown($category);

        return back()->with('success', 'Category renamed.');
    }

    /**
     * Posts in the category stay, without a category (the foreign key nulls them).
     */
    public function destroy(BlogCategory $category): RedirectResponse
    {
        $shown = $category->posts()->published()->exists();
        $category->delete();

        if ($shown) {
            BlogPost::notifySite();
        }

        return back()->with('success', 'Category deleted. Its posts are kept without a category.');
    }

    private function notifyIfShown(BlogCategory $category): void
    {
        if ($category->posts()->published()->exists()) {
            BlogPost::notifySite();
        }
    }

    /**
     * Names are unique ignoring case. Rule::unique compares exactly, which on PostgreSQL let
     * "Decks" and "decks" both exist (BUG-016).
     */
    private function uniqueName(?BlogCategory $except): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) use ($except) {
            $taken = BlogCategory::query()
                ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim((string) $value))])
                ->when($except, fn ($q) => $q->whereKeyNot($except->id))
                ->exists();

            if ($taken) {
                $fail('A category with this name already exists.');
            }
        };
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::limit(Str::slug($name), 90, '') ?: 'category';
        $slug = $base;

        for ($n = 2; BlogCategory::where('slug', $slug)->exists(); $n++) {
            $slug = "{$base}-{$n}";
        }

        return $slug;
    }
}
