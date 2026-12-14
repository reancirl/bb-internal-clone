<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FEAT-018: a website page is either built from blocks (`builder`) or one of the website's own
     * pages whose text, photos and links are edited with its design locked (`content`). Content
     * pages keep {"values": {...}} in draft and published.
     */
    public function up(): void
    {
        Schema::table('site_pages', function (Blueprint $table) {
            $table->string('kind', 20)->default('builder')->after('path');
        });
    }

    public function down(): void
    {
        Schema::table('site_pages', function (Blueprint $table) {
            $table->dropColumn('kind');
        });
    }
};
