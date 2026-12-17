<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PortalSeeder extends Seeder
{
    public function run(): void
    {
        $admin = env('DEMO_ADMIN_PASSWORD');
        $pass = env('DEMO_PASSWORD');
        if (! app()->environment(['local', 'testing']) || ! $admin || ! $pass) {
            throw new \LogicException('Потрібні локальне середовище і два паролі DEMO у .env');
        }
        DB::transaction(function () use ($admin, $pass) {
            if (Item::exists()) {
                return;
            }
            foreach (['admin', 'user1', 'user2'] as $i => $login) {
                $users[$i] = User::create(['name' => ['Адміністратор', 'Олена Приклад', 'Максим Приклад'][$i], 'email' => "$login@example.test", 'password' => $i ? $pass : $admin, 'role' => $i ? 'user' : 'admin']);
            }
            $labels = ['Денне', 'Нічне', 'Вихідного дня'];
            foreach (['day', 'night', 'weekend'] as $i => $slug) {
                $cats[$i] = Category::create(['name' => $labels[$i], 'slug' => $slug]);
            }
            $slot = now()->startOfDay()->addDay();
            for ($i = 0; $i < 15; $i++) {
                $j = $i % 3;
                if ($j === 2) {
                    while (! $slot->isWeekend()) {
                        $slot->addDay();
                    }
                }
                $start = $slot->copy()->setTime([15, 18, 9][$j], [15, 0, 0][$j]);
                $end = $j === 1 ? $start->copy()->addDay()->setTime(7, 30) : $start->copy()->setTime(18, 30);
                $item = $users[0]->items()->create(['category_id' => $cats[$j]->id, 'title' => $labels[$j].' звільнення · '.$start->format('d.m'),
                    'description' => ['Вихід після занять. Перевірте час повернення й доступність місць перед поданням заявки.', 'Повернення наступного ранку. Перед записом перевірте обидві календарні дати.', 'Вихід на один день без ночівлі. Після скасування місце знову стає доступним.'][$j],
                    'starts_at' => $start, 'ends_at' => $end, 'capacity' => $i === 2 ? 2 : ($i % 3 + 2) * 4, 'status' => $i < 12 ? 'published' : ($i < 14 ? 'draft' : 'archived')]);
                foreach ([1, 2] as $u) {
                    if ($i < 6) {
                        Application::create(['user_id' => $users[$u]->id, 'item_id' => $item->id, 'status' => $i === 5 ? 'cancelled' : 'active']);
                    }
                }
                $slot->addDay();
            }
        });
    }
}
