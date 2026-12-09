// Colors a board column can take. Shared by the CRM pipeline and the dev board so both look alike.
export const COLUMN_COLORS = [
    { label: 'Stone', value: '#8b8177' },
    { label: 'Clay', value: '#a95b49' },
    { label: 'Copper', value: '#b16d44' },
    { label: 'Ochre', value: '#a98445' },
    { label: 'Olive', value: '#788252' },
    { label: 'Sage', value: '#748674' },
    { label: 'Denim', value: '#627985' },
    { label: 'Plum', value: '#856a7b' },
    { label: 'Rose', value: '#a67476' },
    { label: 'Sand', value: '#c3ad8b' },
    { label: 'Brick', value: '#91463f' },
    { label: 'Peach', value: '#cb9276' },
    { label: 'Mustard', value: '#c2a24d' },
    { label: 'Moss', value: '#5f784d' },
    { label: 'Muted Teal', value: '#478681' },
    { label: 'Steel Blue', value: '#5579a3' },
    { label: 'Lavender', value: '#9383ab' },
    { label: 'Berry', value: '#995c76' },
];

/** Background tint for a colored column, mixed into the column's base color (set as --column-base). */
export const columnTint = (color: string) => `color-mix(in srgb, ${color} 28%, var(--column-base))`;
