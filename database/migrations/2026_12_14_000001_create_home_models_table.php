<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * The website's home models (FEAT-020) as records: one row per model, read by the website from
 * /api/home-models. Images are {media, src, alt}: a media library image or a file in the
 * website's /images folder, as in the page editor. site_settings holds small website figures
 * such as the Cornerstone Estates lot counts.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('home_models', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 100)->unique();
            $table->string('name', 100);
            $table->string('collection', 60)->nullable();
            $table->unsignedInteger('sqft');
            $table->unsignedTinyInteger('beds')->nullable();
            $table->unsignedTinyInteger('baths')->nullable();
            $table->unsignedTinyInteger('garage')->nullable();
            $table->unsignedBigInteger('price_from_cents')->nullable();
            $table->text('description')->nullable();
            $table->json('features')->nullable();
            $table->json('image')->nullable();
            $table->json('floor_plan')->nullable();
            $table->json('gallery')->nullable();
            $table->string('built_label', 100)->nullable();
            $table->boolean('hidden')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index('sort_order');
        });

        Schema::create('site_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key', 60)->unique();
            $table->json('value');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_settings');
        Schema::dropIfExists('home_models');
    }
};
