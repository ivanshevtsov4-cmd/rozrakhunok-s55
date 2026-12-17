<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AccountController extends Controller
{
    public function create(Request $r)
    {
        $r->merge(['email' => strtolower((string) $r->email)]);
        $data = $r->validate(['name' => 'required|string|min:2|max:100', 'email' => 'required|email|max:190|unique:users', 'password' => 'required|string|min:10|max:72|confirmed'], ['name.*' => 'Введіть ім’я (2–100 символів).', 'email.*' => 'Перевірте формат пошти або увійдіть в наявний акаунт.', 'password.*' => 'Паролі мають збігатися й містити від 10 до 72 символів.']);
        $user = User::create($data);
        Auth::login($user);
        $r->session()->regenerate();

        return redirect()->route('account')->with('ok', 'Обліковий запис створено.');
    }

    public function login(Request $r, RegisterController $course)
    {
        $login = $r->validate(['email' => 'required|email', 'password' => 'required|string'], ['email.*' => 'Вкажіть електронну пошту.', 'password.*' => 'Введіть пароль.']);
        $login['email'] = strtolower(trim($login['email']));
        $destination = $r->input('destination', 'auto');
        if (config('portal.private') && $r->getHost() === 'rozrakhunok-plus.test'
            && ($destination === 'course' || ($destination === 'auto' && preg_match('/^\d{4}$/D', $login['password'])))) {
            return $course->loginFromPortal($r);
        }
        if (! Auth::attempt($login)) {
            return back()->withErrors(['email' => 'Перевірте пошту та пароль.'])->onlyInput('email', 'destination');
        }
        $r->session()->regenerate();

        return redirect()->intended($r->user()->role === 'admin' ? '/admin' : '/account');
    }

    public function show(Request $r)
    {
        return view('account', ['rows' => $r->user()->applications()->with('item')->latest('updated_at')->get()]);
    }

    public function logout(Request $r)
    {
        Auth::logout();
        $r->session()->invalidate();
        $r->session()->regenerateToken();

        return redirect('/');
    }
}
