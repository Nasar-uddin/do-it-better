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
import { useMemo, useState } from 'react';
import type { Board, Column, NoteCard } from '../../../domain/index.ts';
import {
  useCreateCardMutation,
  useMoveCardsMutation,
  useReorderColumnsMutation,
} from '../../hooks/useNoteboardMutations.ts';
import { KanbanCard } from './KanbanCard.tsx';
import {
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

  const moveCardsMutation = useMoveCardsMutation();
  const reorderColumnsMutation = useReorderColumnsMutation();
  const createCardMutation = useCreateCardMutation();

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
    setActiveDrag(data);
    if (data.type === 'card') {
      setDragNotes(notes);
    } else if (data.type === 'column') {
      setDragColumns(sortColumns(board.columns));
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

      // Compute temporary preview order values inside the target column so the
      // card renders smoothly at the hovered slot before drop.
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

    setActiveDrag(null);
    setDragNotes(null);
    setDragColumns(null);

    if (!over || !currentDrag) {
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    if (currentDrag.type === 'column') {
      if (activeId === overId) {
        return;
      }
      const currentColumns = sortColumns(board.columns);
      const oldIndex = currentColumns.findIndex((c) => c.id === activeId);
      const newIndex = currentColumns.findIndex((c) => c.id === overId);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
        return;
      }
      const reordered = arrayMove(currentColumns, oldIndex, newIndex);
      reorderColumnsMutation.mutate({
        workspaceId: board.workspaceId,
        boardId: board.id,
        orderedColumnIds: reordered.map((c) => c.id),
      });
      return;
    }

    if (currentDrag.type === 'card') {
      const workingNotes = previewNotes ?? notes;
      const targetColumnId = findColumnId(overId, workingNotes);
      if (!targetColumnId) {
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
        moveCardsMutation.mutate({
          boardId: board.id,
          updates,
          columns: board.columns,
        });
      }
    }
  };

  const handleAddCard = (columnId: string, title: string) => {
    const column = board.columns.find((col) => col.id === columnId);
    const position = getNextAppendOrder(allBoardNotes, columnId);
    createCardMutation.mutate({
      boardId: board.id,
      columnId,
      title,
      position,
      defaultHandoffState: column?.defaultHandoffState,
    });
  };

  return (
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
            />
          ))}
        </SortableContext>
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
  );
}
