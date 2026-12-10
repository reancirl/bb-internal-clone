<?php

namespace App\Support;

use App\Models\BlogMedia;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

class BlogMediaStorage
{
    public const MAX_FILES_PER_UPLOAD = 10;

    private const FULL_MAX_EDGE = 1920;

    private const THUMB_MAX_EDGE = 480;

    private const WEBP_QUALITY = 78;

    /**
     * Store one uploaded image: auto-orient (EXIF), cap the long edge, re-encode, and keep a full
     * and a thumbnail rendition, each as JPEG and WebP (FEAT-017). Re-encoding also drops EXIF
     * data such as GPS.
     */
    public static function store(UploadedFile $file, ?User $uploader): BlogMedia
    {
        $manager = new ImageManager(new Driver);
        $uuid = Str::uuid()->toString();
        $dir = 'blog-media/'.substr($uuid, 0, 2);
        $disk = Storage::disk(BlogMedia::DISK);

        $image = $manager->read($file->getPathname())->scaleDown(self::FULL_MAX_EDGE, self::FULL_MAX_EDGE);
        $thumb = $manager->read($file->getPathname())->scaleDown(self::THUMB_MAX_EDGE, self::THUMB_MAX_EDGE);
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
     * @return array<string, list<string>>
     */
    public static function rules(): array
    {
        return [
            'files' => ['required', 'array', 'min:1', 'max:'.self::MAX_FILES_PER_UPLOAD],
            // GD has no HEIC support; 15 MB in, shrunk on receipt (same budget as field photos).
            'files.*' => ['image', 'mimes:jpeg,png,webp,gif', 'max:15360'],
        ];
    }
}
