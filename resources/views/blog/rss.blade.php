{!! '<'.'?xml version="1.0" encoding="UTF-8"?>' !!}
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
    <channel>
        <title>{{ $title }}</title>
        <link>{{ $siteUrl }}/blog</link>
        <description>{{ $title }}</description>
        <language>en-us</language>
        <atom:link href="{{ route('blog.feed') }}" rel="self" type="application/rss+xml" />
        @if ($posts->isNotEmpty())
            <lastBuildDate>{{ $posts->first()->published_at->toRssString() }}</lastBuildDate>
        @endif
        @foreach ($posts as $post)
            <item>
                <title>{{ $post->title }}</title>
                <link>{{ \App\Support\BlogFeed::postUrl($post) }}</link>
                <guid isPermaLink="true">{{ \App\Support\BlogFeed::postUrl($post) }}</guid>
                <pubDate>{{ $post->published_at->toRssString() }}</pubDate>
                @if ($post->category)
                    <category>{{ $post->category->name }}</category>
                @endif
                @if ($post->excerpt)
                    <description>{{ $post->excerpt }}</description>
                @endif
            </item>
        @endforeach
    </channel>
</rss>
