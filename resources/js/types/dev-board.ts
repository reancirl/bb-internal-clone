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
