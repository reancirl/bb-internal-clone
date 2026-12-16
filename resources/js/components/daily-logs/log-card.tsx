import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDay } from '@/lib/dates';
import { type LogEntry } from '@/types/daily-logs';
import { Link } from '@inertiajs/react';
import { AlertTriangle, CloudSun, Pencil, Thermometer, Trash2, Users } from 'lucide-react';

/**
 * One daily log: date, weather, notes, photos, issues and author. Set
 * `showProject` in feeds that mix projects.
 */
export function LogCard({
    log,
    showProject = false,
    onEdit,
    onDelete,
    onOpenPhoto,
}: {
    log: LogEntry;
    showProject?: boolean;
    onEdit?: (log: LogEntry) => void;
    onDelete?: (log: LogEntry) => void;
    onOpenPhoto: (log: LogEntry, index: number) => void;
}) {
    return (
        <Card>
            <CardContent className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{formatDay(log.log_date)}</span>
                        {showProject && (
                            <Link href={route('projects.daily-logs', log.project_id)} className="text-blue-600 hover:underline dark:text-blue-400">
                                {log.project_name}
                            </Link>
                        )}
                        {log.weather && (
                            <Badge variant="secondary" className="gap-1">
                                <CloudSun className="h-3 w-3" />
                                {log.weather}
                            </Badge>
                        )}
                        {log.temperature_f !== null && (
                            <Badge variant="secondary" className="gap-1 tabular-nums">
                                <Thermometer className="h-3 w-3" />
                                {log.temperature_f}°F
                            </Badge>
                        )}
                    </div>
                    {log.editable && (onEdit || onDelete) && (
                        <div className="flex gap-0.5">
                            {onEdit && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-muted-foreground h-7 w-7"
                                    aria-label="Edit log"
                                    onClick={() => onEdit(log)}
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                </Button>
                            )}
                            {onDelete && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-muted-foreground hover:text-destructive h-7 w-7"
                                    aria-label="Delete log"
                                    onClick={() => onDelete(log)}
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            )}
                        </div>
                    )}
                </div>

                <p className="text-sm whitespace-pre-wrap">{log.notes}</p>

                {log.photos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                        {log.photos.map((photo, i) => (
                            <button
                                key={photo.id}
                                type="button"
                                onClick={() => onOpenPhoto(log, i)}
                                className="focus-visible:ring-ring overflow-hidden rounded-md border transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:outline-none"
                            >
                                <img
                                    src={route('daily-logs.photos.thumb', photo.id)}
                                    alt="Jobsite photo"
                                    loading="lazy"
                                    className="h-20 w-20 object-cover"
                                />
                            </button>
                        ))}
                    </div>
                )}

                {log.issues && (
                    <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="whitespace-pre-wrap">{log.issues}</span>
                    </div>
                )}

                <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
                    <span>by {log.author}</span>
                    {log.crew_present && (
                        <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {log.crew_present}
                        </span>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
