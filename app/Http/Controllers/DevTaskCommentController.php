<?php

namespace App\Http\Controllers;

use App\Models\DevTask;
use App\Models\DevTaskComment;
use App\Support\DevTaskImageStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DevTaskCommentController extends Controller
{
    /**
     * A comment needs text, images, or both. Blank text arrives as null (TrimStrings, then
     * ConvertEmptyStringsToNull), so a comment of spaces with no images is refused.
     */
    public function store(Request $request, DevTask $devTask): RedirectResponse
    {
        $data = $request->validate(
            [
                'body' => ['nullable', 'string', 'max:10000', 'required_without:images'],
                ...DevTaskImageStorage::rules(),
            ],
            [
                'body.required_without' => 'Write a comment or attach an image.',
                ...DevTaskImageStorage::messages(),
            ],
            DevTaskImageStorage::attributes($request),
        );
        $files = array_values($request->file('images', []));

        DB::transaction(function () use ($request, $devTask, $data, $files) {
            $comment = $devTask->comments()->create([
                'user_id' => $request->user()->id,
                'body' => $data['body'] ?? null,
            ]);
            DevTaskImageStorage::store($devTask, $files, $request->user(), $comment);
        });

        return back()->with('success', 'Comment added.');
    }

    /**
     * Only the author may delete a comment. The scoped binding makes a comment from another
     * task a 404.
     */
    public function destroy(Request $request, DevTask $devTask, DevTaskComment $comment): RedirectResponse
    {
        abort_unless($comment->isAuthoredBy($request->user()), 403, 'Only the author can delete this comment.');

        DB::transaction(fn () => $comment->delete()); // deletes its images, and their files after commit

        return back()->with('success', 'Comment deleted.');
    }
}
