<?php

namespace App\Http\Controllers;

use App\Models\Register;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use stdClass;
use Symfony\Component\Process\Process;

class RegisterController extends Controller
{
    public function handle(Request $request, string $action)
    {
        abort_unless(config('portal.private'), 404);
        $server = config('portal.server');
        if ($server) {
            abort_unless($request->isSecure() && $request->getSchemeAndHttpHost() === rtrim(config('app.url'), '/')
                && ! config('app.debug') && config('session.secure'), 403);
        }
        $post = $request->isMethod('POST');
        abort_unless($request->header('X-Roz') === '1' && (! $post || ($request->isJson() && $request->header('Origin') === $request->getSchemeAndHttpHost())), 403);
        abort_if(strlen($request->getContent()) > 1500000, 413);

        return $this->processCourseRequest($request, $action, $server, $post);
    }

    // The local Blade login form is protected by Laravel's web CSRF middleware.
    public function loginFromPortal(Request $request)
    {
        abort_unless(config('portal.private') && !config('portal.server')
            && in_array($request->ip(), ['127.0.0.1', '::1'], true)
            && $request->getHost() === 'rozrakhunok-plus.test'
            && $request->isMethod('POST'), 403);

        $response = $this->processCourseRequest($request, 'login', false, true);
        if ($response->isSuccessful()) {
            $request->session()->forget('url.intended');
            return redirect()->route('course');
        }

        return back()->withErrors(['email' => $response->getData(true)['error'] ?? 'Не вдалося увійти до С5.'])
            ->onlyInput('email', 'destination');
    }

    private function processCourseRequest(Request $request, string $action, bool $server, bool $post)
    {
        $send = fn ($v, $n = 200) => response()->json($v, $n)->header('Cache-Control', 'no-store');
        $fail = fn ($s, $n = 403) => $send(['error' => $s], $n);
        $lock = fopen(storage_path('app/course.lock'), 'c+');
        if (! $lock || ! flock($lock, LOCK_EX)) {
            return $fail('Сховище недоступне.', 503);
        }
        try {
            $file = 'course';
            $accounts = 'accounts';
            $load = fn ($key) => Register::find($key)?->payload ?? (! $server && is_file(storage_path("app/$key.json")) ? file_get_contents(storage_path("app/$key.json")) : null);
            $users = json_decode($load($accounts) ?? '[]', true, 512, JSON_THROW_ON_ERROR);
            $mail = strtolower(config('portal.mail'));
            if ($server) {
                $mail = array_search('owner', array_map(fn ($u) => $u['role'], $users), true);
                if (! $mail) {
                    return $fail('Потрібне початкове налаштування сервера.', 503);
                }
            } elseif ($mail !== '') {
                $users[$mail] = ['email' => $mail, 'role' => 'owner', 'gen' => 'owner-1'];
            }
            $save = fn ($key, $data) => Register::updateOrCreate(['id' => $key], ['payload' => json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
            $email = session('user_email', '');
            $actor = $users[$email] ?? null;
            if (! $actor || $actor['gen'] !== session('user_gen')) {
                $actor = null;
            }
            $role = $actor['role'] ?? '';
            $external = $server || $request->header('X-Roz-External') === '1';
            $devices = json_decode($load('devices') ?? '{}', true, 512, JSON_THROW_ON_ERROR);
            $deviceId = hash('sha256', (string) $request->cookie('__Host-rozbrowser', ''));
            $validFor = function ($name) use ($deviceId, $devices, $users) {
                $d = $devices[$deviceId] ?? null;

                return $d && $d['type'] === 'browser' && $d['until'] > time()
                    && $d['user'] === $name && $d['gen'] === ($users[$name]['gen'] ?? null);
            };
            if ($external && ! $validFor($email)) {
                $actor = null;
                $role = '';
            }
            if ($action === 'device') {
                if (! $post || $role !== 'owner' || (! $server && ($external || $request->getHost() !== 'rozrakhunok-plus.localhost'))) {
                    return $fail('Тільки для власника на ПК.');
                }
                $name = strtolower(trim((string) $request->input('email')));
                if (! isset($users[$name])) {
                    return $fail('Перевірте пошту.', 422);
                }
                $revoke = $request->boolean('revoke');
                $devices = array_filter($devices, fn ($d) => $d['until'] > time()
                    && ($d['user'] !== $name || (! $revoke && $d['type'] === 'browser')));
                $code = '';
                if (! $revoke) {
                    $code = bin2hex(random_bytes(10));
                    $devices[hash('sha256', $code)] = ['user' => $name, 'type' => 'code', 'gen' => $users[$name]['gen'], 'until' => time() + 900];
                }
                $save('devices', $devices);

                return $send(['code' => $code]);
            }
            if ($action === 'session') {
                return $send(['role' => $role, 'email' => $role ? $email : '', 'platform' => false, 'server' => $server, 'external' => $external, 'known' => $external && $validFor($devices[$deviceId]['user'] ?? '')]);
            }
            if ($action === 'login' && $post) {
                $login = strtolower(trim((string) $request->input('email')));
                $pair = $external && ! $validFor($login);
                if ($pair) {
                    $id = hash('sha256', strtolower(trim((string) $request->input('code'))));
                    $ticket = $devices[$id] ?? null;
                    if (! $ticket || $ticket['type'] !== 'code' || $ticket['until'] <= time()
                        || $ticket['user'] !== $login || $ticket['gen'] !== ($users[$login]['gen'] ?? null)) {
                        return $fail('Потрібен чинний одноразовий код для цієї пошти.', 403);
                    }
                }
                $key = 'course-login-'.hash('sha256', $login);
                if (RateLimiter::tooManyAttempts($key, 5)) {
                    return $fail('Повторіть за 15 хвилин.', 429);
                }
                RateLimiter::hit($key, 900);
                $pass = (string) $request->input('password');
                $entry = $users[$login] ?? null;
                if (! $server && $login === $mail && $login !== '') {
                    [$salt,$hash] = explode(':', config('portal.pin'));
                    $ok = hash_equals($hash, hash_pbkdf2('sha256', $pass, $salt, 90000, 64));
                } else {
                    $ok = $entry && Hash::check($pass, $entry['hash']);
                }
                if (! $ok) {
                    return $fail('Перевірте пошту й пароль.', 401);
                }
                RateLimiter::clear($key);
                $request->session()->regenerate();
                session(['user_email' => $login, 'user_gen' => $entry['gen']]);

                $response = $send(['role' => $entry['role']]);
                if ($pair) {
                    unset($devices[$id]);
                    $token = bin2hex(random_bytes(32));
                    $devices[hash('sha256', $token)] = ['user' => $login, 'type' => 'browser', 'gen' => $entry['gen'], 'until' => time() + 90 * 86400];
                    $save('devices', $devices);
                    $response->cookie('__Host-rozbrowser', $token, 90 * 1440, '/', null, true, true, false, 'strict');
                }

                return $response;
            }
            if ($action === 'logout' && $post) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return $send([]);
            }
            if (! $role) {
                return $fail('Потрібен вхід.', 401);
            }
            if ($role === 'reports') {
                if ($action !== 'reports' || $post) {
                    return $fail('Лише розрахунки.');
                }
                $raw = $load($file);
                if (! $raw) {
                    return $fail('Власник має відкрити відомість.', 409);
                }
                $process = new Process([config('portal.node'), base_path('scripts/report.cjs')]);
                $process->setInput(json_encode(json_decode($raw)->data, JSON_THROW_ON_ERROR));
                $process->setTimeout(10);
                $process->run();
                if (! $process->isSuccessful()) {
                    return $fail('Звіт недоступний.', 503);
                }

                return $send(json_decode($process->getOutput(), true, 512, JSON_THROW_ON_ERROR));
            }
            if ($action === 'users') {
                if ($role !== 'owner') {
                    return $fail('Немає прав.');
                }
                unset($users[$mail]);
                if ($post) {
                    $user = strtolower(trim((string) $request->input('email')));
                    if (! filter_var($user, FILTER_VALIDATE_EMAIL) || $user === $mail) {
                        return $fail('Перевірте адресу.', 422);
                    }
                    if ($request->boolean('remove')) {
                        unset($users[$user]);
                    } else {
                        $rights = (string) $request->input('role');
                        $password = (string) $request->input('password');
                        if (! preg_match('/^(reports|viewer|С-5[1-5])$/uD', $rights)) {
                            return $fail('Перевірте роль.', 422);
                        }
                        if (! isset($users[$user]) || $password !== '' || ($users[$user]['role'] === 'reports' && $rights !== 'reports')) {
                            if ((mb_strlen($password) < 10 && ! (app()->environment('local') && preg_match('/^\d{4}$/D', $password))) || strlen($password) > 72) {
                                return $fail('Потрібно від 10 символів до 72 байтів.', 422);
                            }
                            $users[$user]['hash'] = Hash::make($password);
                        }
                        $users[$user] = ['email' => $user, 'role' => $rights, 'hash' => $users[$user]['hash'], 'gen' => bin2hex(random_bytes(16))];
                    }
                    $save($accounts, $users);
                }

                return $send(array_values(array_map(fn ($u) => ['email' => $u['email'], 'role' => $u['role']], $users)));
            }
            if ($action !== 'state') {
                return $fail('Недоступно.', 404);
            }
            $state = $load($file) ? json_decode($load($file), false, 512, JSON_THROW_ON_ERROR) : (object) ['data' => json_decode(file_get_contents(storage_path('app/initial.json'))), 'rev' => ''];
            if (! $post) {
                if ($state->rev === '' && $role !== 'owner') {
                    return $fail('Власник має відкрити відомість.', 409);
                }
                if ($state->rev && $request->header('If-None-Match') === '"'.$state->rev.'"') {
                    return response('', 304);
                }

                return $send($state);
            }
            if ($role !== 'owner' && ! preg_match('/^С-5[1-5]$/uD', $role)) {
                return $fail('Лише перегляд.');
            }
            $in = json_decode($request->getContent());
            if (($in->rev ?? null) !== $state->rev) {
                return $fail('Відомість змінилася. Оновіть сторінку.', 409);
            }
            $new = $in->data ?? null;
            $db = $state->data;
            if (! is_array($new->events ?? null) || ! is_object($new->lessons ?? null)) {
                return $fail('Перевірте відомість.', 422);
            }
            if ($role === 'owner') {
                if (count($new->people) !== 124 || count(array_filter($new->people, fn ($p) => $p->female)) !== 23) {
                    return $fail('За списком має бути 124/23.', 422);
                }
                $db = $new;
            } else {
                $own = fn ($id) => is_int($id) && ($db->people[$id]->group ?? null) === $role;
                $other = fn ($list) => array_values(array_filter($list, fn ($e) => ! $own($e->id)));
                $same = fn ($a, $b) => json_encode($a, JSON_THROW_ON_ERROR) === json_encode($b, JSON_THROW_ON_ERROR);
                if (! is_object($new->slots ?? null) || ! $same($new->people ?? null, $db->people)) {
                    return $fail('Список змінює лише власник.');
                }
                foreach ($new->events as $e) {
                    if (! is_object($e) || ! is_int($e->id ?? null) || ! isset($db->people[$e->id])) {
                        return $fail('Невідомий запис.', 422);
                    }
                }
                if (! $same($other($new->events), $other($db->events))) {
                    return $fail('Інша група.');
                }
                foreach ($new->events as $e) {
                    if ($own($e->id) && (! in_array($e->status, ['Зв', 'Л/р', 'Ш', 'В', 'Вд', 'В/н'], true) || ! is_string($e->note) || ! preg_match('/^20\d\d-\d\d-\d\d$/D', $e->start) || ! preg_match('/^20\d\d-\d\d-\d\d$/D', $e->end))) {
                        return $fail('Невірна позначка.');
                    }
                }
                $db->events = $new->events;
                foreach ($new->lessons as $d => $groups) {
                    if (! preg_match('/^20\d\d-\d\d-\d\d$/D', $d)) {
                        return $fail('Перевірте дату.');
                    }
                    foreach ($groups as $g => $rows) {
                        if ($g !== $role) {
                            if (! $same($db->lessons->$d->$g ?? null, $rows)) {
                                return $fail('Інша група.');
                            }

                            continue;
                        }
                        if ($same($db->lessons->$d->$g ?? null, $rows)) {
                            continue;
                        }
                        if (! is_array($rows) || count($rows) > 8) {
                            return $fail('Перевірте пари.');
                        }
                        foreach ($rows as $r) {
                            if (! is_int($r->num) || $r->num < 1 || $r->num > 8 || ! is_string($r->room) || ! is_int($r->count) || $r->count < 0 || $r->count > count(array_filter($db->people, fn ($p) => $p->group === $role)) || ! preg_match('/^(\d{1,3} НК|ФВ|СР)$/uD', $r->building)) {
                                return $fail('Перевірте аудиторію.');
                            }
                        }
                        $db->lessons->$d ??= new stdClass;
                        $db->lessons->$d->$g = $rows;
                    }
                }
                $names = array_map(fn ($p) => $p->name, array_filter($db->people, fn ($p) => $p->group === $role));
                foreach ($new->slots as $d => $row) {
                    if (! preg_match('/^20\d\d-\d\d-\d\d$/D', $d) || ! is_array($row) || count($row) > 10) {
                        return $fail('Невірна зміна.');
                    }
                    $old = $db->slots->$d ?? [];
                    if ($row === $old) {
                        continue;
                    }
                    if (! array_is_list($row) || count(array_filter($row, 'is_string')) !== count($row)) {
                        return $fail('Невірна зміна.', 422);
                    }
                    for ($i = 0; $i < 10; $i++) {
                        if (($old[$i] ?? '') !== ($row[$i] ?? '')) {
                            foreach ([$old[$i] ?? '', $row[$i] ?? ''] as $name) {
                                if ($name !== '' && ! in_array($name, $names, true)) {
                                    return $fail('Інша група.');
                                }
                            }
                        }
                    }
                    if (count(array_unique(array_filter($row))) !== count(array_filter($row))) {
                        return $fail('Дубль у зміні.');
                    }
                    $db->slots->$d = $row;
                }
            }
            $rev = bin2hex(random_bytes(12));
            $save($file, ['data' => $db, 'rev' => $rev]);

            return $send(['rev' => $rev]);
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}
