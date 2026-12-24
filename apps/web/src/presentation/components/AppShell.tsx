import { Moon, Sun } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NoteCard } from '../../domain/index.ts';
import { KanbanBoard } from '../features/board/index.ts';
import {
  AddCustomFieldModal,
  NoteEditorModal,
} from '../features/note-editor/index.ts';
import { sortColumns } from '../features/board/kanbanHelpers.ts';
import { useSaveBoardMutation } from '../hooks/useNoteboardMutations.ts';
import {
  useBoardsQuery,
  useNotesQuery,
  useWorkspacesQuery,
} from '../hooks/useNoteboardQueries.ts';
import { useThemeSync } from '../hooks/useThemeSync.ts';
import { useUiStore, type SidebarFilter } from '../stores/uiStore.ts';
import { AppSidebar } from './AppSidebar.tsx';
import { Badge } from './ui/badge.tsx';
import { Button } from './ui/button.tsx';

function filterNotes(notes: NoteCard[], filter: SidebarFilter): NoteCard[] {
  if (filter === 'in_review') {
    return notes.filter((note) => note.handoffState === 'needs_human_review');
  }
  if (filter === 'assigned') {
    return notes.filter((note) => Boolean(note.assignee));
  }
  return notes;
}

function getFilterLabel(filter: SidebarFilter): string {
  if (filter === 'in_review') return 'In Review';
  if (filter === 'assigned') return 'Assigned';
  return 'All Cards';
}

export function AppShell() {
  useThemeSync();

  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const storedWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const storedBoardId = useUiStore((s) => s.activeBoardId);
  const setActiveBoardId = useUiStore((s) => s.setActiveBoardId);
  const activeFilter = useUiStore((s) => s.activeFilter);
  const setActiveFilter = useUiStore((s) => s.setActiveFilter);

  const workspacesQuery = useWorkspacesQuery();
  const workspaces = workspacesQuery.data ?? [];
  const activeWorkspaceId =
    storedWorkspaceId && workspaces.some((w) => w.id === storedWorkspaceId)
      ? storedWorkspaceId
      : (workspaces[0]?.id ?? null);

  const boardsQuery = useBoardsQuery(activeWorkspaceId ?? undefined);
  const boards = boardsQuery.data ?? [];
  const activeBoard =
    (storedBoardId && boards.find((b) => b.id === storedBoardId)) ||
    boards[0] ||
    null;

  const notesQuery = useNotesQuery(
    activeBoard ? { boardId: activeBoard.id } : undefined,
  );
  const saveBoardMutation = useSaveBoardMutation();

  const [isEditingBoardTitle, setIsEditingBoardTitle] = useState(false);
  const [boardTitleDraft, setBoardTitleDraft] = useState('');
  const boardTitleInputRef = useRef<HTMLInputElement | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [isAddCustomFieldOpen, setIsAddCustomFieldOpen] = useState(false);

  useEffect(() => {
    if (isEditingBoardTitle) {
      boardTitleInputRef.current?.focus();
      boardTitleInputRef.current?.select();
    }
  }, [isEditingBoardTitle]);

  const handleRenameBoard = (boardId: string, title: string) => {
    const target = boards.find((board) => board.id === boardId);
    if (!target) return;
    saveBoardMutation.mutate({
      board: {
        ...target,
        title,
      },
    });
  };

  const commitActiveBoardTitle = () => {
    setIsEditingBoardTitle(false);
    if (!activeBoard) return;
    const trimmed = boardTitleDraft.trim();
    if (trimmed && trimmed !== activeBoard.title) {
      handleRenameBoard(activeBoard.id, trimmed);
    }
  };

  const filterCounts = useMemo(() => {
    const boardNotes = activeBoard ? (notesQuery.data ?? []) : [];
    return {
      all: boardNotes.length,
      inReview: boardNotes.filter(
        (n) => n.handoffState === 'needs_human_review',
      ).length,
      assigned: boardNotes.filter((n) => Boolean(n.assignee)).length,
    };
  }, [activeBoard, notesQuery.data]);

  const allBoardNotes = useMemo(
    () => (activeBoard ? (notesQuery.data ?? []) : []),
    [activeBoard, notesQuery.data],
  );

  const activeNote = useMemo(() => {
    if (!activeNoteId) return null;
    return allBoardNotes.find((note) => note.id === activeNoteId) ?? null;
  }, [activeNoteId, allBoardNotes]);

  const sortedBoardColumns = useMemo(
    () => (activeBoard ? sortColumns(activeBoard.columns) : []),
    [activeBoard],
  );

  const visibleNotes = useMemo(
    () => filterNotes(allBoardNotes, activeFilter),
    [allBoardNotes, activeFilter],
  );

  const isLoading =
    workspacesQuery.isLoading || boardsQuery.isLoading || notesQuery.isLoading;
  const error = workspacesQuery.error ?? boardsQuery.error ?? notesQuery.error;

  return (
    <div className="flex h-screen overflow-hidden bg-board text-foreground">
      <AppSidebar
        workspaces={workspaces}
        boards={boards}
        activeWorkspaceId={activeWorkspaceId}
        activeBoardId={activeBoard?.id ?? null}
        activeFilter={activeFilter}
        collapsed={sidebarCollapsed}
        filterCounts={filterCounts}
        onToggleCollapse={toggleSidebar}
        onSelectWorkspace={setActiveWorkspaceId}
        onSelectBoard={setActiveBoardId}
        onRenameBoard={handleRenameBoard}
        onSelectFilter={setActiveFilter}
        onOpenAddCustomField={() => setIsAddCustomFieldOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-border/70 bg-background/80 px-4 backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            {activeBoard && isEditingBoardTitle ? (
              <input
                ref={boardTitleInputRef}
                type="text"
                value={boardTitleDraft}
                aria-label="Edit active board name"
                onChange={(event) => setBoardTitleDraft(event.target.value)}
                onBlur={commitActiveBoardTitle}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    commitActiveBoardTitle();
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    setIsEditingBoardTitle(false);
                  }
                }}
                className="min-w-0 rounded-md border border-input bg-card px-2 py-0.5 text-sm font-semibold tracking-tight outline-none focus:ring-2 focus:ring-ring sm:text-base"
              />
            ) : activeBoard ? (
              <button
                type="button"
                onClick={() => {
                  setBoardTitleDraft(activeBoard.title);
                  setIsEditingBoardTitle(true);
                }}
                title="Click to rename board"
                className="truncate rounded-md px-1.5 py-0.5 text-left text-sm font-semibold tracking-tight transition-colors hover:bg-accent sm:text-base"
              >
                {activeBoard.title}
              </button>
            ) : (
              <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
                Noteboard
              </h1>
            )}
            {activeFilter !== 'all' && (
              <Badge variant="default">{getFilterLabel(activeFilter)}</Badge>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              title={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
          </div>
        </header>

        <main className="flex-1 overflow-x-auto overflow-y-hidden p-4">
          {error && (
            <div
              role="alert"
              className="max-w-lg rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
            >
              Failed to load board:{' '}
              {error instanceof Error ? error.message : String(error)}
            </div>
          )}

          {!error && isLoading && (
            <p className="text-sm text-muted-foreground">Loading board…</p>
          )}

          {!error && !isLoading && !activeBoard && (
            <div className="rounded-xl border border-dashed border-border bg-card/60 p-8 text-center">
              <p className="text-sm text-muted-foreground">
                No boards in this workspace yet.
              </p>
            </div>
          )}

          {!error && !isLoading && activeBoard && (
            <KanbanBoard
              board={activeBoard}
              notes={visibleNotes}
              allBoardNotes={allBoardNotes}
              onSelectCard={setActiveNoteId}
            />
          )}
        </main>
      </div>

      {activeBoard && activeNote && (
        <NoteEditorModal
          key={activeNote.id}
          note={activeNote}
          columns={sortedBoardColumns}
          boardNotes={allBoardNotes}
          customFieldDefinitions={activeBoard.customFields ?? []}
          onClose={() => setActiveNoteId(null)}
          onOpenNote={(nextNoteId) => setActiveNoteId(nextNoteId)}
          onDeleteCustomFieldDefinition={(fieldId) => {
            saveBoardMutation.mutate({
              board: {
                ...activeBoard,
                customFields: (activeBoard.customFields ?? []).filter(
                  (field) => field.id !== fieldId,
                ),
              },
            });
          }}
        />
      )}

      {activeBoard && isAddCustomFieldOpen && (
        <AddCustomFieldModal
          boardTitle={activeBoard.title}
          onAdd={(definition) => {
            saveBoardMutation.mutate({
              board: {
                ...activeBoard,
                customFields: [...(activeBoard.customFields ?? []), definition],
              },
            });
          }}
          onClose={() => setIsAddCustomFieldOpen(false)}
        />
      )}
    </div>
  );
}
