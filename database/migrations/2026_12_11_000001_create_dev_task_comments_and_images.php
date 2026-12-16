<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dev_task_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dev_task_id')->constrained('dev_tasks')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            // Null when the comment is images only.
            $table->text('body')->nullable();
            $table->timestamps();

            $table->index(['dev_task_id', 'id']);
        });

        // One table for both: a task's own images have no comment id; a comment's images carry it.
        // The cascades are a backstop only. The app deletes through Eloquent so the files go too.
        Schema::create('dev_task_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dev_task_id')->constrained('dev_tasks')->cascadeOnDelete();
            $table->foreignId('dev_task_comment_id')->nullable()->constrained('dev_task_comments')->cascadeOnDelete();
            $table->foreignId('uploaded_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('path');
            $table->string('original_name');
            $table->unsignedInteger('size_bytes');
            $table->timestamps();

            $table->index(['dev_task_id', 'dev_task_comment_id']);
            $table->index('dev_task_comment_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dev_task_images');
        Schema::dropIfExists('dev_task_comments');
    }
};
