<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->enum('role', ['user', 'admin'])->default('user');
        });
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->timestamps();
        });
        Schema::create('items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('category_id')->constrained()->restrictOnDelete();
            $t->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $t->string('title', 150);
            $t->text('description');
            $t->dateTime('starts_at')->index();
            $t->dateTime('ends_at');
            $t->unsignedInteger('capacity');
            $t->string('image_path')->nullable();
            $t->enum('status', ['draft', 'published', 'archived'])->default('draft')->index();
            $t->timestamps();
        });
        Schema::create('applications', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->restrictOnDelete();
            $t->foreignId('item_id')->constrained()->restrictOnDelete();
            $t->enum('status', ['active', 'cancelled'])->default('active');
            $t->unique(['user_id', 'item_id']);
            $t->index(['item_id', 'status']);
            $t->timestamps();
        });
        Schema::create('registers', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->longText('payload');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['registers', 'applications', 'items', 'categories'] as $name) {
            Schema::dropIfExists($name);
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('role'));
    }
};
