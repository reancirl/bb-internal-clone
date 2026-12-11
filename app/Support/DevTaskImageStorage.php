<?php

namespace App\Support;

use App\Models\DevTask;
use App\Models\DevTaskComment;
use App\Models\DevTaskImage;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

/**
 * Images on dev tasks and their comments. Files are kept as uploaded (no re-encoding), so a
 * screenshot opens at full size and stays sharp. The browser checks the same limits first;
 * keep resources/js/components/dev-board/image-files.ts in step with these constants.
 */
class DevTaskImageStorage
{
    /** The most images one upload request may carry. */
    public const MAX_PER_UPLOAD = 10;

    public const MAX_FILE_KILOBYTES = 10 * 1024;

    public const MAX_BATCH_BYTES = 25 * 1024 * 1024;

    public const EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

    /**
     * @return array<string, list<mixed>>
     */
    public static function rules(bool $required = false): array
    {
        return [
            'images' => [
                $required ? 'required' : 'sometimes',
                'array',
                'max:'.self::MAX_PER_UPLOAD,
                function (string $attribute, mixed $value, Closure $fail) {
                    $total = collect($value)
                        ->filter(fn ($file) => $file instanceof UploadedFile)
                        ->sum(fn (UploadedFile $file) => (int) $file->getSize());
                    if ($total > self::MAX_BATCH_BYTES) {
                        $fail('These images add up to more than 25 MB. Upload them in smaller batches.');
                    }
                },
            ],
            'images.*' => ['file', 'mimes:'.implode(',', self::EXTENSIONS), 'max:'.self::MAX_FILE_KILOBYTES],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function messages(): array
    {
        return [
            'images.required' => 'Choose at least one image.',
            'images.array' => 'Choose at least one image.',
            'images.max' => 'Attach at most '.self::MAX_PER_UPLOAD.' images at a time.',
            'images.*.file' => ':attribute could not be uploaded.',
            'images.*.uploaded' => ':attribute could not be uploaded. Images must be 10 MB or smaller.',
            'images.*.mimes' => ':attribute is not a JPG, PNG, GIF or WebP image.',
            'images.*.max' => ':attribute is larger than 10 MB.',
        ];
    }

    /**
     * Name each file in its error message ("shot.bmp" is not a JPG, ...).
     *
     * @return array<string, string>
     */
    public static function attributes(Request $request): array
    {
        $files = $request->file('images');
        if (! is_array($files)) {
            return [];
        }

        $names = [];
        foreach ($files as $index => $file) {
            $names['images.'.$index] = $file instanceof UploadedFile ? '"'.$file->getClientOriginalName().'"' : 'An image';
        }

        return $names;
    }

    /**
     * Store the files and their rows. Call inside the caller's transaction; if anything fails,
     * the files already written are removed before the error is rethrown.
     *
     * @param  list<UploadedFile>  $files
     */
    public static function store(DevTask $task, array $files, User $uploader, ?DevTaskComment $comment = null): void
    {
        $disk = Storage::disk(DevTaskImage::DISK);
        $stored = [];

        try {
            foreach ($files as $file) {
                $path = $file->store('dev-task-images/'.$task->id, DevTaskImage::DISK);
                if ($path === false) {
                    throw new RuntimeException('Could not store '.$file->getClientOriginalName().'.');
                }
                $stored[] = $path;

                DevTaskImage::create([
                    'dev_task_id' => $task->id,
                    'dev_task_comment_id' => $comment?->id,
                    'uploaded_by_user_id' => $uploader->id,
                    'path' => $path,
                    'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
                    'size_bytes' => (int) $file->getSize(),
                ]);
            }
        } catch (Throwable $e) {
            $disk->delete($stored);
            throw $e;
        }
    }
}
