<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HomeModelDraft extends Model
{
    protected $fillable = ['home_model_id', 'slug', 'payload', 'state', 'submitted_by_user_id'];

    protected function casts(): array
    {
        return ['payload' => 'array'];
    }
}
