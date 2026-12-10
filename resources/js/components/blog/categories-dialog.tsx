import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { type BlogCategory } from '@/types/blog';
import { router, useForm } from '@inertiajs/react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';

interface CategoriesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    categories: BlogCategory[];
}

export function CategoriesDialog({ open, onOpenChange, categories }: CategoriesDialogProps) {
    const [confirm, confirmDialog] = useConfirm();
    const addForm = useForm({ name: '' });
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [editError, setEditError] = useState<string | undefined>();

    const add = (e: FormEvent) => {
        e.preventDefault();
        addForm.post(route('admin.blog.categories.store'), {
            preserveScroll: true,
            onSuccess: () => addForm.reset(),
        });
    };

    const startEdit = (category: BlogCategory) => {
        setEditingId(category.id);
        setEditName(category.name);
        setEditError(undefined);
    };

    const saveEdit = (e: FormEvent) => {
        e.preventDefault();
        if (editingId === null) return;
        router.put(
            route('admin.blog.categories.update', editingId),
            { name: editName },
            {
                preserveScroll: true,
                onSuccess: () => setEditingId(null),
                onError: (errors) => setEditError(errors.name),
            },
        );
    };

    const remove = async (category: BlogCategory) => {
        const ok = await confirm({
            title: `Delete "${category.name}"?`,
            description: category.posts_count ? `Its ${category.posts_count} post(s) are kept, without a category.` : 'No posts use this category.',
            confirmLabel: 'Delete',
            destructive: true,
        });
        if (ok) router.delete(route('admin.blog.categories.destroy', category.id), { preserveScroll: true });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Categories</DialogTitle>
                    <DialogDescription>Group posts on the website. Renaming keeps the category's web address.</DialogDescription>
                </DialogHeader>

                <form onSubmit={add} className="space-y-1">
                    <div className="flex gap-2">
                        <Input
                            placeholder="New category, e.g. Remodeling Tips"
                            value={addForm.data.name}
                            onChange={(e) => addForm.setData('name', e.target.value)}
                        />
                        <Button type="submit" className="gap-1.5" disabled={addForm.processing || addForm.data.name.trim() === ''}>
                            <Plus className="h-4 w-4" /> Add
                        </Button>
                    </div>
                    <InputError message={addForm.errors.name} />
                </form>

                <ul className="divide-border max-h-80 divide-y overflow-y-auto rounded-md border">
                    {categories.length === 0 && <li className="text-muted-foreground px-3 py-6 text-center text-sm">No categories yet.</li>}
                    {categories.map((category) => (
                        <li key={category.id} className="px-3 py-2">
                            {editingId === category.id ? (
                                <form onSubmit={saveEdit} className="space-y-1">
                                    <div className="flex items-center gap-1">
                                        <Input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} className="h-8" />
                                        <Button type="submit" size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="Save">
                                            <Check className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            className="h-8 w-8 p-0"
                                            aria-label="Cancel"
                                            onClick={() => setEditingId(null)}
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <InputError message={editError} />
                                </form>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <span className="flex-1 text-sm font-medium">{category.name}</span>
                                    <span className="text-muted-foreground text-xs tabular-nums">{category.posts_count ?? 0} posts</span>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-8 w-8 p-0"
                                        aria-label={`Rename ${category.name}`}
                                        onClick={() => startEdit(category)}
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className="text-destructive h-8 w-8 p-0"
                                        aria-label={`Delete ${category.name}`}
                                        onClick={() => remove(category)}
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
                {confirmDialog}
            </DialogContent>
        </Dialog>
    );
}
