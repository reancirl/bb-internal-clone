<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteRefresh extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['paths' => 'array', 'tags' => 'array', 'delivered_at' => 'datetime', 'attempts' => 'integer'];
    }
}
