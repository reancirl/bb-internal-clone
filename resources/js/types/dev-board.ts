// Types for the admin dev board. These mirror DevTask and DevBoardColumn as serialized by DevTaskController.

export type DevTaskPriority = 'low' | 'medium' | 'high';

export interface DevTask {
    id: number;
    title: string;
    description: string | null;
    dev_board_column_id: number;
    priority: DevTaskPriority;
    assigned_to_user_id: number | null;
    created_by_user_id: number | null;
    created_by: { id: number; name: string } | null;
    due_date: string | null;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
    /** The task's own images; a comment's images sit on the comment. */
    images: DevTaskImage[];
    /** Newest first. */
    comments: DevTaskComment[];
}

export interface DevTaskImage {
    id: number;
    /** Public URL of the file as uploaded, used for the thumbnail and the full-size view. */
    url: string;
    original_name: string;
    size_bytes: number;
}

export interface DevTaskComment {
    id: number;
    /** Null for an images-only comment. */
    body: string | null;
    /** Null once the author's account is removed. */
    user_id: number | null;
    author: { id: number; name: string } | null;
    images: DevTaskImage[];
    created_at: string;
}

export interface DevColumn {
    id: number;
    label: string;
    color: string | null;
    /** Tasks moved here get completed_at stamped (the seeded Done column). */
    marks_done: boolean;
}

export interface DevUser {
    id: number;
    name: string;
}
