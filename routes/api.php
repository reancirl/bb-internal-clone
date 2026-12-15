<?php

use App\Http\Controllers\Api\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\Admin\RateController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BlogController;
use App\Http\Controllers\Api\BugReportRelayController;
use App\Http\Controllers\Api\HomeModelController;
use App\Http\Controllers\Api\HubSpotLeadController;
use App\Http\Controllers\Api\LeadController;
use App\Http\Controllers\Api\PriceBookController;
use App\Http\Controllers\Api\SitePageController;
use App\Http\Controllers\Api\TimeCardController;
use App\Http\Controllers\Api\TradePartnerController;
use App\Http\Controllers\Api\VendorController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Mobile JSON API (token auth via Laravel Sanctum)
|--------------------------------------------------------------------------
| Consumed by the Expo / React Native app. All routes are prefixed with
| /api. Clients log in once, store the returned bearer token, and send it
| as `Authorization: Bearer {token}` on every authenticated request.
*/

// Public. Throttled per email+IP by the 'api-login' limiter (5/min) so the
// employee email list cannot be brute forced; the web login has the same
// budget via LoginRequest::ensureIsNotRateLimited().
Route::post('login', [AuthController::class, 'login'])
    ->middleware('throttle:api-login')
    ->name('api.login');

// Leads — website submission (requires scoped Sanctum token with leads:create
// ability). Throttled because the token ships with a public marketing site: if
// it leaks, unbounded submissions would spam every opted-in admin by email.
Route::post('leads', [LeadController::class, 'store'])
    ->middleware(['auth:sanctum', 'abilities:leads:create', 'throttle:api-leads']);

// HubSpot notifies this app when a contact is created. The request is signed
// with the app client secret. The contact itself is read back from HubSpot.
Route::post('webhooks/hubspot', [HubSpotLeadController::class, 'store'])
    ->middleware('throttle:api-hubspot');

// In-app feedback widget (FEAT-004). Public on purpose: the widget shows on
// every page, including login, so someone who cannot sign in can still report
// it. The relay holds the Planora intake key; throttled per IP.
Route::post('bug-report', BugReportRelayController::class)
    ->middleware('throttle:api-bug-report')
    ->name('api.bug-report.store');

// Blog feed for the public static website (FEAT-010). Public and read-only: published posts
// only. Throttled per IP by 'api-blog'; the site reads it at build time.
Route::middleware('throttle:api-blog')->prefix('blog')->name('api.blog.')->group(function () {
    Route::get('posts', [BlogController::class, 'index'])->name('posts.index');
    Route::get('posts/{slug}', [BlogController::class, 'show'])->name('posts.show');
    Route::get('categories', [BlogController::class, 'categories'])->name('categories.index');
    Route::get('redirects', [BlogController::class, 'redirects'])->name('redirects.index');
});

// Website pages from the page builder (FEAT-014). Public and read-only: published pages only.
// A 404 from /api/page tells the site to show its built-in version of that address.
Route::middleware('throttle:api-blog')->name('api.')->group(function () {
    Route::get('pages', [SitePageController::class, 'index'])->name('pages.index');
    Route::get('page', [SitePageController::class, 'show'])->name('pages.show');
});

// Home models and Cornerstone lot counts for the website (FEAT-020). Public and read-only.
Route::get('home-models', HomeModelController::class)->middleware('throttle:api-blog')->name('api.home-models.index');

// Authenticated mobile app routes
Route::middleware(['auth:sanctum', 'abilities:mobile'])->group(function () {
    Route::get('user', [AuthController::class, 'user'])->name('api.user');
    Route::post('logout', [AuthController::class, 'logout'])->name('api.logout');

    // Time Card — self-service for everyone
    Route::get('time-card', [TimeCardController::class, 'index'])->name('api.time-card.index');
    Route::post('time-card/clock-in', [TimeCardController::class, 'clockIn'])->name('api.time-card.clock-in');
    Route::post('time-card/clock-out', [TimeCardController::class, 'clockOut'])->name('api.time-card.clock-out');

    // Directories + Price Book — everyone reads
    Route::get('trade-partners', [TradePartnerController::class, 'index'])->name('api.trade-partners.index');
    Route::get('vendors', [VendorController::class, 'index'])->name('api.vendors.index');
    Route::get('price-book', [PriceBookController::class, 'index'])->name('api.price-book.index');

    // Admin-only — manage records, rates, and view stats
    Route::middleware('admin')->group(function () {
        Route::post('trade-partners', [TradePartnerController::class, 'store'])->name('api.trade-partners.store');
        Route::put('trade-partners/{tradePartner}', [TradePartnerController::class, 'update'])->name('api.trade-partners.update');
        Route::delete('trade-partners/{tradePartner}', [TradePartnerController::class, 'destroy'])->name('api.trade-partners.destroy');

        Route::post('vendors', [VendorController::class, 'store'])->name('api.vendors.store');
        Route::put('vendors/{vendor}', [VendorController::class, 'update'])->name('api.vendors.update');
        Route::delete('vendors/{vendor}', [VendorController::class, 'destroy'])->name('api.vendors.destroy');

        Route::post('price-book', [PriceBookController::class, 'store'])->name('api.price-book.store');
        Route::put('price-book/{priceItem}', [PriceBookController::class, 'update'])->name('api.price-book.update');
        Route::delete('price-book/{priceItem}', [PriceBookController::class, 'destroy'])->name('api.price-book.destroy');

        Route::prefix('admin')->name('api.admin.')->group(function () {
            Route::get('dashboard', [AdminDashboardController::class, 'index'])->name('dashboard');

            Route::get('rates', [RateController::class, 'index'])->name('rates.index');
            Route::post('labor-rates', [RateController::class, 'storeLabor'])->name('labor-rates.store');
            Route::put('labor-rates/{laborRate}', [RateController::class, 'updateLabor'])->name('labor-rates.update');
            Route::delete('labor-rates/{laborRate}', [RateController::class, 'destroyLabor'])->name('labor-rates.destroy');
            Route::post('equipment-rates', [RateController::class, 'storeEquipment'])->name('equipment-rates.store');
            Route::put('equipment-rates/{equipmentRate}', [RateController::class, 'updateEquipment'])->name('equipment-rates.update');
            Route::delete('equipment-rates/{equipmentRate}', [RateController::class, 'destroyEquipment'])->name('equipment-rates.destroy');
        });
    });
});
