import { useQueryClient } from '@tanstack/react-query';
import { EditorContent, useEditor } from '@tiptap/react';
import {
  AlertTriangle,
  Check,
  Maximize2,
  Minimize2,
  Save,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  VersionConflictError,
  type ActorRef,
  type Audience,
  type Column,
  type CustomFieldDefinition,
  type CustomFieldsMap,
  type CustomFieldValue,
  type HandoffState,
  type NoteCard,
  type Priority,
} from '../../../domain/index.ts';
import { useNoteboardService } from '../../context/appServices.ts';
import { Button } from '../../components/ui/button.tsx';
import { DEFAULT_LOCAL_ACTOR } from '../../hooks/useNoteboardMutations.ts';
import { noteboardQueryKeys } from '../../hooks/useNoteboardQueries.ts';
import { cn } from '../../lib/utils.ts';
import { sameCustomFields } from './customFields.ts';
import { createNoteEditorExtensions } from './extensions.ts';
import {
  docToMarkdown,
  extractBacklinks,
  markdownToDoc,
  sanitizeUrl,
} from './markdown.ts';
import {
  NoteEditorToolbar,
  type EditorMode,
} from './NoteEditorToolbar.tsx';
import { NoteMetadataPanel } from './NoteMetadataPanel.tsx';

export type NoteEditorViewMode = 'modal' | 'fullpage';

export interface NoteEditorModalProps {
  note: NoteCard;
  columns: Column[];
  boardNotes: NoteCard[];
  customFieldDefinitions: CustomFieldDefinition[];
  initialViewMode?: NoteEditorViewMode;
  onClose: () => void;
  onOpenNote: (noteId: string) => void;
  onDeleteCustomFieldDefinition: (fieldId: string) => void;
}

function sameTags(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((tag, idx) => tag === b[idx]);
}

function collectAvailableActors(boardNotes: NoteCard[]): ActorRef[] {
  const byId = new Map<string, ActorRef>();
  byId.set(DEFAULT_LOCAL_ACTOR.id, DEFAULT_LOCAL_ACTOR);
  for (const item of boardNotes) {
    byId.set(item.author.id, item.author);
    if (item.assignee) {
      byId.set(item.assignee.id, item.assignee);
    }
  }
  return Array.from(byId.values());
}

export function NoteEditorModal({
  note,
  columns,
  boardNotes,
  customFieldDefinitions,
  initialViewMode = 'modal',
  onClose,
  onOpenNote,
  onDeleteCustomFieldDefinition,
}: NoteEditorModalProps) {
  const noteboard = useNoteboardService();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] =
    useState<NoteEditorViewMode>(initialViewMode);
  const [editorMode, setEditorMode] = useState<EditorMode>('rich');

  const [title, setTitle] = useState(note.title);
  const [markdown, setMarkdown] = useState(note.markdown);
  const [columnId, setColumnId] = useState(note.columnId);
  const [assignee, setAssignee] = useState<ActorRef | undefined>(note.assignee);
  const [audience, setAudience] = useState<Audience>(note.audience);
  const [handoffState, setHandoffState] = useState<HandoffState>(
    note.handoffState,
  );
  const [priority, setPriority] = useState<Priority>(note.priority);
  const [tags, setTags] = useState<string[]>(note.tags);
  const [customFields, setCustomFields] = useState<CustomFieldsMap>(
    note.customFields ?? {},
  );

  const [baseVersion, setBaseVersion] = useState(note.version);
  const [baseSnapshot, setBaseSnapshot] = useState<NoteCard>(note);
  const [saveState, setSaveState] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictNote, setConflictNote] = useState<NoteCard | null>(null);

  const isInternalSyncRef = useRef(false);

  const availableActors = useMemo(
    () => collectAvailableActors(boardNotes),
    [boardNotes],
  );

  const backlinks = useMemo(() => extractBacklinks(markdown), [markdown]);

  const isDirty = useMemo(() => {
    return (
      title.trim() !== baseSnapshot.title ||
      markdown !== baseSnapshot.markdown ||
      columnId !== baseSnapshot.columnId ||
      assignee?.id !== baseSnapshot.assignee?.id ||
      audience !== baseSnapshot.audience ||
      handoffState !== baseSnapshot.handoffState ||
      priority !== baseSnapshot.priority ||
      !sameTags(tags, baseSnapshot.tags) ||
      !sameCustomFields(customFields, baseSnapshot.customFields)
    );
  }, [
    title,
    markdown,
    columnId,
    assignee,
    audience,
    handoffState,
    priority,
    tags,
    customFields,
    baseSnapshot,
  ]);

  const handleOpenLinkedNote = useCallback(
    (target: string) => {
      const matched = boardNotes.find(
        (item) =>
          item.title.toLowerCase() === target.toLowerCase() ||
          item.id === target,
      );
      if (matched) {
        onOpenNote(matched.id);
      }
    },
    [boardNotes, onOpenNote],
  );

  const extensions = useMemo(
    () =>
      createNoteEditorExtensions({
        onBacklinkClick: handleOpenLinkedNote,
      }),
    [handleOpenLinkedNote],
  );

  const editor = useEditor({
    extensions,
    content: markdownToDoc(note.markdown),
    editorProps: {
      attributes: {
        class: 'note-editor-content',
        'aria-label': 'Note markdown editor',
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      if (isInternalSyncRef.current) return;
      const serialized = docToMarkdown(activeEditor.getJSON());
      setMarkdown(serialized);
      setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
    },
  });

  const applySnapshot = useCallback(
    (next: NoteCard) => {
      setTitle(next.title);
      setMarkdown(next.markdown);
      setColumnId(next.columnId);
      setAssignee(next.assignee);
      setAudience(next.audience);
      setHandoffState(next.handoffState);
      setPriority(next.priority);
      setTags(next.tags);
      setCustomFields(next.customFields ?? {});
      setBaseVersion(next.version);
      setBaseSnapshot(next);
      setConflictNote(null);
      setErrorMessage(null);
      setSaveState('idle');

      if (editor) {
        isInternalSyncRef.current = true;
        editor.commands.setContent(markdownToDoc(next.markdown), {
          emitUpdate: false,
        });
        isInternalSyncRef.current = false;
      }
    },
    [editor],
  );

  // Derive external conflict without calling setState in an effect.
  const activeConflictNote =
    conflictNote ?? (note.version > baseVersion && isDirty ? note : null);

  // Keep the editor in sync if the note updates externally while clean.
  useEffect(() => {
    if (note.version > baseVersion && !isDirty) {
      queueMicrotask(() => {
        applySnapshot(note);
      });
    }
  }, [note, baseVersion, isDirty, applySnapshot]);

  const handleSwitchMode = (nextMode: EditorMode) => {
    if (nextMode === editorMode) return;
    if (nextMode === 'rich' && editor) {
      isInternalSyncRef.current = true;
      editor.commands.setContent(markdownToDoc(markdown), {
        emitUpdate: false,
      });
      isInternalSyncRef.current = false;
    } else if (nextMode === 'markdown' && editor) {
      setMarkdown(docToMarkdown(editor.getJSON()));
    }
    setEditorMode(nextMode);
  };

  const handleSave = useCallback(
    async (overrideVersion?: number) => {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) {
        setErrorMessage('Title cannot be empty.');
        return;
      }

      const currentMarkdown =
        editorMode === 'rich' && editor
          ? docToMarkdown(editor.getJSON())
          : markdown;

      setSaveState('saving');
      setErrorMessage(null);

      try {
        let updated = await noteboard.updateNote({
          noteId: baseSnapshot.id,
          expectedVersion: overrideVersion ?? baseVersion,
          actor: DEFAULT_LOCAL_ACTOR,
          title: trimmedTitle,
          markdown: currentMarkdown,
          assignee,
          audience,
          handoffState,
          priority,
          tags,
          customFields,
          summary: 'Updated in note editor',
          channel: 'web',
        });

        if (columnId !== updated.columnId) {
          updated = await noteboard.moveCard({
            noteId: updated.id,
            targetColumnId: columnId,
            actor: DEFAULT_LOCAL_ACTOR,
            channel: 'web',
          });
        }

        setBaseVersion(updated.version);
        setBaseSnapshot(updated);
        setMarkdown(updated.markdown);
        setTitle(updated.title);
        setConflictNote(null);
        setSaveState('saved');

        void queryClient.invalidateQueries({
          queryKey: noteboardQueryKeys.notes({ boardId: updated.boardId }),
        });
      } catch (err) {
        if (err instanceof VersionConflictError) {
          setConflictNote(err.latestNote);
          setSaveState('error');
          setErrorMessage(null);
        } else {
          setSaveState('error');
          setErrorMessage(
            err instanceof Error ? err.message : 'Failed to save changes.',
          );
        }
      }
    },
    [
      title,
      editorMode,
      editor,
      markdown,
      noteboard,
      baseSnapshot.id,
      baseVersion,
      assignee,
      audience,
      handoffState,
      priority,
      tags,
      customFields,
      columnId,
      queryClient,
    ],
  );

  // Global keyboard shortcut: Cmd/Ctrl+S to save.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void handleSave();
      } else if (event.key === 'Escape' && viewMode === 'modal') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave, onClose]);

  const handleEditorAreaClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const anchorEl = target?.closest<HTMLAnchorElement>('a[href]');
    if (anchorEl) {
      const safeUrl = sanitizeUrl(anchorEl.getAttribute('href') ?? '');
      event.preventDefault();
      if (safeUrl) {
        window.open(safeUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    const backlinkEl = target?.closest<HTMLElement>('[data-backlink]');
    if (!backlinkEl) return;
    const linkTarget = backlinkEl.getAttribute('data-backlink');
    if (linkTarget) {
      handleOpenLinkedNote(linkTarget);
    }
  };

  const isFullPage = viewMode === 'fullpage';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit note: ${title || note.title}`}
      className={cn(
        'fixed inset-0 z-50 flex',
        isFullPage
          ? 'bg-background'
          : 'items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-6',
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-col overflow-hidden bg-background text-foreground',
          isFullPage
            ? 'h-full w-full'
            : 'h-[88vh] w-full max-w-5xl rounded-xl border border-border shadow-2xl',
        )}
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <input
              type="text"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
              }}
              aria-label="Note title"
              placeholder="Note title…"
              className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1 text-base font-semibold tracking-tight outline-none focus:bg-muted/40 focus:ring-2 focus:ring-ring sm:text-lg"
            />
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {saveState === 'saving' && (
              <span className="text-xs text-muted-foreground">Saving…</span>
            )}
            {saveState === 'saved' && !isDirty && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Saved
              </span>
            )}
            {isDirty && saveState !== 'saving' && (
              <span className="text-xs text-amber-600 dark:text-amber-400">
                Unsaved
              </span>
            )}

            <Button
              size="sm"
              onClick={() => void handleSave()}
              disabled={saveState === 'saving' || !isDirty}
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() =>
                setViewMode((current) =>
                  current === 'modal' ? 'fullpage' : 'modal',
                )
              }
              aria-label={
                isFullPage ? 'Switch to modal view' : 'Expand to full page'
              }
              title={isFullPage ? 'Switch to modal view' : 'Expand to full page'}
            >
              {isFullPage ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close note editor"
              title="Close"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Conflict banner */}
        {activeConflictNote && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/40 bg-amber-500/12 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                This note was modified externally (v{activeConflictNote.version}{' '}
                vs your v{baseVersion}). Choose how to resolve before saving.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => applySnapshot(activeConflictNote)}
              >
                Load latest (v{activeConflictNote.version})
              </Button>
              <Button
                size="sm"
                onClick={() => void handleSave(activeConflictNote.version)}
              >
                Overwrite with mine
              </Button>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
          >
            {errorMessage}
          </div>
        )}

        {/* Body + Metadata panel */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <NoteEditorToolbar
              editor={editor}
              mode={editorMode}
              onChangeMode={handleSwitchMode}
            />

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-8">
              {editorMode === 'rich' ? (
                <div onClick={handleEditorAreaClick} className="mx-auto max-w-3xl">
                  <EditorContent editor={editor} />
                </div>
              ) : (
                <textarea
                  value={markdown}
                  onChange={(event) => {
                    setMarkdown(event.target.value);
                    setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
                  }}
                  aria-label="Raw Markdown source"
                  placeholder="Write Markdown here…"
                  className="mx-auto block h-full min-h-[320px] w-full max-w-3xl resize-none rounded-lg border border-input bg-card p-4 font-mono text-sm leading-relaxed text-card-foreground outline-none focus:ring-2 focus:ring-ring"
                />
              )}
            </div>
          </div>

          <div className="min-h-0 overflow-y-auto md:flex md:shrink-0">
            <NoteMetadataPanel
              note={baseSnapshot}
              columns={columns}
              availableActors={availableActors}
              columnId={columnId}
              assignee={assignee}
              audience={audience}
              handoffState={handoffState}
              priority={priority}
              tags={tags}
              customFieldDefinitions={customFieldDefinitions}
              customFieldValues={customFields}
              backlinks={backlinks}
              boardNotes={boardNotes}
              onChangeColumn={setColumnId}
              onChangeAssignee={setAssignee}
              onChangeAudience={setAudience}
              onChangeHandoffState={setHandoffState}
              onChangePriority={setPriority}
              onChangeTags={setTags}
              onChangeCustomFieldValue={(
                fieldId: string,
                value: CustomFieldValue,
              ) => {
                setCustomFields((prev) => ({ ...prev, [fieldId]: value }));
                setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
              }}
              onDeleteCustomFieldDefinition={onDeleteCustomFieldDefinition}
              onOpenLinkedNote={handleOpenLinkedNote}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
