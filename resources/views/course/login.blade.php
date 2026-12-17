<div class="loginScene">
    <div class="welcomeArt">
        <div class="mini">С5 &nbsp; / &nbsp; Особовий склад</div>
        <h2>Кожна група.<br><span>Єдиний розрахунок.</span></h2>
        <p>Відомість, наряди й звільнення на одному екрані.</p>
        <img src="{{ asset('orbit.svg') }}" alt="">
    </div>
    <form class="panel signcard" id="loginForm">
        <div class="brand"><span class="logomark">%%logo%%</span>Розрахунок<b>+</b></div>
        <h1>Вхід до курсу С5</h1>
        <div class="stack">
            <label>Електронна пошта<input id="mail" type="email" required autocomplete="username"></label>
            <label>Пароль або PIN<input id="pass" type="password" required autocomplete="current-password" maxlength="100"></label>
            <button class="main" type="submit">Увійти</button>
            <small>Введіть пошту, яку зареєстрував власник курсу, і свій пароль.</small>
            <div id="authErr" role="alert" class="err"></div>
            @unless(config('portal.server'))
                <a href="{{ route('home') }}">Повернутися на портал</a>
            @endunless
        </div>
    </form>
</div>
