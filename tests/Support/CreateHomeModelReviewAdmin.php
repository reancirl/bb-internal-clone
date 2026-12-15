<?php

use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Hash;

require dirname(__DIR__, 2).'/vendor/autoload.php';
$app = require dirname(__DIR__, 2).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite'
    || ! is_file(base_path('storage/app/cms-review.sqlite'))
    || realpath(config('database.connections.sqlite.database')) !== realpath(base_path('storage/app/cms-review.sqlite'))) {
    throw new RuntimeException('Review fixtures require the isolated review database.');
}
User::factory()->admin()->create([
    'name' => 'CMS Local Review',
    'email' => 'cms-review@example.test',
    'password' => Hash::make('cms-review-only'),
]);
echo "Isolated review admin created.\n";
