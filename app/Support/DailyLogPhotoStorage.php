<?php

namespace App\Support;

use App\Models\DailyLog;
use App\Models\DailyLogPhoto;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

class DailyLogPhotoStorage
{
    public const MAX_PHOTOS_PER_LOG = 10;

    /** The most photos one upload request may carry. */
    public const MAX_PER_UPLOAD = 10;

    private const WEB_MAX_EDGE = 1600;

    private const THUMB_MAX_EDGE = 400;

    /**
     * Attach photos to a daily log. They join the log's project as "during"
     * photos, credited to the log's author unless an uploader is given.
     *
     * @param  list<UploadedFile>  $files
     */
    public static function attach(DailyLog $log, array $files, ?User $uploader = null): void
    {
        $existing = $log->photos()->count();

        self::store($files, 'daily-log-photos/'.$log->id, fn (int $i) => [
            'project_id' => $log->project_id,
            'daily_log_id' => $log->id,
            'stage' => DailyLogPhoto::STAGE_DURING,
            'taken_on' => $log->log_date,
            'uploaded_by_user_id' => $uploader?->id ?? $log->user_id,
            'sort_order' => $existing + $i,
        ]);
    }

    /**
     * Attach photos straight to a project, with no daily log.
     *
     * @param  list<UploadedFile>  $files
     */
    public static function attachToProject(Project $project, array $files, User $uploader, string $stage): void
    {
        self::store($files, 'project-photos/'.$project->id, fn () => [
            'project_id' => $project->id,
            'daily_log_id' => null,
            'stage' => $stage,
            'taken_on' => today(),
            'uploaded_by_user_id' => $uploader->id,
            'sort_order' => 0,
        ]);
    }

    /**
     * Process each image: auto-orient (EXIF), cap the long edge, re-encode as
     * JPEG, store web + thumb renditions, then create the row.
     *
     * @param  list<UploadedFile>  $files
     * @param  callable(int): array<string, mixed>  $attributes
     */
    private static function store(array $files, string $dir, callable $attributes): void
    {
        $manager = new ImageManager(new Driver);

        foreach (array_values($files) as $i => $file) {
            $basename = Str::uuid()->toString();

            $web = $manager->read($file->getPathname())
                ->scaleDown(self::WEB_MAX_EDGE, self::WEB_MAX_EDGE)
                ->toJpeg(82);
            $thumb = $manager->read($file->getPathname())
                ->scaleDown(self::THUMB_MAX_EDGE, self::THUMB_MAX_EDGE)
                ->toJpeg(75);

            $path = "{$dir}/{$basename}.jpg";
            $thumbPath = "{$dir}/{$basename}-thumb.jpg";
            Storage::disk(DailyLogPhoto::DISK)->put($path, (string) $web);
            Storage::disk(DailyLogPhoto::DISK)->put($thumbPath, (string) $thumb);

            DailyLogPhoto::create([
                ...$attributes($i),
                'path' => $path,
                'thumb_path' => $thumbPath,
                'original_name' => $file->getClientOriginalName(),
                'size_bytes' => strlen((string) $web),
            ]);
        }
    }

    /**
     * Shared validation rules for incoming photo uploads.
     *
     * @return array<string, list<string>>
     */
    public static function rules(bool $required = false): array
    {
        return [
            'photos' => [$required ? 'required' : 'sometimes', 'array', 'max:'.self::MAX_PER_UPLOAD],
            // GD has no HEIC support — phones convert to JPEG when the file
            // input requests these types. 15MB in; we shrink on receipt.
            'photos.*' => ['image', 'mimes:jpeg,png,webp,gif', 'max:15360'],
        ];
    }
}
