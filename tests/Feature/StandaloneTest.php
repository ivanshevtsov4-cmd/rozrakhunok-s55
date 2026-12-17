<?php

namespace Tests\Feature;

use App\Models\Register;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StandaloneTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_add_a_second_browser_without_creating_other_users()
    {
        $base = 'https://course.example.test';
        config(['portal.server' => true, 'portal.private' => true, 'portal.mail' => '', 'app.url' => $base, 'app.debug' => false, 'session.secure' => true]);
        $mail = 'owner@example.test';
        $password = bin2hex(random_bytes(15));
        $code = bin2hex(random_bytes(10));
        Register::create(['id' => 'accounts', 'payload' => json_encode([$mail => ['email' => $mail, 'hash' => Hash::make($password), 'gen' => 'test', 'role' => 'owner']])]);
        Register::create(['id' => 'devices', 'payload' => json_encode([hash('sha256', $code) => ['type' => 'code', 'user' => $mail, 'gen' => 'test', 'until' => time() + 900]])]);
        $this->withHeaders(['Origin' => $base, 'X-Roz' => '1', 'X-Roz-External' => '0']);
        $this->getJson($base.'/api/session')->assertOk()->assertJsonPath('external', true);
        $credentials = ['email' => $mail, 'password' => $password];
        $this->postJson($base.'/api/login', $credentials)->assertForbidden();
        $login = $this->postJson($base.'/api/login', $credentials + ['code' => $code])->assertOk()->assertJsonPath('role', 'owner');
        $this->withCredentials()->withCookie('__Host-rozbrowser', $login->getCookie('__Host-rozbrowser')->getValue());
        $this->getJson($base.'/api/users')->assertExactJson([]);
        $second = $this->postJson($base.'/api/device', ['email' => $mail])->assertOk()->json('code');
        $this->withCookie('__Host-rozbrowser', 'fresh');
        $this->postJson($base.'/api/login', $credentials + ['code' => $code])->assertForbidden();
        $this->postJson($base.'/api/login', $credentials + ['code' => $second])->assertOk()->assertJsonPath('role', 'owner');
        $this->getJson('http://course.example.test/api/session')->assertForbidden();
    }
}
