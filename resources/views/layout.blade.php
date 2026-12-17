<!DOCTYPE html>
<html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>@yield('title') · Розрахунок+</title>
@vite(['resources/css/app.css','resources/js/app.js'])
</head><body class="min-h-screen bg-slate-50 text-slate-900 antialiased">
<header class="bg-white border-b border-slate-200"><div class="wrap flex flex-wrap items-center gap-x-7 gap-y-3 py-5">
<a class="brand" href="/">Розрахунок<span>+</span></a>
<nav class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium" aria-label="Головна навігація">
<a href="/">Головна</a><a href="/items">Каталог</a>
@auth
<a href="/account">Мої заявки</a>
@if(auth()->user()->role==='admin')<a href="/admin">Керування</a>@endif
@endauth
@if(config('portal.private'))<a href="/course">Відомість С5</a>@endif
</nav><div class="ml-auto flex items-center gap-4 text-sm">
@guest <a href="/login">Увійти</a><a href="/register" class="btn">Реєстрація</a>
@else <form action="/logout" method="post">@csrf<button>Вийти</button></form>@endguest
</div></div></header>
<main class="wrap py-8 sm:py-11">
@if(request()->is('admin*'))<div class="flex gap-5 flex-wrap text-sm mb-6 font-semibold text-blue-800"><a href="/admin">Користувачі</a><a href="/admin/items">Періоди</a><a href="/admin/statistics">Статистика</a></div>@endif
@if(session('ok')) <p role="status" class="notice">{{session('ok')}}</p>@endif
@if($errors->any())<section class="notice errors" role="alert"><strong>Перевірте дані</strong>@foreach($errors->all() as $error)<p>{{$error}}</p>@endforeach</section>@endif
@yield('content')
</main>
<footer class="wrap py-6 text-sm text-slate-600 border-t border-slate-200">Навчальний портал С5. Час за Києвом. Заявка не є дозволом на вихід.</footer>
</body></html>
