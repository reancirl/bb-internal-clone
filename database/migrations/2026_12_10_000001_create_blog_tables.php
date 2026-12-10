<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('blog_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->string('slug', 100)->unique();
            $table->timestamps();
        });

        Schema::create('blog_media', function (Blueprint $table) {
            $table->id();
            // Public address of the image (/blog/media/{uuid}); the id is never exposed.
            $table->uuid('uuid')->unique();
            $table->string('path');
            $table->string('thumb_path');
            $table->string('original_name')->nullable();
            $table->string('alt')->nullable();
            $table->unsignedInteger('width');
            $table->unsignedInteger('height');
            $table->unsignedInteger('size_bytes');
            $table->foreignId('uploaded_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index('uploaded_by_user_id');
        });

        Schema::create('blog_posts', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug', 120)->unique();
            $table->text('excerpt')->nullable();
            // Sanitized HTML from the editor (App\Support\BlogHtml). Never stored unsanitized.
            $table->longText('body')->nullable();
            $table->foreignId('cover_media_id')->nullable()->constrained('blog_media')->nullOnDelete();
            $table->foreignId('blog_category_id')->nullable()->constrained('blog_categories')->nullOnDelete();
            $table->json('tags')->nullable();
            $table->string('seo_title')->nullable();
            $table->string('seo_description')->nullable();
            $table->string('status')->default('draft');
            // Set on first publish and kept through unpublish/republish, so a post keeps its date.
            $table->timestamp('published_at')->nullable();
            $table->foreignId('author_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['status', 'published_at']);
            $table->index('cover_media_id');
            $table->index('blog_category_id');
            $table->index('author_user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('blog_posts');
        Schema::dropIfExists('blog_media');
        Schema::dropIfExists('blog_categories');
    }
};
