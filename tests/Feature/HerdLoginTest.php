<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HerdLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_commander_password_is_scoped_to_course_and_does_not_grant_portal_admin(): void
    {
        $base = 'http://rozrakhunok-plus.test';
        $email = 'commander@example.test';
        $password = bin2hex(random_bytes(16));
        config(['portal.server' => false, 'portal.private' => true, 'portal.mail' => 'owner@example.test']);
        \App\Models\Register::create(['id' => 'accounts', 'payload' => json_encode([
            $email => ['role' => 'С-53', 'gen' => 'test', 'hash' => bcrypt($password)],
        ])]);
        $credentials = compact('email', 'password');
        $this->post($base.'/login', $credentials + ['destination' => 'portal'])
            ->assertSessionHasErrors('email')->assertSessionMissing('user_email');
        $this->post($base.'/login', $credentials + ['destination' => 'course'])
            ->assertRedirect($base.'/course');
        $this->withHeader('X-Roz', '1')->getJson($base.'/api/session')->assertJsonPath('role', 'С-53');
        $this->assertGuest();
        $this->get($base.'/admin')->assertRedirect($base.'/login');
    }

    public function test_herd_pin_opens_course_without_signing_into_portal(): void
    {
        $base = 'http://rozrakhunok-plus.test';
        $email = 'owner@example.test';
        $pin = (string) random_int(1000, 9999);
        config(['portal.server' => false, 'portal.private' => true, 'portal.mail' => $email,
            'portal.pin' => 'salt:'.hash_pbkdf2('sha256', $pin, 'salt', 90000, 64)]);
        $this->get($base.'/login')->assertOk()->assertSee('PIN С5');
        $this->post($base.'/login', ['email' => $email, 'password' => '0000'])
            ->assertSessionHasErrors('email')->assertSessionMissing('user_email');
        $this->post($base.'/login', ['email' => strtoupper($email), 'password' => $pin])
            ->assertRedirect($base.'/course')->assertSessionHas('user_email', $email);
        $this->assertGuest();
        $this->withHeader('X-Roz', '1')->getJson($base.'/api/session')->assertJsonPath('role', 'owner');
    }
}
