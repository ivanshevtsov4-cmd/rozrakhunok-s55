<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\ApplicationController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\RegisterController;
use App\Http\Middleware\AdminOnly;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Support\Facades\Route;

if (config('portal.server')) {
    Route::get('/', fn () => response()->view('course')->header('Cache-Control', 'no-store'))->name('home');
} else {
    Route::get('/', HomeController::class)->name('home');
    Route::get('/items', [CatalogController::class, 'index'])->name('catalog');
    Route::get('/items/{item}', [CatalogController::class, 'show'])->name('details');
    Route::get('/items/{item}/image', [CatalogController::class, 'image'])->name('cover');
    Route::middleware('guest')->group(function () {
        Route::view('/login', 'auth', ['register' => false])->name('login');
        Route::view('/register', 'auth', ['register' => true])->name('register');
        Route::post('/login', [AccountController::class, 'login'])->middleware('throttle:8,1');
        Route::post('/register', [AccountController::class, 'create'])->middleware('throttle:10,1');
    });
    Route::middleware('auth')->group(function () {
        Route::post('/logout', [AccountController::class, 'logout'])->name('logout');
        Route::get('/account', [AccountController::class, 'show'])->name('account');
        Route::post('/items/{item}/apply', [ApplicationController::class, 'store'])->name('apply');
        Route::delete('/applications/{application}', [ApplicationController::class, 'cancel'])->name('cancel');
        Route::prefix('admin')->middleware(AdminOnly::class)->name('admin.')->group(function () {
            Route::get('/', [AdminController::class, 'dashboard'])->name('home');
            Route::get('/statistics', [AdminController::class, 'stats'])->name('stats');
            Route::get('/items/{item}/applications', [AdminController::class, 'applications'])->name('requests');
            Route::resource('items', AdminController::class)->except('show');
        });
    });
}
Route::get('/course', function () {
    abort_unless(config('portal.private'), 404);

    return response()->view('course')->header('Cache-Control', 'no-store');
})->name('course');
Route::match(['get', 'post'], '/api/{action}', [RegisterController::class, 'handle'])
    ->withoutMiddleware([ValidateCsrfToken::class]);
