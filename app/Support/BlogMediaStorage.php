<?php

namespace App\Support;

use App\Models\BlogMedia;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

class BlogMediaStorage
{
    public const MAX_FILES_PER_UPLOAD = 10;

    /** The app's own cap per image; the server's PHP limit may be lower (see limits()). */
    private const MAX_FILE_BYTES = 15 * 1024 * 1024;

    private const FULL_MAX_EDGE = 1920;

    private const THUMB_MAX_EDGE = 480;

    private const WEBP_QUALITY = 78;

    /** 50 MP decodes to about 200 MB; larger cameras' files are refused with a message. */
    private const MAX_PIXELS = 50_000_000;

    private const PROCESSING_MEMORY_BYTES = 512 * 1024 * 1024;

    /**
     * Store one uploaded image: cap the long edge, auto-orient (EXIF), re-encode, and keep a full
     * and a thumbnail rendition, each as JPEG and WebP (FEAT-017). Re-encoding also drops EXIF
     * data such as GPS.
     *
     * Memory (BUG-013): a decoded photo takes width x height x 4 bytes, about 96 MB for an ordinary
     * 24 MP phone photo, which alone filled PHP's default 128 MB. So the image is decoded once,
     * shrunk before it is rotated, the thumbnail is made from the shrunk copy, processing gets
     * its own memory budget, and anything over MAX_PIXELS is refused before decoding.
     */
    public static function store(UploadedFile $file, ?User $uploader): BlogMedia
    {
        self::assertDecodable($file);
        self::raiseMemoryLimit();

        $manager = new ImageManager(new Driver, autoOrientation: false);
        $uuid = Str::uuid()->toString();
        $dir = 'blog-media/'.substr($uuid, 0, 2);
        $disk = Storage::disk(BlogMedia::DISK);

        $image = $manager->read($file->getPathname())
            ->scaleDown(self::FULL_MAX_EDGE, self::FULL_MAX_EDGE)
            ->orient();
        $thumb = (clone $image)->scaleDown(self::THUMB_MAX_EDGE, self::THUMB_MAX_EDGE);
        $full = (string) $image->toJpeg(82);

        $paths = [
            'path' => "{$dir}/{$uuid}.jpg",
            'thumb_path' => "{$dir}/{$uuid}-thumb.jpg",
            'webp_path' => "{$dir}/{$uuid}.webp",
            'webp_thumb_path' => "{$dir}/{$uuid}-thumb.webp",
        ];
        $disk->put($paths['path'], $full);
        $disk->put($paths['thumb_path'], (string) $thumb->toJpeg(75));
        $disk->put($paths['webp_path'], (string) $image->toWebp(self::WEBP_QUALITY));
        $disk->put($paths['webp_thumb_path'], (string) $thumb->toWebp(self::WEBP_QUALITY));

        return BlogMedia::create([
            'uuid' => $uuid,
            ...$paths,
            'original_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'width' => $image->width(),
            'height' => $image->height(),
            'size_bytes' => strlen($full),
            'uploaded_by_user_id' => $uploader?->id,
        ]);
    }

    /**
     * Add the WebP renditions to an image stored before they existed, made from its stored JPEGs
     * (the original upload is not kept).
     */
    public static function addWebp(BlogMedia $media): void
    {
        $manager = new ImageManager(new Driver);
        $disk = Storage::disk(BlogMedia::DISK);
        $webp = preg_replace('/\.jpg$/', '.webp', $media->path);
        $webpThumb = preg_replace('/\.jpg$/', '.webp', $media->thumb_path);

        $disk->put($webp, (string) $manager->read($disk->get($media->path))->toWebp(self::WEBP_QUALITY));
        $disk->put($webpThumb, (string) $manager->read($disk->get($media->thumb_path))->toWebp(self::WEBP_QUALITY));

        $media->update(['webp_path' => $webp, 'webp_thumb_path' => $webpThumb]);
    }

    /**
     * Refuse, as a field error, an image GD cannot read or one too large to decode safely.
     */
    public static function assertDecodable(UploadedFile $file): void
    {
        $name = $file->getClientOriginalName();
        $size = @getimagesize($file->getPathname());

        if ($size === false || $size[0] < 1 || $size[1] < 1) {
            throw ValidationException::withMessages(['files' => "\"{$name}\" could not be read as an image."]);
        }

        if ($size[0] * $size[1] > self::MAX_PIXELS) {
            throw ValidationException::withMessages(['files' => sprintf(
                '"%s" is %d x %d pixels; the limit is %d megapixels. Resize it and upload it again.',
                $name, $size[0], $size[1], self::MAX_PIXELS / 1_000_000,
            )]);
        }
    }

    /**
     * Give image processing room for one MAX_PIXELS image plus its renditions, unless the server
     * already allows more.
     */
    private static function raiseMemoryLimit(): void
    {
        $current = ini_parse_quantity((string) ini_get('memory_limit'));

        if ($current !== -1 && $current < self::PROCESSING_MEMORY_BYTES) {
            ini_set('memory_limit', (string) self::PROCESSING_MEMORY_BYTES);
        }
    }

    /**
     * What one upload may hold, taking the server's PHP limits into account: a file over
     * upload_max_filesize arrives broken, and a request over post_max_size is dropped before
     * the app sees it (BUG-014). The upload button checks against these before sending.
     *
     * @return array{max_file_bytes: int, max_total_bytes: int|null, max_files: int}
     */
    public static function limits(): array
    {
        $perFile = ini_parse_quantity((string) ini_get('upload_max_filesize'));
        $total = ini_parse_quantity((string) ini_get('post_max_size'));
        $count = (int) ini_get('max_file_uploads');

        return [
            'max_file_bytes' => $perFile > 0 ? min(self::MAX_FILE_BYTES, $perFile) : self::MAX_FILE_BYTES,
            // Room for the form's other fields; 0 means PHP sets no total.
            'max_total_bytes' => $total > 0 ? max(0, $total - 64 * 1024) : null,
            'max_files' => $count > 0 ? min(self::MAX_FILES_PER_UPLOAD, $count) : self::MAX_FILES_PER_UPLOAD,
        ];
    }

    /**
     * @return array<string, list<string>>
     */
    public static function rules(): array
    {
        $limits = self::limits();

        return [
            'files' => ['required', 'array', 'min:1', 'max:'.$limits['max_files']],
            // GD has no HEIC support; shrunk on receipt.
            'files.*' => ['image', 'mimes:jpeg,png,webp,gif', 'max:'.intdiv($limits['max_file_bytes'], 1024)],
        ];
    }

    /**
     * Messages that name the limit instead of "files.0".
     *
     * @return array<string, string>
     */
    public static function messages(): array
    {
        $mb = self::megabytes(self::limits()['max_file_bytes']);

        return [
            'files.max' => 'Upload up to :max images at a time.',
            'files.*.uploaded' => "An image is larger than the server accepts ({$mb} per image).",
            'files.*.max' => "An image is larger than {$mb}.",
            'files.*.image' => 'Only image files can be uploaded.',
            'files.*.mimes' => 'Use JPEG, PNG, WebP, or GIF images.',
        ];
    }

    public static function megabytes(int $bytes): string
    {
        return rtrim(rtrim(number_format($bytes / 1048576, 1), '0'), '.').' MB';
    }
}
