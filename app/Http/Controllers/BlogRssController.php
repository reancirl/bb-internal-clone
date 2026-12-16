<?php

namespace App\Http\Controllers;

use App\Models\BlogPost;
use App\Support\BlogFeed;
use Illuminate\Http\Response;

/**
 * RSS 2.0 feed of the 20 newest published posts, for feed readers and search engines.
 */
class BlogRssController extends Controller
{
    public function __invoke(): Response
    {
        $posts = BlogPost::published()
            ->with('category:id,name')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(20)
            ->get();

        return response()
            ->view('blog.rss', [
                'posts' => $posts,
                'siteUrl' => BlogFeed::siteUrl(),
                'title' => config('app.name').' Blog',
            ])
            ->header('Content-Type', 'application/rss+xml; charset=UTF-8')
            ->header('Cache-Control', 'public, max-age=600');
    }
}
