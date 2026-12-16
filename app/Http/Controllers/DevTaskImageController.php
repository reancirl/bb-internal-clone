<?php

namespace App\Http\Controllers;

use App\Models\DevTask;
use App\Models\DevTaskImage;
use App\Support\DevTaskImageStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * A dev task's own images. Images posted with a comment go through DevTaskCommentController.
 */
class DevTaskImageController extends Controller
{
    public function store(Request $request, DevTask $devTask): RedirectResponse
    {
        $request->validate(
            DevTaskImageStorage::rules(required: true),
            DevTaskImageStorage::messages(),
            DevTaskImageStorage::attributes($request),
        );
        $files = array_values($request->file('images'));

        DB::transaction(fn () => DevTaskImageStorage::store($devTask, $files, $request->user()));

        return back()->with('success', count($files).' image'.(count($files) === 1 ? '' : 's').' added.');
    }

    /**
     * The route's scoped binding resolves the image through $devTask->images(), so an image
     * from another task, or one posted with a comment, is a 404.
     */
    public function destroy(DevTask $devTask, DevTaskImage $image): RedirectResponse
    {
        $image->delete(); // the model hook removes the file

        return back()->with('success', 'Image removed.');
    }
}
