<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An address a published post used to have. The feed answers it with a redirect to the post's
 * current address, so links and search rankings survive a rename (FEAT-015).
 */
class BlogSlugRedirect extends Model
{
    protected $fillable = ['blog_post_id', 'slug'];

    /**
     * @return BelongsTo<BlogPost, $this>
     */
    public function post(): BelongsTo
    {
        return $this->belongsTo(BlogPost::class, 'blog_post_id');
    }
}
