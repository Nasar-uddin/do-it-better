import { Moon, Plus, Sun } from 'lucide-react';
import { useMemo } from 'react';
import type { ActorRef, NoteCard } from '../../domain/index.ts';
import {
  useBoardsQuery,
  useNotesQuery,
  useWorkspacesQuery,
} from '../hooks/useNoteboardQueries.ts';
import { useThemeSync } from '../hooks/useThemeSync.ts';
import { cn } from '../lib/utils.ts';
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

const TAG_COLORS = [
  'bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200',
  'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
  'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
  'bg-violet-500/15 text-violet-700 dark:bg-violet-400/20 dark:text-violet-200',
  'bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
];

function getTagClass(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = (hash * 31 + tag.charCodeAt(i)) | 0;
  }
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length] ?? TAG_COLORS[0]!;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function ActorChip({ actor }: { actor: ActorRef }) {
  const isAutomated = actor.type === 'agent';
  return (
    <span
      title={actor.displayName}
      className="inline-flex items-center gap-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white',
          isAutomated ? 'bg-indigo-500' : 'bg-slate-600 dark:bg-slate-500',
        )}
      >
        {getInitials(actor.displayName)}
      </span>
      <span className="max-w-20 truncate">{actor.displayName}</span>
    </span>
  );
}

function getStatusPill(state: NoteCard['handoffState']): {
  label: string;
  className: string;
} | null {
  switch (state) {
    case 'needs_human_review':
      return {
        label: 'Review',
        className:
          'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
      };
    case 'blocked':
      return {
        label: 'Blocked',
        className:
          'bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
      };
    case 'approved':
      return {
        label: 'Done',
        className:
          'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
      };
    default:
      return null;
  }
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

  const visibleNotes = useMemo(() => {
    const boardNotes = activeBoard ? (notesQuery.data ?? []) : [];
    return filterNotes(boardNotes, activeFilter);
  }, [activeBoard, notesQuery.data, activeFilter]);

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
        onSelectFilter={setActiveFilter}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-border/70 bg-background/80 px-4 backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
              {activeBoard ? activeBoard.title : 'Noteboard'}
            </h1>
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
            <div className="flex h-full items-start gap-3 pb-2">
              {[...activeBoard.columns]
                .sort((a, b) => a.order - b.order)
                .map((column) => {
                  const columnNotes = visibleNotes
                    .filter((note) => note.columnId === column.id)
                    .sort((a, b) => a.order - b.order);

                  return (
                    <section
                      key={column.id}
                      aria-label={column.title}
                      className="flex max-h-full w-72 shrink-0 flex-col rounded-xl bg-list p-2.5 shadow-sm ring-1 ring-border/60"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2 px-1.5 pt-0.5">
                        <h2 className="truncate text-[13px] font-semibold tracking-tight text-foreground">
                          {column.title}
                        </h2>
                        <span className="text-xs font-medium text-muted-foreground">
                          {columnNotes.length}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2 overflow-y-auto px-0.5 pb-0.5">
                        {columnNotes.map((note) => {
                          const status = getStatusPill(note.handoffState);
                          const owner = note.assignee ?? note.author;

                          return (
                            <article
                              key={note.id}
                              className="group cursor-pointer rounded-lg bg-card p-3 text-card-foreground shadow-xs ring-1 ring-border/70 transition-shadow hover:shadow-sm hover:ring-primary/40"
                            >
                              {note.tags.length > 0 && (
                                <div className="mb-1.5 flex flex-wrap gap-1">
                                  {note.tags.slice(0, 3).map((tag) => (
                                    <span
                                      key={tag}
                                      className={cn(
                                        'rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide',
                                        getTagClass(tag),
                                      )}
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <h3 className="text-sm font-medium leading-snug text-card-foreground">
                                {note.title}
                              </h3>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  {status && (
                                    <span
                                      className={cn(
                                        'rounded-full px-2 py-0.5 text-[10px] font-medium',
                                        status.className,
                                      )}
                                    >
                                      {status.label}
                                    </span>
                                  )}
                                </div>
                                <ActorChip actor={owner} />
                              </div>
                            </article>
                          );
                        })}

                        {columnNotes.length === 0 && (
                          <div className="rounded-lg border border-dashed border-border/80 px-2.5 py-5 text-center text-xs text-muted-foreground">
                            No cards
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled
                        title="Card creation is added in the next step"
                        className="mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-muted-foreground opacity-70"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add a card
                      </button>
                    </section>
                  );
                })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
