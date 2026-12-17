<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    public function createApplication()
    {
        $app = parent::createApplication();
        $driver = $app['config']['database.default'];
        $db = $app['config']["database.connections.$driver.database"];
        if (! $app->environment('testing') || ! (($driver === 'sqlite' && $db === ':memory:') || ($driver === 'mysql' && $db === 'roz_test'))) {
            throw new \RuntimeException('Виберіть окрему тестову базу roz_test або SQLite :memory:.');
        }

        return $app;
    }
}
