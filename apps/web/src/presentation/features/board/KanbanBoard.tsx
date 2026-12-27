import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { Plus, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Board, Column, NoteCard } from '../../../domain/index.ts';
import { Button } from '../../components/ui/button.tsx';
import { buildDefaultCustomFields } from '../note-editor/customFields.ts';
import {
  useCreateCardMutation,
  useMoveCardsMutation,
  useReorderColumnsMutation,
  useSaveBoardMutation,
  useUpdateNoteMutation,
} from '../../hooks/useNoteboardMutations.ts';
import { FloatingCardPortal } from './FloatingCardPortal.tsx';
import { openFloatingCardWindow } from './floatingWindow.ts';
import { KanbanCard } from './KanbanCard.tsx';
import {
  applyCardMoveUpdates,
  computeCardMoveUpdates,
  getCardsForColumn,
  getNextAppendOrder,
  sortColumns,
} from './kanbanHelpers.ts';
import { KanbanColumn } from './KanbanColumn.tsx';

export interface KanbanBoardProps {
  board: Board;
  notes: NoteCard[];
  allBoardNotes: NoteCard[];
  onSelectCard?: (noteId: string) => void;
}

type ActiveDragItem =
  | { type: 'card'; note: NoteCard }
  | { type: 'column'; column: Column }
  | null;

export function KanbanBoard({
  board,
  notes,
  allBoardNotes,
  onSelectCard,
}: KanbanBoardProps) {
  const [activeDrag, setActiveDrag] = useState<ActiveDragItem>(null);
  const [dragNotes, setDragNotes] = useState<NoteCard[] | null>(null);
  const [dragColumns, setDragColumns] = useState<Column[] | null>(null);
  const dragTokenRef = useRef(0);

  const [isAddingColumn, setIsAddingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const newColumnInputRef = useRef<HTMLInputElement | null>(null);

  const [floatingCard, setFloatingCard] = useState<{
    noteId: string;
    window: Window;
  } | null>(null);

  const moveCardsMutation = useMoveCardsMutation();
  const reorderColumnsMutation = useReorderColumnsMutation();
  const createCardMutation = useCreateCardMutation();
  const saveBoardMutation = useSaveBoardMutation();
  const updateNoteMutation = useUpdateNoteMutation();

  useEffect(() => {
    if (isAddingColumn) {
      newColumnInputRef.current?.focus();
    }
  }, [isAddingColumn]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const columns = useMemo(
    () => dragColumns ?? sortColumns(board.columns),
    [dragColumns, board.columns],
  );

  const columnIds = useMemo(() => columns.map((c) => c.id), [columns]);
  const displayNotes = dragNotes ?? notes;

  const floatingNote = useMemo(() => {
    if (!floatingCard) return null;
    return (
      allBoardNotes.find((note) => note.id === floatingCard.noteId) ?? null
    );
  }, [floatingCard, allBoardNotes]);

  const closeFloatingCard = useCallback(() => {
    setFloatingCard(null);
  }, []);

  const handleFloatCard = useCallback(
    (note: NoteCard) => {
      if (floatingCard?.window && !floatingCard.window.closed) {
        floatingCard.window.close();
      }
      void openFloatingCardWindow(note.title).then((win) => {
        if (win) {
          setFloatingCard({ noteId: note.id, window: win });
        }
      });
    },
    [floatingCard],
  );

  const findColumnId = (id: string, list: NoteCard[]): string | null => {
    if (columns.some((col) => col.id === id)) {
      return id;
    }
    const matchingNote = list.find((note) => note.id === id);
    return matchingNote ? matchingNote.columnId : null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as ActiveDragItem | undefined;
    if (!data) {
      return;
    }
    dragTokenRef.current += 1;
    setActiveDrag(data);
    if (data.type === 'card') {
      setDragNotes((current) => current ?? notes);
    } else if (data.type === 'column') {
      setDragColumns((current) => current ?? sortColumns(board.columns));
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || activeDrag?.type !== 'card') {
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) {
      return;
    }

    setDragNotes((current) => {
      if (!current) {
        return current;
      }

      const activeColumnId = findColumnId(activeId, current);
      const overColumnId = findColumnId(overId, current);
      if (!activeColumnId || !overColumnId || activeColumnId === overColumnId) {
        return current;
      }

      const targetColumnCards = getCardsForColumn(current, overColumnId);
      const overIndex = targetColumnCards.findIndex((n) => n.id === overId);
      const insertIndex =
        overIndex >= 0 ? overIndex : targetColumnCards.length;

      const nextCard = current.find((n) => n.id === activeId);
      if (!nextCard) {
        return current;
      }

      const updatedTargetCards = [
        ...targetColumnCards.slice(0, insertIndex),
        { ...nextCard, columnId: overColumnId },
        ...targetColumnCards.slice(insertIndex),
      ].map((card, index) => ({ ...card, order: (index + 1) * 1000 }));

      const updatedById = new Map(updatedTargetCards.map((c) => [c.id, c]));
      return current.map((card) => updatedById.get(card.id) ?? card);
    });
  };

  const handleDragCancel = () => {
    setActiveDrag(null);
    setDragNotes(null);
    setDragColumns(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const currentDrag = activeDrag;
    const previewNotes = dragNotes;
    const previewColumns = dragColumns;

    setActiveDrag(null);

    if (!over || !currentDrag) {
      setDragNotes(null);
      setDragColumns(null);
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    if (currentDrag.type === 'column') {
      setDragNotes(null);
      if (activeId === overId) {
        setDragColumns(null);
        return;
      }
      const currentColumns = previewColumns ?? sortColumns(board.columns);
      const oldIndex = currentColumns.findIndex((c) => c.id === activeId);
      const newIndex = currentColumns.findIndex((c) => c.id === overId);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
        setDragColumns(null);
        return;
      }
      const reordered = arrayMove(currentColumns, oldIndex, newIndex).map(
        (col, index) => ({ ...col, order: index }),
      );
      const token = ++dragTokenRef.current;
      // Keep the reordered preview until the mutation settles so DragOverlay
      // animates to the new slot instead of snapping back during async onMutate.
      setDragColumns(reordered);
      reorderColumnsMutation.mutate(
        {
          workspaceId: board.workspaceId,
          boardId: board.id,
          orderedColumnIds: reordered.map((c) => c.id),
        },
        {
          onSettled: () => {
            if (dragTokenRef.current === token) {
              setDragColumns(null);
            }
          },
        },
      );
      return;
    }

    if (currentDrag.type === 'card') {
      setDragColumns(null);
      const workingNotes = previewNotes ?? notes;
      const targetColumnId = findColumnId(overId, workingNotes);
      if (!targetColumnId) {
        setDragNotes(null);
        return;
      }

      const targetCards = getCardsForColumn(workingNotes, targetColumnId);
      const activeIndexInTarget = targetCards.findIndex(
        (note) => note.id === activeId,
      );
      const overIndexInTarget = targetCards.findIndex(
        (note) => note.id === overId,
      );

      let targetIndex: number;
      if (activeIndexInTarget >= 0 && overIndexInTarget >= 0) {
        const reordered = arrayMove(
          targetCards,
          activeIndexInTarget,
          overIndexInTarget,
        );
        targetIndex = reordered.findIndex((note) => note.id === activeId);
      } else if (activeIndexInTarget >= 0) {
        targetIndex = activeIndexInTarget;
      } else if (overIndexInTarget >= 0) {
        targetIndex = overIndexInTarget;
      } else {
        targetIndex = targetCards.length;
      }

      const updates = computeCardMoveUpdates(
        allBoardNotes,
        activeId,
        targetColumnId,
        targetIndex,
      );

      if (updates.length > 0) {
        const defaultHandoffByColumn = new Map(
          board.columns.map((c) => [c.id, c.defaultHandoffState]),
        );
        const token = ++dragTokenRef.current;
        // Keep the moved card preview until the mutation settles so DragOverlay
        // animates straight into the target column instead of snapping back.
        setDragNotes(
          applyCardMoveUpdates(workingNotes, updates, defaultHandoffByColumn),
        );
        moveCardsMutation.mutate(
          {
            boardId: board.id,
            updates,
            columns: board.columns,
          },
          {
            onSettled: () => {
              if (dragTokenRef.current === token) {
                setDragNotes(null);
              }
            },
          },
        );
      } else {
        setDragNotes(null);
      }
    }
  };

  const handleAddCard = (columnId: string, title: string) => {
    const column = board.columns.find((col) => col.id === columnId);
    const position = getNextAppendOrder(allBoardNotes, columnId);
    const defaultCustomFields = buildDefaultCustomFields(board.customFields);
    createCardMutation.mutate({
      boardId: board.id,
      columnId,
      title,
      position,
      defaultHandoffState: column?.defaultHandoffState,
      customFields: defaultCustomFields,
    });
  };

  const handleRenameColumn = (columnId: string, title: string) => {
    saveBoardMutation.mutate({
      board: {
        ...board,
        columns: board.columns.map((col) =>
          col.id === columnId ? { ...col, title } : col,
        ),
      },
    });
  };

  const handleChangeColumnColor = (columnId: string, color: string | null) => {
    saveBoardMutation.mutate({
      board: {
        ...board,
        columns: board.columns.map((col) =>
          col.id === columnId
            ? { ...col, color: color ?? undefined }
            : col,
        ),
      },
    });
  };

  const handleChangeCardColor = (noteId: string, color: string | null) => {
    const note = allBoardNotes.find((item) => item.id === noteId);
    if (!note) return;
    updateNoteMutation.mutate({
      boardId: board.id,
      noteId: note.id,
      expectedVersion: note.version,
      color,
      summary: color ? `Set card color to ${color}` : 'Reset card color',
    });
  };

  const handleAddColumnSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newColumnTitle.trim();
    if (!trimmed) return;

    const maxOrder = board.columns.reduce(
      (max, col) => Math.max(max, col.order),
      -1,
    );
    const newColumn: Column = {
      id: `col-${Date.now()}`,
      boardId: board.id,
      title: trimmed,
      order: maxOrder + 1,
    };

    saveBoardMutation.mutate({
      board: {
        ...board,
        columns: [...board.columns, newColumn],
      },
    });

    setNewColumnTitle('');
    setIsAddingColumn(false);
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="flex h-full items-start gap-3 pb-2">
          <SortableContext
            items={columnIds}
            strategy={horizontalListSortingStrategy}
          >
            {columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                notes={getCardsForColumn(displayNotes, column.id)}
                onAddCard={handleAddCard}
                onSelectCard={onSelectCard}
                onRenameColumn={handleRenameColumn}
                onChangeColumnColor={handleChangeColumnColor}
                onChangeCardColor={handleChangeCardColor}
                onFloatCard={handleFloatCard}
              />
            ))}
          </SortableContext>

          <div className="w-72 shrink-0">
            {isAddingColumn ? (
              <form
                onSubmit={handleAddColumnSubmit}
                className="rounded-xl bg-list p-2.5 shadow-sm ring-1 ring-border/60"
              >
                <input
                  ref={newColumnInputRef}
                  type="text"
                  value={newColumnTitle}
                  onChange={(event) => setNewColumnTitle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      setNewColumnTitle('');
                      setIsAddingColumn(false);
                    }
                  }}
                  placeholder="Enter column name..."
                  aria-label="New column name"
                  className="w-full rounded-lg border border-input bg-card px-2.5 py-2 text-sm text-card-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                />
                <div className="mt-2 flex items-center gap-1.5">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!newColumnTitle.trim()}
                  >
                    Add column
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Cancel adding column"
                    onClick={() => {
                      setNewColumnTitle('');
                      setIsAddingColumn(false);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddingColumn(true)}
                className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border/80 bg-list/50 px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-list hover:text-foreground"
              >
                <Plus className="h-4 w-4" />
                Add column
              </button>
            )}
          </div>
        </div>

        <DragOverlay>
          {activeDrag?.type === 'card' && (
            <KanbanCard note={activeDrag.note} isOverlay />
          )}
          {activeDrag?.type === 'column' && (
            <KanbanColumn
              column={activeDrag.column}
              notes={getCardsForColumn(displayNotes, activeDrag.column.id)}
              isOverlay
              canAddCard={false}
            />
          )}
        </DragOverlay>
      </DndContext>

      {floatingCard && floatingNote && !floatingCard.window.closed && (
        <FloatingCardPortal
          pipWindow={floatingCard.window}
          note={floatingNote}
          onClose={closeFloatingCard}
        />
      )}
    </>
  );
}
