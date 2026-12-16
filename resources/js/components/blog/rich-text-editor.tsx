import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
    Bold,
    Heading2,
    Heading3,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    type LucideIcon,
    Minus,
    Quote,
    Redo2,
    Strikethrough,
    Underline,
    Undo2,
} from 'lucide-react';
import { type FormEvent, type Ref, useImperativeHandle, useState } from 'react';

export interface RichTextEditorHandle {
    insertImage: (src: string, alt: string | null) => void;
}

interface RichTextEditorProps {
    value: string;
    onChange: (html: string) => void;
    /** Called when the toolbar's image button is pressed; the parent opens the media picker. */
    onRequestImage: () => void;
    invalid?: boolean;
    ref?: Ref<RichTextEditorHandle>;
}

/**
 * Blog body editor (TipTap). Emits HTML; the server sanitizes it again before storing, so the
 * toolbar is a convenience, not the security boundary. Headings start at H2: the title is H1.
 */
export function RichTextEditor({ value, onChange, onRequestImage, invalid, ref }: RichTextEditorProps) {
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState('');

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3, 4] },
                link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
            }),
            Image.configure({ inline: false }),
            Placeholder.configure({ placeholder: 'Write your post…' }),
        ],
        content: value,
        shouldRerenderOnTransaction: true,
        editorProps: {
            attributes: { class: 'blog-prose min-h-[22rem] px-4 py-3 focus:outline-none' },
        },
        onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
    });

    useImperativeHandle(
        ref,
        () => ({
            insertImage: (src, alt) => {
                editor
                    ?.chain()
                    .focus()
                    .setImage({ src, alt: alt ?? '' })
                    .run();
            },
        }),
        [editor],
    );

    const openLinkDialog = () => {
        setLinkUrl((editor?.getAttributes('link').href as string | undefined) ?? '');
        setLinkOpen(true);
    };

    const applyLink = (e: FormEvent) => {
        e.preventDefault();
        if (!editor) return;
        const url = linkUrl.trim();
        const chain = editor.chain().focus().extendMarkRange('link');
        if (url === '') {
            chain.unsetLink().run();
        } else {
            chain.setLink({ href: url }).run();
        }
        setLinkOpen(false);
    };

    return (
        <div className={cn('bg-background rounded-md border', invalid && 'border-destructive')}>
            {editor && <Toolbar editor={editor} onLink={openLinkDialog} onImage={onRequestImage} />}
            <EditorContent editor={editor} />

            <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Link</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={applyLink} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="link-url">Address</Label>
                            <Input
                                id="link-url"
                                autoFocus
                                placeholder="https://example.com"
                                value={linkUrl}
                                onChange={(e) => setLinkUrl(e.target.value)}
                            />
                            <p className="text-muted-foreground text-xs">Leave empty to remove the link.</p>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setLinkOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit">Apply</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function Toolbar({ editor, onLink, onImage }: { editor: Editor; onLink: () => void; onImage: () => void }) {
    const chain = () => editor.chain().focus();

    return (
        <div className="bg-muted/40 flex flex-wrap items-center gap-0.5 border-b p-1">
            <ToolButton icon={Bold} label="Bold" active={editor.isActive('bold')} onClick={() => chain().toggleBold().run()} />
            <ToolButton icon={Italic} label="Italic" active={editor.isActive('italic')} onClick={() => chain().toggleItalic().run()} />
            <ToolButton icon={Underline} label="Underline" active={editor.isActive('underline')} onClick={() => chain().toggleUnderline().run()} />
            <ToolButton icon={Strikethrough} label="Strikethrough" active={editor.isActive('strike')} onClick={() => chain().toggleStrike().run()} />
            <Divider />
            <ToolButton
                icon={Heading2}
                label="Heading"
                active={editor.isActive('heading', { level: 2 })}
                onClick={() => chain().toggleHeading({ level: 2 }).run()}
            />
            <ToolButton
                icon={Heading3}
                label="Subheading"
                active={editor.isActive('heading', { level: 3 })}
                onClick={() => chain().toggleHeading({ level: 3 }).run()}
            />
            <Divider />
            <ToolButton icon={List} label="Bulleted list" active={editor.isActive('bulletList')} onClick={() => chain().toggleBulletList().run()} />
            <ToolButton
                icon={ListOrdered}
                label="Numbered list"
                active={editor.isActive('orderedList')}
                onClick={() => chain().toggleOrderedList().run()}
            />
            <ToolButton icon={Quote} label="Quote" active={editor.isActive('blockquote')} onClick={() => chain().toggleBlockquote().run()} />
            <ToolButton icon={Minus} label="Divider line" onClick={() => chain().setHorizontalRule().run()} />
            <Divider />
            <ToolButton icon={Link2} label="Link" active={editor.isActive('link')} onClick={onLink} />
            <ToolButton icon={ImagePlus} label="Image" onClick={onImage} />
            <Divider />
            <ToolButton icon={Undo2} label="Undo" disabled={!editor.can().undo()} onClick={() => chain().undo().run()} />
            <ToolButton icon={Redo2} label="Redo" disabled={!editor.can().redo()} onClick={() => chain().redo().run()} />
        </div>
    );
}

function ToolButton({
    icon: Icon,
    label,
    active = false,
    disabled = false,
    onClick,
}: {
    icon: LucideIcon;
    label: string;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
}) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            title={label}
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            onClick={onClick}
            className={cn('h-8 w-8 p-0', active && 'bg-accent text-accent-foreground')}
        >
            <Icon className="h-4 w-4" />
        </Button>
    );
}

function Divider() {
    return <span className="bg-border mx-1 h-5 w-px" aria-hidden />;
}
