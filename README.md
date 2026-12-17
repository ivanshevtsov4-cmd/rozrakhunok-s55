# Розрахунок+ для навчального курсу
Приватний навчальний репозиторій Laravel 12. Усі демонстраційні записи вигадані.

## GitHub Codespaces
На сторінці репозиторію виберіть Code, Codespaces, Create codespace on main. Після збирання контейнера відкрийте вкладку Ports і порт 8855. Залиште видимість Private. Облікові записи нової копії створює prepare.php у storage/app/demo.local. Не показуйте цей файл під час захисту. Після роботи зупиніть Codespace. Хмарний запуск потребує доступної квоти GitHub. Для повторного запуску з термінала у контейнері виконайте bash scripts/start-codespace.sh.

## Heroku
Procfile запускає міграції на етапі release і обслуговує каталог public. Потрібен окремий застосунок із PHP buildpack, HTTPS і порожньою PostgreSQL. Налаштування наведено в app.json. Установіть у Config Vars змінні з цього файла, зокрема APP_URL, унікальний APP_KEY та DATABASE_URL нової бази. Не записуйте ключі в репозиторій. Оберіть приватний репозиторій у Deploy, GitHub, main. Зовнішній режим призначено лише для порталу. Персональну відомість не завантажуйте. Зображення в локальному сховищі Heroku не переживають заміну dyno. Для постійного зберігання потрібне зовнішнє сховище. Платні ресурси в пакет не включено.

## Локальне розгортання
Розпакуйте в окрему локальну папку поза синхронізацією OneDrive. Потрібні PHP 8.5 з pdo_sqlite, mbstring, openssl і fileinfo, Composer 2 та Node.js. У PowerShell з папки проєкту виконайте послідовно

    composer install
    php prepare.php
    php artisan serve --host=127.0.0.1 --port=8855

Відкрийте http://127.0.0.1:8855/ . Підготовка запускається один раз на чистій копії. Вона створює SQLite, тестові записи та випадкові паролі в storage/app/demo.local. Доступ до /login мають admin@example.test та user1@example.test, до /course — owner@example.test. Після першого запуску повторюйте лише останню команду. Не публікуйте цю інсталяцію.
Готову збірку Vite включено. Для зміни стилів виконайте npm ci та npm run build. Тести запускаються командами php vendor/bin/phpunit, node tests/commander.cjs і node tests/quick.cjs. Для роботи з MariaDB створіть окрему порожню базу та налаштуйте з’єднання у .env, перш ніж запускати міграції на ній. Не підключайте навчальну копію до робочої бази.
У tools/defense є додаткова панель Flask для перевірки сайту Herd на цьому ПК. Вона не потрібна для запуску Laravel. В окремому Python 3.12 venv виконайте python -m pip install -r tools/defense/requirements.txt, потім python tools/defense/app.py. Адреса панелі http://127.0.0.1:5055/ . Вона перевіряє лише локальний домен rozrakhunok-plus.test.
