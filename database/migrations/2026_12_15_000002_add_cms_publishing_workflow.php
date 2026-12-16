<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('site_pages', fn (Blueprint $table) => $table->unsignedInteger('cms_version')->default(1));
        Schema::table('home_models', function (Blueprint $table) {
            $table->boolean('is_published')->default(true);
            $table->unsignedInteger('cms_version')->default(1);
            $table->timestamp('published_at')->nullable();
        });
        DB::table('home_models')->update(['published_at' => now()]);
        Schema::create('home_model_drafts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('home_model_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('slug', 100)->unique();
            $table->json('payload');
            $table->string('state')->default('draft');
            $table->foreignId('submitted_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        Schema::create('cms_revisions', function (Blueprint $table) {
            $table->id();
            $table->string('entity_type', 20);
            $table->unsignedBigInteger('entity_id');
            $table->json('snapshot');
            $table->string('action', 30);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
            $table->index(['entity_type', 'entity_id', 'id']);
        });
        Schema::create('site_refreshes', function (Blueprint $table) {
            $table->id();
            $table->json('paths');
            $table->json('tags');
            $table->string('state')->default('queued');
            $table->unsignedInteger('attempts')->default(0);
            $table->text('last_error')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->foreignId('requested_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['state', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_refreshes');
        Schema::dropIfExists('cms_revisions');
        Schema::dropIfExists('home_model_drafts');
        Schema::table('home_models', fn (Blueprint $table) => $table->dropColumn(['is_published', 'cms_version', 'published_at']));
        Schema::table('site_pages', fn (Blueprint $table) => $table->dropColumn('cms_version'));
    }
};
