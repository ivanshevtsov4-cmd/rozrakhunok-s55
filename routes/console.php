<?php

use App\Models\Register;
use Illuminate\Support\Facades\Artisan;
use Symfony\Component\Process\Process;

require_once __DIR__.'/transfer.php';

Artisan::command('course:demo', function () {
    $initial = storage_path('app/initial.json');
    if (config('portal.private') || file_exists($initial) || file_exists(storage_path('app/accounts.json')) || file_exists(storage_path('app/course.json')) || Register::exists()) {
        $this->error('Потрібна порожня інсталяція. Наявні записи залишено без змін.');

        return 1;
    }
    $mail = strtolower(trim((string) $this->ask('Пошта власника демонстраційного курсу')));
    $password = (string) $this->secret('Новий пароль, щонайменше 14 символів');
    if (! filter_var($mail, FILTER_VALIDATE_EMAIL) || preg_match('/[^\w.@+-]/', $mail) || mb_strlen($password) < 14) {
        $this->error('Перевірте пошту і довжину пароля.');

        return 1;
    }
    $process = new Process([config('portal.node'), base_path('scripts/demo.cjs')]);
    $process->mustRun();
    $data = json_decode($process->getOutput(), false, 512, JSON_THROW_ON_ERROR);
    if (count($data->people) !== 124) {
        return 1;
    }
    $salt = bin2hex(random_bytes(24));
    $pin = $salt.':'.hash_pbkdf2('sha256', $password, $salt, 90000, 64);
    $env = base_path('.env');
    if (! is_file($env) || preg_match('/^\s*COURSE_(PIN|MAIL)=/m', file_get_contents($env))) {
        $this->error('Перевірте .env. Файл має існувати без COURSE_MAIL та COURSE_PIN.');

        return 1;
    }
    $file = fopen($initial, 'x');
    if (! $file) {
        return 1;
    }
    fwrite($file, $process->getOutput());
    fclose($file);
    file_put_contents($env, "\nCOURSE_MAIL=".$mail."\nCOURSE_PIN=".$pin."\n", FILE_APPEND | LOCK_EX);
    $this->info('Створено навчальний приклад. Виконайте php artisan config:clear та відкрийте /course як власник.');

    return 0;
})->purpose('Створити окремий демонстраційний курс без персональних даних');
