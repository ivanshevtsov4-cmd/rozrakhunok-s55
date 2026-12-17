<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PortalTest extends TestCase
{
    use RefreshDatabase;

    private $admin;

    private $u;

    private $v;

    private $cat;

    private $item;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->u = User::factory()->create(['password' => 'example-password']);
        $this->v = User::factory()->create();
        $this->cat = Category::create(['name' => 'День', 'slug' => 'day']);
        $this->item = $this->admin->items()->create($this->values());
    }

    private function values($extra = [])
    {
        return array_merge(['title' => 'Період прикладу', 'description' => 'Навчальний приклад заявки на денний період.', 'starts_at' => now()->addDays(2)->format('Y-m-d\TH:i'), 'ends_at' => now()->addDays(3)->format('Y-m-d\TH:i'), 'capacity' => 2, 'category_id' => $this->cat->id, 'status' => 'published'], $extra);
    }

    private function submit($user)
    {
        return $this->actingAs($user)->post(route('apply', $this->item));
    }

    public function test_home()
    {
        $this->get('/')->assertOk()->assertSee($this->item->title);
    }

    public function test_catalog_only_published()
    {
        $this->admin->items()->create($this->values(['status' => 'draft', 'title' => 'Період чернетки']));
        $this->get('/items')->assertSee($this->item->title)->assertDontSee('Період чернетки');
        $this->get(route('details', $this->item))->assertOk()->assertSee('Залишилося місць');
    }

    public function test_search_and_dates()
    {
        $this->get('/items?q='.urlencode('прикладу'))->assertSee($this->item->title);
        $this->get('/items?from='.now()->addDays(3)->toDateString())->assertDontSee($this->item->title);
    }

    public function test_filter_and_pagination()
    {
        $other = Category::create(['name' => 'Вечір', 'slug' => 'night']);
        $this->get('/items?category='.$other->id)->assertDontSee($this->item->title);
        for ($i = 0; $i < 10; $i++) {
            $this->admin->items()->create($this->values());
        }
        $this->get('/items?category='.$this->cat->id)->assertViewHas('items', fn ($p) => $p->count() === 9 && str_contains($p->nextPageUrl(), 'category='));
    }

    public function test_registration_cannot_assign_admin()
    {
        $this->get('/register')->assertOk();
        $this->post('/register', ['name' => 'Тест', 'email' => 'new@example.test', 'password' => 'password-example', 'password_confirmation' => 'password-example', 'role' => 'admin'])->assertRedirect('/account');
        $user = User::whereEmail('new@example.test')->firstOrFail();
        $this->assertSame('user', $user->role);
        $this->assertTrue(Hash::check('password-example', $user->password));
    }

    public function test_login_and_logout()
    {
        $this->get('/login')->assertOk();
        $this->post('/login', ['email' => $this->u->email, 'password' => 'example-password'])->assertRedirect('/account');
        $this->get('/account')->assertOk();
        $this->post('/logout');
        $this->assertGuest();
    }

    public function test_application()
    {
        $this->submit($this->u)->assertRedirect('/account');
        $this->assertSame(1, $this->item->free);
        $this->get('/account')->assertSee($this->item->title);
    }

    public function test_no_duplicate()
    {
        $this->submit($this->u);
        $this->submit($this->u)->assertSessionHasErrors('period');
        $this->assertDatabaseCount('applications', 1);
    }

    public function test_cancel_and_reactivate()
    {
        $this->submit($this->u);
        $a = Application::first();
        $this->delete(route('cancel', $a))->assertRedirect('/account');
        $this->assertSame(2, $this->item->free);
        $this->submit($this->u);
        $this->assertSame('active', $a->fresh()->status);
        $this->assertDatabaseCount('applications', 1);
    }

    public function test_admin_pages()
    {
        $this->submit($this->u);
        $this->actingAs($this->admin);
        foreach (['/admin', '/admin/items', '/admin/items/create', route('admin.items.edit', $this->item), route('admin.requests', $this->item)] as $url) {
            $this->get($url)->assertOk();
        }
    }

    public function test_create_period()
    {
        $this->actingAs($this->admin)->post('/admin/items', $this->values(['title' => 'Новий період']))->assertRedirect('/admin/items');
        $this->assertDatabaseHas('items', ['title' => 'Новий період', 'created_by' => $this->admin->id]);
    }

    public function test_publish()
    {
        $this->item->update(['status' => 'draft']);
        $this->get(route('details', $this->item))->assertNotFound();
        $this->actingAs($this->admin)->put(route('admin.items.update', $this->item), $this->values())->assertRedirect('/admin/items');
        $this->assertSame('published', $this->item->fresh()->status);
    }

    public function test_invalid_input()
    {
        $this->actingAs($this->admin)->from('/admin/items/create')->post('/admin/items', $this->values(['title' => 'X', 'description' => 'X', 'capacity' => 10001, 'category_id' => 999999, 'starts_at' => '2001-01-01', 'ends_at' => '1999-01-01']))->assertSessionHasErrors(['title', 'description', 'capacity', 'category_id', 'starts_at', 'ends_at']);
        $this->get('/admin/items/create')->assertSee('Перевірте дані');
    }

    public function test_image_storage_and_replacement()
    {
        Storage::fake('local');
        $url = route('admin.items.update', $this->item);
        $this->actingAs($this->admin)->put($url, $this->values(['image' => UploadedFile::fake()->image('a.png')]))->assertSessionHasNoErrors();
        $path = $this->item->fresh()->image_path;
        Storage::disk('local')->assertExists($path);
        $this->get(route('cover', $this->item))->assertOk();
        $this->put($url, $this->values(['image' => UploadedFile::fake()->image('b.jpg')]))->assertSessionHasNoErrors();
        Storage::disk('local')->assertMissing($path);
        $this->put($url, $this->values(['image' => UploadedFile::fake()->image('too.png')->size(2049)]))->assertSessionHasErrors('image');
    }

    public function test_statistics()
    {
        $this->submit($this->u);
        $this->actingAs($this->admin)->get('/admin/statistics')->assertOk()->assertViewHas('numbers', fn ($n) => array_values($n) === [1, 1, 3, 1]);
    }

    public function test_forbidden()
    {
        $this->get('/admin')->assertRedirect('/login');
        $this->actingAs($this->u)->get('/admin')->assertForbidden();
        $this->post('/admin/items', $this->values())->assertForbidden();
    }

    public function test_capacity()
    {
        $this->item->update(['capacity' => 1]);
        $this->submit($this->u);
        $this->submit($this->v)->assertSessionHasErrors('period');
        $this->assertSame(0, $this->item->free);
    }

    public function test_missing()
    {
        $this->get('/items/999999')->assertNotFound();
    }

    public function test_private_application()
    {
        $this->submit($this->u);
        $this->actingAs($this->v)->get('/account')->assertDontSee($this->item->title);
        $this->delete(route('cancel', Application::first()))->assertForbidden();
    }

    public function test_delete_and_archive()
    {
        $this->submit($this->u);
        $this->delete(route('cancel', Application::first()));
        $this->actingAs($this->admin)->delete(route('admin.items.destroy', $this->item))->assertSessionHasErrors('period');
        $this->item->update(['status' => 'archived']);
        $this->submit($this->v)->assertSessionHasErrors('period');
        $empty = $this->admin->items()->create($this->values());
        $this->actingAs($this->admin)->delete(route('admin.items.destroy', $empty))->assertRedirect('/admin/items');
        $this->assertModelMissing($empty);
    }

    public function test_past_period()
    {
        $past = $this->values(['starts_at' => '2020-01-01T12:00', 'ends_at' => '2020-01-01T15:00']);
        $this->item->update($past);
        $this->submit($this->u)->assertSessionHasErrors('period');
        $this->actingAs($this->admin)->put(route('admin.items.update', $this->item), $past)->assertSessionHasNoErrors();
    }

    public function test_no_shrinking_below_active()
    {
        $this->submit($this->u);
        $this->submit($this->v);
        $this->actingAs($this->admin)->put(route('admin.items.update', $this->item), $this->values(['capacity' => 1]))->assertSessionHasErrors('capacity');
    }

    public function test_guest_cannot_apply()
    {
        $this->post(route('apply',$this->item))->assertRedirect('/login');
    }
}
