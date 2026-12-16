import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CornerstoneLots } from '@/types/home-models';
import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

/** Cornerstone Estates lot counts: the website's "Only 23 lots left" and lot figures. */
export function LotsCard({ lots }: { lots: CornerstoneLots }) {
    const form = useForm({ total: lots.total, available: lots.available });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.put(route('admin.home-models.lots'), { preserveScroll: true });
    };

    return (
        <Card className="p-5">
            <form onSubmit={submit} className="flex flex-wrap items-end gap-4">
                <div className="mr-auto min-w-[14rem]">
                    <h2 className="font-semibold">Cornerstone Estates lots</h2>
                    <p className="text-muted-foreground text-sm">Shown on the home page, Find a Home and Cornerstone Estates.</p>
                </div>
                <div className="grid gap-1">
                    <Label htmlFor="lots-available">Lots available</Label>
                    <Input
                        id="lots-available"
                        type="number"
                        min={0}
                        className="w-28"
                        value={form.data.available}
                        onChange={(e) => form.setData('available', Number(e.target.value))}
                    />
                </div>
                <div className="grid gap-1">
                    <Label htmlFor="lots-total">Total lots</Label>
                    <Input
                        id="lots-total"
                        type="number"
                        min={0}
                        className="w-28"
                        value={form.data.total}
                        onChange={(e) => form.setData('total', Number(e.target.value))}
                    />
                </div>
                <Button type="submit" disabled={form.processing || !form.isDirty}>
                    Save lots
                </Button>
            </form>
            <InputError message={form.errors.available ?? form.errors.total} className="mt-2" />
        </Card>
    );
}
