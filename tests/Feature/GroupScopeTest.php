<?php

namespace Tests\Feature;

use App\Models\Register;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GroupScopeTest extends TestCase
{
    use RefreshDatabase;

    private array $state;

    private string $day = '2026-12-16';

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertTrue(app()->environment('testing'));
        config(['portal.private' => true, 'portal.mail' => 'test-owner@example.test']);
        $email = 'leader@example.test';
        Register::create(['id' => 'accounts', 'payload' => json_encode([$email => ['role' => 'С-53', 'gen' => 'test']])]);
        $this->state = ['rev' => 'one', 'data' => ['people' => [], 'events' => [], 'lessons' => [$this->day => []], 'slots' => [$this->day => []]]];
        for ($i = 0; $i < 5; $i++) {
            $g = 'С-'.(51 + $i);
            $this->state['data']['people'][] = ['group' => $g, 'name' => 'Example'.$i];
            $this->state['data']['events'][] = ['id' => $i, 'status' => 'Зв', 'note' => '', 'start' => $this->day, 'end' => $this->day];
            $this->state['data']['lessons'][$this->day][$g] = [['num' => 1, 'count' => 1, 'building' => '12 НК', 'room' => '111']];
            $this->state['data']['slots'][$this->day][] = 'Example'.$i;
        }
        Register::create(['id' => 'course', 'payload' => json_encode($this->state)]);
        $this->withSession(['user_email' => $email, 'user_gen' => 'test'])->withHeaders(['X-Roz' => '1', 'Origin' => rtrim(url('/'), '/')]);
    }

    private function stored()
    {
        return json_decode(Register::findOrFail('course')->payload, true);
    }

    public function test_commander_can_edit_own_group()
    {
        $s = $this->state;
        $s['data']['events'][2]['note'] = 'updated';
        $s['data']['lessons'][$this->day]['С-53'][0]['room'] = '222';
        $s['data']['slots'][$this->day][2] = '';
        $this->getJson('/api/state')->assertOk();
        $this->postJson('/api/state', $s)->assertOk();
        $this->assertSame($s['data'], $this->stored()['data']);
        $this->postJson('/api/state', $s)->assertStatus(409);
    }

    public function test_all_four_other_groups_are_read_only_even_in_mixed_batches()
    {
        foreach ([0, 1, 3, 4] as $i) {
            $g = 'С-'.(51 + $i);
            $s = $this->state;
            $s['data']['events'][2]['status'] = 'В';
            $bad = $s;
            $bad['data']['events'][$i]['note'] = '0';
            $this->postJson('/api/state', $bad)->assertForbidden()->assertJsonPath('error', 'Інша група.');
            $bad = $s;
            array_splice($bad['data']['events'], $i, 1);
            $this->postJson('/api/state', $bad)->assertForbidden();
            $bad = $s;
            $bad['data']['lessons'][$this->day][$g][0]['room'] = '112';
            $this->postJson('/api/state', $bad)->assertForbidden();
            $bad = $s;
            $bad['data']['slots'][$this->day][$i] = '';
            $this->postJson('/api/state', $bad)->assertForbidden();
            $bad = $s;
            $bad['data']['people'][$i]['group'] = 'С-53';
            $this->postJson('/api/state', $bad)->assertForbidden();
            $this->assertSame($this->state, $this->stored());
        }
    }

    public function test_commander_cannot_manage_access()
    {
        $this->getJson('/api/users')->assertForbidden();
        $this->postJson('/api/users', ['role' => 'owner'])->assertForbidden();
    }
}
