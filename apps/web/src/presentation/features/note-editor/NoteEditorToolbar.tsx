import type { Editor } from '@tiptap/react';
import {
  Bold,
  Code,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/utils.ts';
import { CALLOUT_TYPES, type CalloutType } from './markdown.ts';

export type EditorMode = 'rich' | 'markdown';

export interface NoteEditorToolbarProps {
  editor: Editor | null;
  mode: EditorMode;
  onChangeMode: (mode: EditorMode) => void;
  onInsertBacklink?: (target: string) => void;
}

interface ToolbarButtonProps {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({
  active = false,
  disabled = false,
  label,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35',
        active && 'bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary',
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />;
}

export function NoteEditorToolbar({
  editor,
  mode,
  onChangeMode,
  onInsertBacklink,
}: NoteEditorToolbarProps) {
  const [calloutMenuOpen, setCalloutMenuOpen] = useState(false);

  const handleBacklinkClick = () => {
    if (!editor) return;
    const raw = window.prompt('Link to note title (e.g. Homepage copy refresh):');
    const target = raw?.trim();
    if (!target) return;
    editor.chain().focus().insertBacklink(target).run();
    onInsertBacklink?.(target);
  };

  const handleCalloutSelect = (type: CalloutType) => {
    if (!editor) return;
    editor.chain().focus().toggleCallout(type).run();
    setCalloutMenuOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/20 px-3 py-1.5">
      <div className="flex flex-wrap items-center gap-0.5">
        {mode === 'rich' && editor ? (
          <>
            <ToolbarButton
              label="Bold"
              active={editor.isActive('bold')}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Italic"
              active={editor.isActive('italic')}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Strikethrough"
              active={editor.isActive('strike')}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Inline code"
              active={editor.isActive('code')}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Divider />

            <ToolbarButton
              label="Heading 1"
              active={editor.isActive('heading', { level: 1 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
            >
              <Heading1 className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Heading 2"
              active={editor.isActive('heading', { level: 2 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
            >
              <Heading2 className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Heading 3"
              active={editor.isActive('heading', { level: 3 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 3 }).run()
              }
            >
              <Heading3 className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Divider />

            <ToolbarButton
              label="Bullet list"
              active={editor.isActive('bulletList')}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Numbered list"
              active={editor.isActive('orderedList')}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Checklist"
              active={editor.isActive('taskList')}
              onClick={() => editor.chain().focus().toggleTaskList().run()}
            >
              <ListChecks className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Divider />

            <ToolbarButton
              label="Blockquote"
              active={editor.isActive('blockquote')}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Code block"
              active={editor.isActive('codeBlock')}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            >
              <FileCode2 className="h-3.5 w-3.5" />
            </ToolbarButton>

            <div className="relative">
              <ToolbarButton
                label="Callout"
                active={editor.isActive('callout')}
                onClick={() => setCalloutMenuOpen((open) => !open)}
              >
                <MessageSquareQuote className="h-3.5 w-3.5" />
              </ToolbarButton>
              {calloutMenuOpen && (
                <div
                  role="menu"
                  className="absolute top-8 left-0 z-20 min-w-32 rounded-md border border-border bg-popover p-1 shadow-md"
                >
                  {CALLOUT_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      role="menuitem"
                      onClick={() => handleCalloutSelect(type)}
                      className="flex w-full items-center rounded-sm px-2 py-1 text-left text-xs capitalize text-popover-foreground hover:bg-accent"
                    >
                      {type}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <ToolbarButton
              label="Insert [[Note]] backlink"
              onClick={handleBacklinkClick}
            >
              <Link2 className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Horizontal rule"
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
            >
              <Minus className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Divider />

            <ToolbarButton
              label="Undo"
              disabled={!editor.can().undo()}
              onClick={() => editor.chain().focus().undo().run()}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Redo"
              disabled={!editor.can().redo()}
              onClick={() => editor.chain().focus().redo().run()}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </ToolbarButton>
          </>
        ) : (
          <span className="px-1.5 text-xs text-muted-foreground">
            Raw Markdown source
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center rounded-md border border-border bg-background p-0.5 text-xs">
        <button
          type="button"
          onClick={() => onChangeMode('rich')}
          className={cn(
            'rounded-sm px-2 py-0.5 font-medium transition-colors',
            mode === 'rich'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          Rich
        </button>
        <button
          type="button"
          onClick={() => onChangeMode('markdown')}
          className={cn(
            'rounded-sm px-2 py-0.5 font-medium transition-colors',
            mode === 'markdown'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          Markdown
        </button>
      </div>
    </div>
  );
}
