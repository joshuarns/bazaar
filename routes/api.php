<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\HomeController;
use App\Http\Controllers\Api\ArticleController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Admin;
use App\Http\Controllers\Auth\SessionController;

// --- Sesión del panel admin ---
Route::post('/login', [SessionController::class, 'store'])->middleware('throttle:6,1');
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [SessionController::class, 'show']);
    Route::post('/logout', [SessionController::class, 'destroy']);
});

// --- Public API ---
Route::get('/home', HomeController::class);
Route::get('/articles/{category}/{slug}', [ArticleController::class, 'show']);
Route::get('/categories/{slug}', [CategoryController::class, 'show']);
Route::get('/banners', \App\Http\Controllers\Api\BannerController::class)->middleware('throttle:120,1');
Route::get('/videos', \App\Http\Controllers\Api\VideoController::class)->middleware('throttle:120,1');
Route::post('/newsletter', \App\Http\Controllers\Api\NewsletterController::class)->middleware('throttle:10,1');

// --- Admin API (requires auth) ---
Route::middleware('auth:sanctum')->prefix('admin')->group(function () {
    // Administradores y editores
    Route::get('/stats', Admin\StatsController::class);
    Route::post('/articles/bulk', [Admin\ArticleController::class, 'bulk']);
    Route::apiResource('/articles', Admin\ArticleController::class);
    Route::get('/categories', [Admin\CategoryController::class, 'index']);
    Route::get('/tags', fn () => \App\Models\Tag::orderBy('name')->pluck('name'));
    Route::post('/uploads', [Admin\UploadController::class, 'store']);
    Route::get('/uploads/video', [Admin\VideoUploadController::class, 'show']);
    Route::post('/uploads/video', [Admin\VideoUploadController::class, 'store']);
    Route::put('/profile', [Admin\ProfileController::class, 'update']);

    // Solo administradores
    Route::middleware('can:admin')->group(function () {
        Route::apiResource('/users', Admin\UserController::class);
        Route::apiResource('/newsletter', Admin\NewsletterController::class)->only(['index', 'destroy'])->parameters(['newsletter' => 'subscriber']);
        Route::apiResource('/banners', Admin\BannerController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::apiResource('/videos', Admin\VideoController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::apiResource('/categories', Admin\CategoryController::class)->only(['store', 'update', 'destroy']);
    });
});
