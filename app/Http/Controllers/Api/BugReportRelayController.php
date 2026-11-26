<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\PlanoraFeedbackRelay;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Throwable;

class BugReportRelayController extends Controller
{
    /**
     * Relay a report from the feedback widget to the Planora intake API (FEAT-004).
     * Planora's status and body are passed back unchanged so the widget can show
     * its validation messages next to the right fields.
     */
    public function __invoke(Request $request, PlanoraFeedbackRelay $relay): Response|JsonResponse
    {
        if (! $relay->isSupportedContentType($request)) {
            return response()->json(['error' => 'Send JSON or a multipart form.'], 415);
        }

        if ($relay->exceedsSizeLimit($request)) {
            return response()->json(['errors' => ['screenshots' => PlanoraFeedbackRelay::OVERSIZE_MESSAGE]], 422);
        }

        $url = $relay->intakeUrl();

        if ($url === null) {
            Log::error('Feedback relay is not configured: set PLANORA_API_URL and INTAKE_KEY (or PLANORA_INTAKE_URL).');

            return response()->json(['error' => 'Feedback is not configured on this server.'], 503);
        }

        try {
            $planora = $relay->forward($request, $url);
        } catch (ConnectionException) {
            return response()->json(['error' => 'Could not send this report right now. Please try again shortly.'], 502);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json(['error' => 'Something went wrong. Please try again.'], 500);
        }

        return response($planora->body(), $planora->status())
            ->header('Content-Type', $planora->header('Content-Type') ?: 'application/json');
    }
}
