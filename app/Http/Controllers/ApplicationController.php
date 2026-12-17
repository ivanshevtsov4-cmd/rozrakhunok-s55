<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\Item;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ApplicationController extends Controller
{
    public function store(Item $item)
    {
        DB::transaction(function () use ($item) {
            $period = Item::lockForUpdate()->findOrFail($item->id);
            if ($period->status !== 'published' || ! $period->starts_at->isFuture()) {
                throw ValidationException::withMessages(['period' => 'Приймання заявок закрито.']);
            }
            $existing = $period->applications()->where('user_id', auth()->id())->first();
            if ($existing?->status === 'active') {
                throw ValidationException::withMessages(['period' => 'Ви вже подали заявку на цей період.']);
            }
            if (! $period->free) {
                throw ValidationException::withMessages(['period' => 'Усі місця зайнято.']);
            }
            if ($existing) {
                $existing->update(['status' => 'active']);
            } else {
                $period->applications()->create(['user_id' => auth()->id(), 'status' => 'active']);
            }
        }, 3);

        return to_route('account')->with('ok', 'Заявку подано. Її можна скасувати в кабінеті.');
    }

    public function cancel(Application $application)
    {
        abort_unless($application->user_id === auth()->id(), 403);
        DB::transaction(function () use ($application) {
            Item::lockForUpdate()->findOrFail($application->item_id);
            $application->update(['status' => 'cancelled']);
        }, 3);

        return to_route('account')->with('ok', 'Заявку скасовано.');
    }
}
