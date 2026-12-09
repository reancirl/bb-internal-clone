<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dev_board_columns', function (Blueprint $table) {
            $table->id();
            $table->string('label', 80);
            $table->string('color', 7)->nullable();
            $table->unsignedInteger('position');
            // A task moved into a column that marks done gets completed_at stamped.
            $table->boolean('marks_done')->default(false);
            $table->index('position');
        });

        DB::table('dev_board_columns')->insert([
            ['label' => 'To Do', 'color' => '#8b8177', 'position' => 0, 'marks_done' => false],
            ['label' => 'In Progress', 'color' => '#5579a3', 'position' => 1, 'marks_done' => false],
            ['label' => 'For Testing', 'color' => '#c2a24d', 'position' => 2, 'marks_done' => false],
            ['label' => 'Done', 'color' => '#788252', 'position' => 3, 'marks_done' => true],
        ]);

        Schema::create('dev_tasks', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->foreignId('dev_board_column_id')->constrained('dev_board_columns')->restrictOnDelete();
            $table->string('priority')->default('medium');
            $table->foreignId('assigned_to_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('due_date')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index('dev_board_column_id');
            $table->index('assigned_to_user_id');
            $table->index('created_by_user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dev_tasks');
        Schema::dropIfExists('dev_board_columns');
    }
};
