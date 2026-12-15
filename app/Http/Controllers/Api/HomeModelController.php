<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\HomeModels;
use Illuminate\Http\JsonResponse;

/**
 * Public, read-only feed of the website's home models and Cornerstone lot counts (FEAT-020).
 * Hidden models are included with hidden: true, because their own pages stay reachable; the
 * website leaves them out of lists, counts and prices. Throttled by the 'api-blog' limiter.
 */
class HomeModelController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json(['data' => HomeModels::feed()]);
    }
}
