<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Item;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class CatalogController extends Controller
{
    public function index(Request $request)
    {
        $filter = $request->validate(['q' => 'nullable|string|max:150', 'category' => 'nullable|integer|exists:categories,id', 'from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d'.($request->filled('from') ? '|after_or_equal:from' : '')], ['to.*' => 'Дата завершення фільтра не може передувати початку.', 'category.*' => 'Категорію не знайдено.']);
        $query = Item::listed()->cards();
        if ($request->filled('q')) {
            $query->where('title', 'like', '%'.str_replace(['%', '_'], ['\%', '\_'], $filter['q']).'%');
        }
        if ($request->filled('category')) {
            $query->where('category_id', $filter['category']);
        }
        if ($request->filled('from')) {
            $query->whereDate('starts_at', '>=', $filter['from']);
        }
        if ($request->filled('to')) {
            $query->whereDate('starts_at', '<=', $filter['to']);
        }

        return view('catalog', ['items' => $query->paginate(9)->withQueryString(), 'categories' => Category::all()]);
    }

    private function visibility(Item $item)
    {
        abort_unless($item->status === 'published' || auth()->user()?->role === 'admin', 404);
    }

    public function show(Item $item)
    {
        $this->visibility($item);

        return view('details', ['item' => $item->loadCount('active'), 'mine' => auth()->user()?->applications()->where('item_id', $item->id)->where('status', 'active')->first()]);
    }

    public function image(Item $item)
    {
        $this->visibility($item);
        abort_unless($item->image_path && Storage::disk('local')->exists($item->image_path), 404);

        return Storage::disk('local')->response($item->image_path, null, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-cache']);
    }
}
