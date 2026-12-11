<?php

namespace App\Http\Controllers;

use App\Models\DailyLogPhoto;
use App\Models\Project;
use App\Support\DailyLogPhotoStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ProjectPhotoController extends Controller
{
    /**
     * The Photos tab: every photo on the project, newest first. The page
     * sorts them into Before / During / After.
     */
    public function index(Request $request, Project $project): Response
    {
        $user = $request->user();

        $photos = $project->photos()
            ->with(['uploader:id,name', 'log:id,user_id'])
            ->orderByDesc('taken_on')
            ->orderByDesc('id')
            ->get()
            ->map(fn (DailyLogPhoto $p) => $p->toCard($user));

        return Inertia::render('projects/photos', [
            'project' => $project->only(['id', 'name', 'client_name', 'address', 'status']),
            'photos' => $photos,
            'coverPhotoId' => $project->cover_photo_id,
            'stages' => DailyLogPhoto::STAGES,
            'canSetCover' => $user->isAdmin(),
        ]);
    }

    /**
     * Upload straight to the project with a stage. No daily log is created:
     * the photo records its own uploader and day.
     */
    public function store(Request $request, Project $project): RedirectResponse
    {
        $request->validate([
            ...DailyLogPhotoStorage::rules(required: true),
            'stage' => ['required', Rule::in(DailyLogPhoto::STAGES)],
        ]);
        $files = $request->file('photos');

        DailyLogPhotoStorage::attachToProject($project, $files, $request->user(), $request->string('stage')->toString());

        return back()->with('success', count($files).' photo'.(count($files) === 1 ? '' : 's').' added.');
    }

    /**
     * Choose (or clear) the photo that represents the project in lists.
     */
    public function cover(Request $request, Project $project): RedirectResponse
    {
        $data = $request->validate([
            'photo_id' => [
                'nullable',
                'integer',
                Rule::exists('daily_log_photos', 'id')->where('project_id', $project->id),
            ],
        ]);

        $photoId = $data['photo_id'] ?? null;
        $project->forceFill(['cover_photo_id' => $photoId])->save();

        return back()->with('success', $photoId ? 'Cover photo set.' : 'Cover photo cleared.');
    }
}
