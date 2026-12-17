# Перевірка проєкту
З чистої папки після composer install і php prepare.php виконайте команди у терміналі

    php vendor/bin/phpunit
    node tests/commander.cjs
    node tests/quick.cjs

Тести використовують SQLite у пам’яті. Не замінюйте підключення на робочу базу.
