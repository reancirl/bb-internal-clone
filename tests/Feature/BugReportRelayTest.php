<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BugReportRelayTest extends TestCase
{
    private const INTAKE_URL = 'https://planora.test/api/v1/intake/key%2Fwith%20space/feedback';

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();

        config([
            'services.planora.api_url' => 'https://planora.test/',
            'services.planora.intake_key' => 'key/with space',
            'services.planora.intake_url' => null,
        ]);
    }

    public function test_json_feedback_is_forwarded_unchanged(): void
    {
        Http::fake([self::INTAKE_URL => Http::response(['id' => 42], 201)]);

        $payload = ['type' => 'bug', 'title' => 'Calendar is blank', 'description' => "It broke.\n\nPage: /calendar"];

        $response = $this->postJson(route('api.bug-report.store'), $payload);

        $response->assertCreated()->assertExactJson(['id' => 42]);

        Http::assertSent(fn (ClientRequest $request): bool => $request->url() === self::INTAKE_URL
            && $request->method() === 'POST'
            && $request->hasHeader('Accept', 'application/json')
            && str_contains($request->header('Content-Type')[0], 'application/json')
            && $request->data() === $payload);
    }

    public function test_multipart_feedback_is_forwarded_with_screenshots(): void
    {
        Http::fake([self::INTAKE_URL => Http::response(['id' => 7], 201)]);

        $response = $this->post(route('api.bug-report.store'), [
            'type' => 'feature',
            'title' => 'Export to PDF',
            'reporter_email' => 'crew@example.com',
            'screenshots' => [
                UploadedFile::fake()->image('first.png'),
                UploadedFile::fake()->image('second.jpg'),
            ],
        ], ['Accept' => 'application/json', 'Content-Type' => 'multipart/form-data']);

        $response->assertCreated();

        Http::assertSent(fn (ClientRequest $request): bool => $request->isMultipart()
            && $request->hasHeader('Accept', 'application/json')
            && $request->hasFile('screenshots[]', null, 'first.png')
            && $request->hasFile('screenshots[]', null, 'second.jpg')
            && collect($request->data())->contains(fn (array $part): bool => $part['name'] === 'title' && $part['contents'] === 'Export to PDF')
            && collect($request->data())->contains(fn (array $part): bool => $part['name'] === 'reporter_email' && $part['contents'] === 'crew@example.com'));
    }

    public function test_planora_validation_errors_are_passed_through(): void
    {
        Http::fake([self::INTAKE_URL => Http::response(['errors' => ['title' => ['The title field is required.']]], 422)]);

        $this->postJson(route('api.bug-report.store'), ['type' => 'bug', 'title' => ''])
            ->assertUnprocessable()
            ->assertExactJson(['errors' => ['title' => ['The title field is required.']]]);
    }

    public function test_full_intake_url_is_used_when_key_is_not_set(): void
    {
        config([
            'services.planora.api_url' => null,
            'services.planora.intake_key' => null,
            'services.planora.intake_url' => 'https://planora.test/custom/feedback',
        ]);

        Http::fake(['https://planora.test/custom/feedback' => Http::response(['id' => 1], 201)]);

        $this->postJson(route('api.bug-report.store'), ['type' => 'bug', 'title' => 'Hi'])->assertCreated();
    }

    public function test_unconfigured_relay_returns_service_unavailable(): void
    {
        config(['services.planora.api_url' => null, 'services.planora.intake_key' => null]);

        $this->postJson(route('api.bug-report.store'), ['type' => 'bug', 'title' => 'Hi'])
            ->assertServiceUnavailable()
            ->assertExactJson(['error' => 'Feedback is not configured on this server.']);

        Http::assertNothingSent();
    }

    public function test_unsupported_content_type_is_rejected(): void
    {
        $this->call('POST', route('api.bug-report.store'), [], [], [], ['CONTENT_TYPE' => 'text/plain', 'HTTP_ACCEPT' => 'application/json'], 'hello')
            ->assertUnsupportedMediaType()
            ->assertExactJson(['error' => 'Send JSON or a multipart form.']);

        Http::assertNothingSent();
    }

    public function test_body_over_the_size_limit_is_rejected(): void
    {
        $this->call('POST', route('api.bug-report.store'), [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'CONTENT_LENGTH' => 29 * 1024 * 1024,
            'HTTP_ACCEPT' => 'application/json',
        ], '{}')
            ->assertUnprocessable()
            ->assertExactJson(['errors' => ['screenshots' => 'Each screenshot must be 5 MB or less.']]);

        Http::assertNothingSent();
    }

    public function test_screenshot_over_the_php_upload_limit_is_rejected(): void
    {
        $oversized = new UploadedFile(UploadedFile::fake()->image('big.png')->getPathname(), 'big.png', 'image/png', UPLOAD_ERR_INI_SIZE, true);

        $this->call('POST', route('api.bug-report.store'), ['type' => 'bug', 'title' => 'Hi'], [], ['screenshots' => [$oversized]], [
            'CONTENT_TYPE' => 'multipart/form-data',
            'HTTP_ACCEPT' => 'application/json',
        ])
            ->assertUnprocessable()
            ->assertExactJson(['errors' => ['screenshots' => 'Each screenshot must be 5 MB or less.']]);

        Http::assertNothingSent();
    }

    public function test_connection_failure_returns_bad_gateway(): void
    {
        Http::fake([self::INTAKE_URL => Http::failedConnection()]);

        $this->postJson(route('api.bug-report.store'), ['type' => 'bug', 'title' => 'Hi'])
            ->assertStatus(502)
            ->assertExactJson(['error' => 'Could not send this report right now. Please try again shortly.']);
    }

    public function test_requests_are_rate_limited_per_ip(): void
    {
        Http::fake([self::INTAKE_URL => Http::response(['id' => 1], 201)]);

        for ($attempt = 1; $attempt <= 10; $attempt++) {
            $this->postJson(route('api.bug-report.store'), ['type' => 'bug', 'title' => "Report {$attempt}"])->assertCreated();
        }

        $this->postJson(route('api.bug-report.store'), ['type' => 'bug', 'title' => 'One too many'])->assertTooManyRequests();
    }
}
