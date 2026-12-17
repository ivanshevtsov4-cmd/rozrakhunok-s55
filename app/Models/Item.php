<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Item extends Model
{
    public const LABELS = ['draft' => 'Чернетка', 'published' => 'Опубліковано', 'archived' => 'В архіві'];

    protected $fillable = ['category_id', 'title', 'description', 'starts_at', 'ends_at', 'capacity', 'image_path', 'status'];

    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'capacity' => 'integer'];

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function author()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function applications()
    {
        return $this->hasMany(Application::class);
    }

    public function active()
    {
        return $this->applications()->where('status', 'active');
    }

    public function scopeListed($q)
    {
        return $q->where('status', 'published');
    }

    public function scopeCards($q)
    {
        return $q->with('category')->withCount('active')->orderBy('starts_at')->orderBy('id');
    }

    public function getFreeAttribute()
    {
        return max(0, $this->capacity - ($this->active_count ?? $this->active()->count()));
    }
}
