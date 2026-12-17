<?php

use App\Models\Register;
use Illuminate\Encryption\Encrypter;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\Process\Process;

function courseCipher(string $pass, string $salt): Encrypter
{
    if (mb_strlen($pass) < 16) {
        throw new RuntimeException('Потрібно не менше 16 символів.');
    }

    return new Encrypter(hash_pbkdf2('sha256', $pass, $salt, 600000, 32, true), 'aes-256-cbc');
}
Artisan::command('course:pack', function () {
    $state = Register::findOrFail('course')->payload;
    $salt = random_bytes(16);
    $key = $this->secret('Окрема фраза перенесення, щонайменше 16 символів');
    if ($key !== $this->secret('Повторіть фразу')) {
        return 1;
    }
    $blob = bin2hex($salt).courseCipher($key, $salt)->encryptString($state);
    $file = storage_path('app/course-'.date('Ymd-His').'.sealed');
    $stream = fopen($file, 'xb');
    if (! $stream || fwrite($stream, $blob) !== strlen($blob)) {
        throw new RuntimeException('Помилка запису.');
    }
    fclose($stream);
    $this->info($file);
})->purpose('Зашифрувати тільки відомість без користувачів та паролів');

Artisan::command('course:install {file}', function () {
    if (! config('portal.server') || Register::exists() || ! config('session.secure') || config('app.debug')
       || ! str_starts_with(config('app.url'), 'https://')) {
        throw new RuntimeException('Потрібен порожній сервер у режимі HTTPS.');
    }
    $file = $this->argument('file');
    $blob = file_get_contents($file);
    $state = courseCipher($this->secret('Фраза перенесення'), hex2bin(substr($blob, 0, 32)))->decryptString(substr($blob, 32));
    $data = json_decode($state, false, 512, JSON_THROW_ON_ERROR)->data;
    if (count($data->people) !== 124 || count(array_filter($data->people, fn ($p) => $p->female)) !== 23) {
        throw new RuntimeException('Перевірте склад.');
    }
    $report = new Process([config('portal.node'), base_path('scripts/report.cjs')]);
    $report->setInput(json_encode($data, JSON_THROW_ON_ERROR));
    $report->run();
    if (! $report->isSuccessful()) {
        throw new RuntimeException('Перевірте Node.js і формат відомості.');
    }
    $email = strtolower(trim((string) $this->ask('Пошта власника')));
    $pass = $this->secret('Новий пароль власника, від 16 символів');
    if (! filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($pass) < 16 || strlen($pass) > 72 || $pass !== $this->secret('Повторіть пароль')) {
        throw new RuntimeException('Перевірте пошту та пароль.');
    }
    $gen = bin2hex(random_bytes(16));
    $code = bin2hex(random_bytes(10));
    DB::transaction(function () use ($email, $gen, $code, $pass, $state) {
        Register::create(['id' => 'course', 'payload' => $state]);
        Register::create(['id' => 'accounts', 'payload' => json_encode([$email => ['role' => 'owner', 'email' => $email, 'gen' => $gen, 'hash' => Hash::make($pass)]], JSON_THROW_ON_ERROR)]);
        Register::create(['id' => 'devices', 'payload' => json_encode([hash('sha256', $code) => ['user' => $email, 'gen' => $gen, 'until' => time() + 900, 'type' => 'code']])]);
    });
    $this->info('Код першого входу на 15 хвилин — '.$code);
})->purpose('Підключити робочу відомість на новому сервері з одним власником');

Artisan::command('course:recover', function () {
    if (! config('portal.server')) {
        return 1;
    }
    $accounts = json_decode(Register::findOrFail('accounts')->payload, true);
    foreach ($accounts as $user) {
        if ($user['role'] === 'owner') {
            if (! Hash::check($this->secret('Пароль власника'), $user['hash'])) {
                return 1;
            }
            $code = bin2hex(random_bytes(10));
            $devices = Register::findOrFail('devices');
            $records = array_filter(json_decode($devices->payload, true), fn ($d) => $d['user'] !== $user['email']);
            $records[hash('sha256', $code)] = ['user' => $user['email'], 'gen' => $user['gen'], 'until' => time() + 900, 'type' => 'code'];
            $devices->update(['payload' => json_encode($records)]);
            $this->info('Старі пристрої власника відключено. Новий код на 15 хвилин — '.$code);

            return 0;
        }
    }

    return 1;
})->purpose('Скинути прив’язку браузерів власника після втрати доступу');
