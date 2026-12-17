<?php
// Only for a new copy with an empty database. Credentials are generated locally.
chdir(__DIR__);
if (file_exists('.env') || file_exists('database/database.sqlite') || !is_file('vendor/autoload.php')) {
    fwrite(STDERR, "Use a clean copy with Composer dependencies installed.\n");
    exit(1);
}
$secret = fn() => bin2hex(random_bytes(10));
$admin = $secret();
$user = $secret();
$owner = $secret();
$salt = $secret();
$pin = $salt.':'.hash_pbkdf2('sha256', $owner, $salt, 90000, 64);
$env = str_replace("APP_KEY=", "APP_KEY=base64:".base64_encode(random_bytes(32)), file_get_contents('.env.example'));
file_put_contents('.env', $env."DEMO_ADMIN_PASSWORD=$admin\nDEMO_PASSWORD=$user\nCOURSE_MAIL=owner@example.test\nCOURSE_PIN=$pin\n");
touch('database/database.sqlite');
passthru('node scripts/demo.cjs > storage/app/initial.json', $code);
if ($code || count(json_decode(file_get_contents('storage/app/initial.json'))->people) !== 124) exit(1);
passthru(escapeshellarg(PHP_BINARY).' artisan migrate --seed --force', $code);
if ($code) exit($code);
file_put_contents('storage/app/demo.local', "Portal /login\nadmin@example.test  $admin\nuser1@example.test  $user\nuser2@example.test  $user\nCourse /course\nowner@example.test  $owner\n");
echo "Demo only. See storage/app/demo.local for generated credentials.\n";
