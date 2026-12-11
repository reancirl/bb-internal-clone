<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Website pages edited with the page builder (FEAT-014). A page keeps two copies of its
     * blocks: the draft being edited and the version the website shows. Publishing copies the
     * draft over, so saving never changes the live page.
     */
    public function up(): void
    {
        Schema::create('site_pages', function (Blueprint $table) {
            $table->id();
            $table->string('path', 150)->unique(); // the website address, e.g. /services/eifs
            $table->string('title', 150);
            $table->json('draft');
            $table->json('published')->nullable();
            $table->boolean('has_unpublished_changes')->default(false);
            $table->timestamp('published_at')->nullable();
            $table->foreignId('updated_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_pages');
    }
};
