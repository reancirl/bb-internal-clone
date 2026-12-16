<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * WebP renditions next to each JPEG (FEAT-017). Nullable: images stored before this get them
     * from `php artisan blog:media-webp`.
     */
    public function up(): void
    {
        Schema::table('blog_media', function (Blueprint $table) {
            $table->string('webp_path')->nullable()->after('thumb_path');
            $table->string('webp_thumb_path')->nullable()->after('webp_path');
        });
    }

    public function down(): void
    {
        Schema::table('blog_media', function (Blueprint $table) {
            $table->dropColumn(['webp_path', 'webp_thumb_path']);
        });
    }
};
