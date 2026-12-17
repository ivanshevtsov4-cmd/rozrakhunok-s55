@extends('layout')
@section('title',$register?'Реєстрація':'Вхід')
@section('content')
<form class="box stack max-w-md mx-auto" method="post" action="{{$register?'/register':'/login'}}">@csrf
@php($herdCourse = !$register && config('portal.private') && request()->getHost() === 'rozrakhunok-plus.test')
<h1>{{$register?'Реєстрація':($herdCourse?'Вхід у «Розрахунок+»':'Вхід до кабінету')}}</h1>
@if($herdCourse)
<label>Куди увійти
    <select name="destination">
        <option value="auto" @selected(old('destination','auto')==='auto')>Автоматично</option>
        <option value="course" @selected(old('destination')==='course')>Відомість С5</option>
        <option value="portal" @selected(old('destination')==='portal')>Кабінет заявок</option>
    </select>
</label>
<small>Чотири цифри відкривають вхід до С5. Якщо у вас довший пароль курсу, оберіть «Відомість С5».</small>
@endif
@if($register)<label>Ім’я<input required name="name" value="{{old('name')}}" autocomplete="name"></label>@endif
<label>Електронна пошта<input type="email" required name="email" value="{{old('email')}}" autocomplete="username"></label>
<label>{{$herdCourse?'Пароль або PIN С5':'Пароль'}}<input type="password" name="password" required autocomplete="{{$register?'new-password':'current-password'}}"></label>
@if($register)<label>Повторіть пароль<input type="password" name="password_confirmation" required autocomplete="new-password"></label><small>Від 10 до 72 символів</small>@endif
<button class="btn">{{$register?'Створити обліковий запис':'Увійти'}}</button>
@if($herdCourse)
<a class="link" href="{{ route('course') }}">Вхід до відомості С5 за паролем</a>
@endif
<a class="link" href="{{$register?'/login':'/register'}}">{{$register?'Уже є акаунт? Увійти':'Зареєструватися'}}</a>
</form>
@endsection
