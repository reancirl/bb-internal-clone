<?php

namespace App\Providers;

use App\Support\Sms\LogSmsSender;
use App\Support\Sms\RingCentralSmsSender;
use App\Support\Sms\SmsSender;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Resolved per use, not a singleton, so a test can switch SMS_DRIVER
        // with config() and get the matching sender.
        $this->app->bind(SmsSender::class, fn () => match (config('services.sms.driver')) {
            'log', null, '' => new LogSmsSender,
            'ringcentral' => new RingCentralSmsSender(
                config('services.ringcentral.client_id'),
                config('services.ringcentral.client_secret'),
                config('services.ringcentral.jwt'),
                config('services.ringcentral.from'),
                (string) config('services.ringcentral.server_url'),
            ),
            default => throw new \InvalidArgumentException('Unknown SMS_DRIVER: '.config('services.sms.driver')),
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureRateLimiters();
        $this->registerSearchMacros();
    }

    /**
     * Case-insensitive "contains" search (BUG-003).
     *
     * `like` is case-sensitive on PostgreSQL — the production database — so a
     * search for "bloedorn" missed "Bloedorn". SQLite, which the tests use, is
     * case-insensitive for ASCII, which is why nothing caught it. Lowering both
     * sides behaves the same on every driver.
     *
     * Usage mirrors where()/orWhere():
     *   $q->whereLike('name', $search)->orWhereLike('notes', $search);
     */
    private function registerSearchMacros(): void
    {
        $bind = function (string $column, string $search, string $boolean) {
            /** @var EloquentBuilder|QueryBuilder $this */
            return $this->whereRaw(
                'LOWER('.$this->getGrammar()->wrap($column).') LIKE ?',
                ['%'.mb_strtolower(trim($search)).'%'],
                $boolean,
            );
        };

        foreach ([EloquentBuilder::class, QueryBuilder::class] as $builder) {
            $builder::macro('whereLike', function (string $column, string $search) use ($bind) {
                return $bind->call($this, $column, $search, 'and');
            });

            $builder::macro('orWhereLike', function (string $column, string $search) use ($bind) {
                return $bind->call($this, $column, $search, 'or');
            });
        }
    }

    /**
     * Named limiters for the public API endpoints (SEC-002).
     */
    private function configureRateLimiters(): void
    {
        // Mobile login. Keyed on email + IP so one attacker cannot lock out an
        // employee by hammering their address from elsewhere. Same 5/minute
        // budget the web login enforces in LoginRequest.
        RateLimiter::for('api-login', function (Request $request) {
            $email = (string) $request->input('email');

            return Limit::perMinute(5)->by(mb_strtolower($email).'|'.$request->ip());
        });

        // Website lead intake. Keyed on the calling token so a leaked token is
        // capped on its own, not against every other client's budget.
        RateLimiter::for('api-leads', function (Request $request) {
            return Limit::perMinute(20)->by($request->user()?->id ?: $request->ip());
        });

        // HubSpot contact webhooks. One request can carry several events.
        RateLimiter::for('api-hubspot', function (Request $request) {
            return Limit::perMinute(60)->by($request->ip());
        });

        // Feedback widget relay (FEAT-004). Public, so cap each IP at 10 reports
        // per 10 minutes to keep a script from flooding Planora.
        RateLimiter::for('api-bug-report', function (Request $request) {
            return Limit::perMinutes(10, 10)->by($request->ip());
        });

        // Public blog feed (FEAT-010). A static site build reads every post in one burst, so
        // the budget is generous; it only stops scraping loops.
        RateLimiter::for('api-blog', function (Request $request) {
            return Limit::perMinute(300)->by($request->ip());
        });
    }
}
