<?php

namespace App\Http\Controllers;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BlogCategoryController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80', Rule::unique('blog_categories', 'name')],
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
            'name' => ['required', 'string', 'max:80', Rule::unique('blog_categories', 'name')->ignore($category->id)],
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
