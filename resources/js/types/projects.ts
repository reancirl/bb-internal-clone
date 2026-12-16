export type ProjectStatus = 'lead' | 'active' | 'complete';

export interface ProjectListItem {
    id: number;
    name: string;
    client_name: string | null;
    address: string | null;
    status: ProjectStatus;
    lines_count: number;
    ordered_count: number;
    on_site_count: number;
    photos_count: number;
    cover_thumb_url: string | null;
    latest_log_date: string | null;
}

// Dimension columns arrive from Laravel as decimal strings.
export interface ProjectDetail {
    id: number;
    name: string;
    client_name: string | null;
    address: string | null;
    status: ProjectStatus;
    [dimension: string]: string | number | null;
}

export interface DimensionField {
    key: string;
    label: string;
    value: string;
}

export interface PriceItemOption {
    id: number;
    name: string;
    unit: string | null;
    category: string | null;
    supplier_id: number | null;
}

export interface TakeoffLineRow {
    id: number;
    price_item_id: number | null;
    category: string | null;
    item: string;
    formula: string | null;
    unit: string | null;
    waste_pct: string;
    base_qty: number | null;
    computed_qty: number | null;
    formula_error: string | null;
    unit_price: number | null;
    line_cost: number | null;
    supplier_id: number | null;
    supplier_name: string | null;
    ordered: boolean;
    on_site: boolean;
    notes: string | null;
}

export interface CategoryTotal {
    category: string;
    total: number;
}

export interface ProjectCostSummary {
    categories: CategoryTotal[];
    grand_total: number;
    priced_count: number;
    unpriced_count: number;
}

export function formatQty(value: number | null): string {
    if (value === null) return '—';
    return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function formatMoney(value: number | null): string {
    if (value === null) return '—';
    return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export const STATUS_VARIANT: Record<ProjectStatus, 'secondary' | 'default' | 'outline'> = {
    lead: 'outline',
    active: 'default',
    complete: 'secondary',
};

export type PhotoStage = 'before' | 'during' | 'after';

export const PHOTO_STAGES: PhotoStage[] = ['before', 'during', 'after'];

export const STAGE_LABEL: Record<PhotoStage, string> = {
    before: 'Before',
    during: 'During',
    after: 'After',
};

/** A project photo as the project pages receive it. */
export interface ProjectPhoto {
    id: number;
    thumb_url: string;
    full_url: string;
    stage: PhotoStage;
    caption: string | null;
    taken_on: string; // YYYY-MM-DD
    uploader: string | null;
    log_id: number | null;
    original_name: string;
    can_edit: boolean;
}

/** The project fields every project tab shows in its header. */
export interface ProjectHeaderInfo {
    id: number;
    name: string;
    client_name: string | null;
    address?: string | null;
    status?: ProjectStatus;
}
