<?php

$server = (bool) env('COURSE_SERVER', false);

return [
    'server' => $server,
    'mail' => $server ? '' : env('COURSE_MAIL', ''),
    'pin' => $server ? null : env('COURSE_PIN'),
    'node' => env('NODE_BINARY', 'node'),
    'private' => $server || (env('COURSE_MAIL') && env('COURSE_PIN') && is_file(storage_path('app/initial.json'))),
];
