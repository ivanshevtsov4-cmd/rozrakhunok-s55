<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreItemRequest;
use App\Http\Requests\UpdateItemRequest;
use App\Models\Application;
use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    public function dashboard()
    {
        return view('admin.dashboard', ['users' => User::withCount('applications')->latest()->paginate(15)]);
    }

    public function stats()
    {
        return view('admin.stats', ['numbers' => ['Усі періоди' => Item::count(), 'Опубліковано' => Item::listed()->count(), 'Користувачі' => User::count(), 'Активні заявки' => Application::where('status', 'active')->count()], 'top' => Item::withCount('active')->orderByDesc('active_count')->orderBy('id')->limit(5)->get()]);
    }

    public function applications(Item $item)
    {
        return view('admin.requests', ['item' => $item, 'rows' => $item->applications()->with('user')->latest()->paginate(20)]);
    }

    public function index()
    {
        return view('admin.index', ['items' => Item::cards()->withCount('applications')->paginate(15)]);
    }

    public function create()
    {
        return $this->form(new Item(['status' => 'draft', 'capacity' => 10]));
    }

    public function edit(Item $item)
    {
        return $this->form($item);
    }

    private function form(Item $item)
    {
        return view('admin.form', ['item' => $item, 'categories' => Category::all()]);
    }

    public function store(StoreItemRequest $request)
    {
        return $this->save($request, null);
    }

    public function update(UpdateItemRequest $request, Item $item)
    {
        return $this->save($request, $item);
    }

    private function save($request, $item)
    {
        $values = $request->safe()->except('image');
        $path = $request->file('image')?->store('periods', 'local');
        if ($path === false) {
            abort(500);
        }
        if ($path) {
            $values['image_path'] = $path;
        }
        try {
            $previous = DB::transaction(function () use ($values, $item) {
                if (! $item) {
                    auth()->user()->items()->create($values);

                    return null;
                }
                $period = Item::lockForUpdate()->findOrFail($item->id);
                if ($period->active()->count() > $values['capacity']) {
                    throw ValidationException::withMessages(['capacity' => 'Місць не може бути менше, ніж активних заявок.']);
                }
                $old = $period->image_path;
                $period->update($values);

                return $old;
            }, 3);
        } catch (\Throwable $e) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }throw $e;
        }
        if ($previous && $path) {
            Storage::disk('local')->delete($previous);
        }

        return to_route('admin.items.index')->with('ok', 'Період збережено.');
    }

    public function destroy(Item $item)
    {
        $old = DB::transaction(function () use ($item) {
            $period = Item::lockForUpdate()->findOrFail($item->id);
            if ($period->applications()->exists()) {
                throw ValidationException::withMessages(['period' => 'Період із заявками можна лише архівувати.']);
            }
            $period->delete();

            return $period->image_path;
        });
        if ($old) {
            Storage::disk('local')->delete($old);
        }

        return to_route('admin.items.index')->with('ok','Період видалено.');
    }
}
