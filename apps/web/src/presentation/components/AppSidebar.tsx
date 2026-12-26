import {
  Clock,
  FolderKanban,
  Inbox,
  KanbanSquare,
  Layers,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  UserCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Board, Workspace } from '../../domain/index.ts';
import type { SidebarFilter } from '../stores/uiStore.ts';
import { cn } from '../lib/utils.ts';
import { Badge } from './ui/badge.tsx';
import { Button } from './ui/button.tsx';
import { Separator } from './ui/separator.tsx';

export interface FilterCounts {
  all: number;
  inReview: number;
  assigned: number;
}

export interface AppSidebarProps {
  workspaces: Workspace[];
  boards: Board[];
  activeWorkspaceId: string | null;
  activeBoardId: string | null;
  activeFilter: SidebarFilter;
  collapsed: boolean;
  filterCounts: FilterCounts;
  onToggleCollapse: () => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onSelectBoard: (boardId: string) => void;
  onRenameBoard?: (boardId: string, title: string) => void;
  onSelectFilter: (filter: SidebarFilter) => void;
  onOpenAddCustomField?: () => void;
}

const FILTER_ITEMS: {
  id: SidebarFilter;
  label: string;
  icon: typeof Inbox;
}[] = [
    { id: 'all', label: 'All Cards', icon: Inbox },
    { id: 'in_review', label: 'In Review', icon: Clock },
    { id: 'assigned', label: 'Assigned', icon: UserCheck },
  ];

export function AppSidebar({
  workspaces,
  boards,
  activeWorkspaceId,
  activeBoardId,
  activeFilter,
  collapsed,
  filterCounts,
  onToggleCollapse,
  onSelectWorkspace,
  onSelectBoard,
  onRenameBoard,
  onSelectFilter,
  onOpenAddCustomField,
}: AppSidebarProps) {
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [boardDraft, setBoardDraft] = useState('');
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const boardInputRef = useRef<HTMLInputElement | null>(null);
  const optionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!optionsMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        optionsMenuRef.current &&
        !optionsMenuRef.current.contains(event.target as Node)
      ) {
        setOptionsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    return () => window.removeEventListener('mousedown', handlePointerDown);
  }, [optionsMenuOpen]);

  useEffect(() => {
    if (editingBoardId) {
      boardInputRef.current?.focus();
      boardInputRef.current?.select();
    }
  }, [editingBoardId]);

  const commitBoardRename = (board: Board) => {
    const trimmed = boardDraft.trim();
    setEditingBoardId(null);
    if (trimmed && trimmed !== board.title) {
      onRenameBoard?.(board.id, trimmed);
    }
  };

  const getCount = (id: SidebarFilter): number => {
    if (id === 'in_review') return filterCounts.inReview;
    if (id === 'assigned') return filterCounts.assigned;
    return filterCounts.all;
  };

  return (
    <aside
      aria-label="Workspace navigation"
      className={cn(
        'flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200',
        collapsed ? 'w-14' : 'w-60',
      )}
    >
      <div
        className={cn(
          'flex h-12 items-center border-b border-sidebar-border px-3',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <KanbanSquare className="h-3.5 w-3.5" />
            </div>
            <span className="truncate text-sm font-semibold tracking-tight">
              Noteboard
            </span>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </Button>
      </div>

      <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-2 py-3">
        <section aria-label="Workspaces">
          {!collapsed && (
            <h2 className="mb-1 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Workspaces
            </h2>
          )}
          <ul className="space-y-0.5">
            {workspaces.map((ws) => {
              const isActive = ws.id === activeWorkspaceId;
              return (
                <li key={ws.id}>
                  <button
                    type="button"
                    onClick={() => onSelectWorkspace(ws.id)}
                    title={ws.name}
                    aria-current={isActive ? 'true' : undefined}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                      isActive &&
                      'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
                      collapsed && 'justify-center px-0',
                    )}
                  >
                    <Layers className="h-4 w-4 shrink-0 text-muted-foreground" />
                    {!collapsed && <span className="truncate">{ws.name}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <Separator />

        <section aria-label="Boards">
          {!collapsed && (
            <h2 className="mb-1 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Boards
            </h2>
          )}
          <ul className="space-y-0.5">
            {boards.map((board) => {
              const isActive = board.id === activeBoardId;
              const isEditing = editingBoardId === board.id && !collapsed;
              return (
                <li key={board.id} className="group/board">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 px-1.5 py-1">
                      <FolderKanban className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <input
                        ref={boardInputRef}
                        type="text"
                        value={boardDraft}
                        aria-label="Edit board name"
                        onChange={(event) => setBoardDraft(event.target.value)}
                        onBlur={() => commitBoardRename(board)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            commitBoardRename(board);
                          } else if (event.key === 'Escape') {
                            event.preventDefault();
                            setEditingBoardId(null);
                          }
                        }}
                        className="min-w-0 flex-1 rounded border border-input bg-background px-1.5 py-0.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  ) : (
                    <div
                      className={cn(
                        'flex items-center rounded-md transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                        isActive &&
                        'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectBoard(board.id)}
                        title={board.title}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm',
                          collapsed && 'justify-center px-0',
                        )}
                      >
                        <FolderKanban className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {!collapsed && (
                          <span className="truncate">{board.title}</span>
                        )}
                      </button>
                      {!collapsed && onRenameBoard && (
                        <button
                          type="button"
                          aria-label={`Rename ${board.title}`}
                          title="Rename board"
                          onClick={(event) => {
                            event.stopPropagation();
                            setBoardDraft(board.title);
                            setEditingBoardId(board.id);
                          }}
                          className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-background/60 hover:text-foreground group-hover/board:opacity-100 focus-visible:opacity-100"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
            {!collapsed && boards.length === 0 && (
              <li className="px-2 py-1.5 text-xs text-muted-foreground">
                No boards yet
              </li>
            )}
          </ul>
        </section>

        <Separator />

        <section aria-label="Filters">
          {!collapsed && (
            <h2 className="mb-1 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Views
            </h2>
          )}
          <ul className="space-y-0.5">
            {FILTER_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeFilter === item.id;
              const count = getCount(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectFilter(item.id)}
                    title={item.label}
                    aria-pressed={isActive}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                      isActive &&
                      'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
                      collapsed && 'justify-center px-0',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        <Badge
                          variant={isActive ? 'default' : 'secondary'}
                          className="px-1.5 py-0 text-[11px]"
                        >
                          {count}
                        </Badge>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </nav>

      {onOpenAddCustomField && (
        <div
          ref={optionsMenuRef}
          className={cn(
            'relative border-t border-sidebar-border p-2',
            collapsed ? 'flex justify-center' : 'flex items-center justify-between',
          )}
        >
          {!collapsed && (
            <span className="px-2 text-xs font-medium text-muted-foreground">
              Options
            </span>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setOptionsMenuOpen((open) => !open)}
            aria-label="Sidebar options menu"
            aria-haspopup="menu"
            aria-expanded={optionsMenuOpen}
            title="Options"
            disabled={!activeBoardId}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>

          {optionsMenuOpen && (
            <div
              role="menu"
              aria-label="Sidebar options"
              className={cn(
                'absolute bottom-12 z-40 min-w-44 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg',
                collapsed ? 'left-2' : 'right-2',
              )}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOptionsMenuOpen(false);
                  onOpenAddCustomField();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>Manage Custom Fields</span>
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
