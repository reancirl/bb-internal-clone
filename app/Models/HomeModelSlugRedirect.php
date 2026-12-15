<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HomeModelSlugRedirect extends Model
{
    protected $fillable = ['slug', 'home_model_id'];

    public function homeModel(): BelongsTo
    {
        return $this->belongsTo(HomeModel::class);
    }
}
