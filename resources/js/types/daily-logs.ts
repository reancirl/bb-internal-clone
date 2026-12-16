import { type PhotoStage } from '@/types/projects';

export interface LogPhoto {
    id: number;
    stage: PhotoStage;
}

export interface LogEntry {
    id: number;
    project_id: number;
    project_name: string;
    log_date: string; // YYYY-MM-DD
    notes: string;
    weather: string | null;
    temperature_f: number | null;
    crew_present: string | null;
    issues: string | null;
    author: string;
    created_at: string;
    editable: boolean;
    photos: LogPhoto[];
}

export interface ProjectOption {
    id: number;
    name: string;
}
