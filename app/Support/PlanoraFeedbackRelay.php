<?php

namespace App\Support;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Forwards a report from the in-app feedback widget to the Planora intake API,
 * so the intake key stays on the server and never ships in the JS bundle.
 */
class PlanoraFeedbackRelay
{
    /** Five 5 MB screenshots plus the text fields, with headroom for multipart overhead. */
    public const MAX_BODY_BYTES = 28 * 1024 * 1024;

    public const OVERSIZE_MESSAGE = 'Each screenshot must be 5 MB or less.';

    /**
     * PLANORA_API_URL + INTAKE_KEY, falling back to the full PLANORA_INTAKE_URL.
     */
    public function intakeUrl(): ?string
    {
        $apiUrl = config('services.planora.api_url');
        $intakeKey = config('services.planora.intake_key');

        if (filled($apiUrl) && filled($intakeKey)) {
            return rtrim($apiUrl, '/').'/api/v1/intake/'.rawurlencode($intakeKey).'/feedback';
        }

        $intakeUrl = config('services.planora.intake_url');

        return filled($intakeUrl) ? $intakeUrl : null;
    }

    public function isSupportedContentType(Request $request): bool
    {
        return Str::contains((string) $request->header('Content-Type'), ['multipart/form-data', 'application/json']);
    }

    /**
     * Whether the body, or any uploaded file, is larger than this server accepts.
     */
    public function exceedsSizeLimit(Request $request): bool
    {
        if ((int) $request->header('Content-Length') > self::MAX_BODY_BYTES) {
            return true;
        }

        return collect($request->allFiles())
            ->flatten()
            ->contains(fn (UploadedFile $file): bool => in_array($file->getError(), [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true));
    }

    /**
     * Send the request on to Planora. JSON bodies are forwarded byte for byte; PHP has
     * already parsed multipart bodies, so those are rebuilt with the same fields and files.
     *
     * @throws ConnectionException
     */
    public function forward(Request $request, string $url): Response
    {
        $client = Http::accept('application/json')->connectTimeout(10)->timeout(60);

        if (! Str::contains((string) $request->header('Content-Type'), 'multipart/form-data')) {
            return $client
                ->withBody($request->getContent(), (string) $request->header('Content-Type'))
                ->post($url);
        }

        $client->asMultipart();

        foreach ($request->allFiles() as $name => $files) {
            $partName = is_array($files) ? "{$name}[]" : $name;

            foreach (Arr::wrap($files) as $file) {
                $client->attach($partName, $file->getContent(), $file->getClientOriginalName(), [
                    'Content-Type' => $file->getClientMimeType(),
                ]);
            }
        }

        $fields = array_map(strval(...), array_filter($request->request->all(), is_scalar(...)));

        return $client->post($url, $fields);
    }
}
