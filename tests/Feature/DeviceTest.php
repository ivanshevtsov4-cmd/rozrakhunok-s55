<?php
namespace Tests\Feature;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
class DeviceTest extends TestCase {
 use RefreshDatabase;
 public function test_browser_enrollment_and_revocation():void{
  $mail='test@example.test';
  $local='http://rozrakhunok-plus.localhost';
  $public='http://127.0.0.1:8725';
  $payload=['email'=>$mail,'password'=>'test-pass'];
  config(['portal.private'=>true,'portal.mail'=>$mail,'portal.pin'=>'salt:'.hash_pbkdf2('sha256','test-pass','salt',90000,64)]);
  $this->withHeaders(['Origin'=>$local,'X-Roz'=>'1'])->withSession(['user_email'=>$mail,'user_gen'=>'owner-1']);
  $code=$this->postJson($local.'/api/device',['email'=>$mail])->assertOk()->json('code');
  $this->withHeaders(['Origin'=>$public,'X-Roz-External'=>'1']);
  $this->getJson($public.'/api/state')->assertUnauthorized();
  $this->postJson($public.'/api/login',$payload)->assertForbidden();
  $payload['code']=$code;
  $login=$this->postJson($public.'/api/login',$payload)->assertOk()->assertCookie('__Host-rozbrowser');
  $this->postJson($public.'/api/login',$payload)->assertForbidden();
  $this->withCredentials()->withCookie('__Host-rozbrowser',$login->getCookie('__Host-rozbrowser')->getValue());
  $this->postJson($public.'/api/login',array_diff_key($payload,['code'=>true]))->assertOk();
  $this->postJson($public.'/api/device',['email'=>$mail])->assertForbidden();
  $this->withHeaders(['Origin'=>$local,'X-Roz-External'=>'0'])->postJson($local.'/api/device',['email'=>$mail,'revoke'=>true])->assertOk();
  $this->withHeaders(['Origin'=>$public,'X-Roz-External'=>'1'])->getJson($public.'/api/state')->assertUnauthorized();
 }
}
