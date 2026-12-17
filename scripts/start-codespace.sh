#!/bin/sh
set -eu
test -f .env
test -f vendor/autoload.php
cd public
nohup php -S 127.0.0.1:8855 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php > ../storage/logs/demo.log 2>&1 </dev/null &
