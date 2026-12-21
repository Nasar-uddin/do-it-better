import { useQueryClient } from '@tanstack/react-query';
import { EditorContent, useEditor } from '@tiptap/react';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { NoteCard } from '../../../domain/index.ts';
import { useNoteboardService } from '../../context/appServices.ts';
import { DEFAULT_LOCAL_ACTOR } from '../../hooks/useNoteboardMutations.ts';
import { noteboardQueryKeys } from '../../hooks/useNoteboardQueries.ts';
import { createNoteEditorExtensions } from '../note-editor/extensions.ts';
import {
  docToMarkdown,
  markdownToDoc,
  sanitizeUrl,
} from '../note-editor/markdown.ts';
import {
  NoteEditorToolbar,
  type EditorMode,
} from '../note-editor/NoteEditorToolbar.tsx';

interface FloatingCardEditorProps {
  note: NoteCard;
  onClose: () => void;
}

function FloatingCardEditor({ note, onClose }: FloatingCardEditorProps) {
  const noteboard = useNoteboardService();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<EditorMode>('rich');
  const [title, setTitle] = useState(note.title);
  const [markdown, setMarkdown] = useState(note.markdown);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  const versionRef = useRef(note.version);
  const lastSavedRef = useRef({ title: note.title, markdown: note.markdown });
  const isInternalSyncRef = useRef(false);

  const extensions = useMemo(
    () =>
      createNoteEditorExtensions({
        placeholder: 'Write notes here…',
      }),
    [],
  );

  const editor = useEditor({
    extensions,
    content: markdownToDoc(note.markdown),
    editorProps: {
      attributes: {
        class: 'note-editor-content',
        'aria-label': 'Card note body',
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      if (isInternalSyncRef.current) return;
      setMarkdown(docToMarkdown(activeEditor.getJSON()));
    },
  });

  useEffect(() => {
    if (note.version > versionRef.current) {
      versionRef.current = note.version;
    }
  }, [note.version]);

  useEffect(() => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      return;
    }
    if (
      trimmedTitle === lastSavedRef.current.title &&
      markdown === lastSavedRef.current.markdown
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setStatus('saving');
      noteboard
        .updateNote({
          noteId: note.id,
          expectedVersion: versionRef.current,
          actor: DEFAULT_LOCAL_ACTOR,
          title: trimmedTitle,
          markdown,
          summary: 'Edited in floating window',
          channel: 'web',
        })
        .then((updated) => {
          versionRef.current = updated.version;
          lastSavedRef.current = {
            title: updated.title,
            markdown: updated.markdown,
          };
          setStatus('saved');
          void queryClient.invalidateQueries({
            queryKey: noteboardQueryKeys.notes({ boardId: note.boardId }),
          });
        })
        .catch(() => {
          setStatus('error');
        });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [title, markdown, note.id, note.boardId, noteboard, queryClient]);

  const handleSwitchMode = (nextMode: EditorMode) => {
    if (nextMode === mode) return;
    if (nextMode === 'rich' && editor) {
      isInternalSyncRef.current = true;
      editor.commands.setContent(markdownToDoc(markdown), {
        emitUpdate: false,
      });
      isInternalSyncRef.current = false;
    } else if (nextMode === 'markdown' && editor) {
      setMarkdown(docToMarkdown(editor.getJSON()));
    }
    setMode(nextMode);
  };

  const handleEditorAreaClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const anchorEl = target?.closest<HTMLAnchorElement>('a[href]');
    if (!anchorEl) return;
    const safeUrl = sanitizeUrl(anchorEl.getAttribute('href') ?? '');
    event.preventDefault();
    if (safeUrl) {
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-label="Card title"
          className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:text-muted-foreground"
          placeholder="Card title..."
        />
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {status === 'saving'
            ? 'Saving…'
            : status === 'error'
              ? 'Save failed'
              : 'Saved'}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          Close
        </button>
      </div>

      <NoteEditorToolbar
        editor={editor}
        mode={mode}
        onChangeMode={handleSwitchMode}
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {mode === 'rich' ? (
          <div onClick={handleEditorAreaClick} className="h-full">
            <EditorContent editor={editor} />
          </div>
        ) : (
          <textarea
            value={markdown}
            onChange={(event) => setMarkdown(event.target.value)}
            aria-label="Card note body"
            placeholder="Write Markdown here…"
            className="h-full w-full resize-none rounded-md border border-input bg-card p-2.5 font-mono text-sm leading-relaxed text-card-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
        )}
      </div>
    </div>
  );
}

export interface FloatingCardPortalProps {
  pipWindow: Window;
  note: NoteCard;
  onClose: () => void;
}

export function FloatingCardPortal({
  pipWindow,
  note,
  onClose,
}: FloatingCardPortalProps) {
  const [mountNode] = useState(() => {
    const el = pipWindow.document.createElement('div');
    el.style.height = '100%';
    return el;
  });

  useEffect(() => {
    const doc = pipWindow.document;
    doc.body.appendChild(mountNode);

    const handleClose = () => {
      onClose();
    };
    pipWindow.addEventListener('pagehide', handleClose);

    return () => {
      pipWindow.removeEventListener('pagehide', handleClose);
      if (mountNode.parentNode === doc.body) {
        doc.body.removeChild(mountNode);
      }
    };
  }, [pipWindow, mountNode, onClose]);

  return createPortal(
    <FloatingCardEditor
      note={note}
      onClose={() => {
        pipWindow.close();
        onClose();
      }}
    />,
    mountNode,
  );
}
