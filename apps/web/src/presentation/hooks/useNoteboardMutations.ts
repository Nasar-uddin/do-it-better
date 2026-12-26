import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  ActorRef,
  Board,
  Column,
  CustomFieldsMap,
  NoteCard,
} from '../../domain/index.ts';
import { useNoteboardService } from '../context/appServices.ts';
import {
  applyCardMoveUpdates,
  type CardOrderUpdate,
} from '../features/board/kanbanHelpers.ts';
import { noteboardQueryKeys } from './useNoteboardQueries.ts';

export const DEFAULT_LOCAL_ACTOR: ActorRef = {
  id: 'human-1',
  type: 'human',
  displayName: 'You',
  handle: '@you',
};

export interface MoveCardsVariables {
  boardId: string;
  updates: CardOrderUpdate[];
  columns: Column[];
  actor?: ActorRef;
}

export function useMoveCardsMutation() {
  const noteboard = useNoteboardService();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      updates,
      actor = DEFAULT_LOCAL_ACTOR,
    }: MoveCardsVariables) => {
      const results: NoteCard[] = [];
      for (const update of updates) {
        const moved = await noteboard.moveCard({
          noteId: update.noteId,
          targetColumnId: update.targetColumnId,
          position: update.position,
          actor,
          channel: 'web',
        });
        results.push(moved);
      }
      return results;
    },
    onMutate: async ({ boardId, updates, columns }) => {
      const queryKey = noteboardQueryKeys.notes({ boardId });
      await queryClient.cancelQueries({ queryKey });

      const previousNotes = queryClient.getQueryData<NoteCard[]>(queryKey);
      if (previousNotes) {
        const defaultHandoffByColumn = new Map(
          columns.map((c) => [c.id, c.defaultHandoffState]),
        );
        queryClient.setQueryData<NoteCard[]>(
          queryKey,
          applyCardMoveUpdates(previousNotes, updates, defaultHandoffByColumn),
        );
      }
      return { previousNotes, queryKey };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousNotes) {
        queryClient.setQueryData(context.queryKey, context.previousNotes);
      }
    },
    onSettled: (_data, _err, { boardId }) => {
      void queryClient.invalidateQueries({
        queryKey: noteboardQueryKeys.notes({ boardId }),
      });
    },
  });
}

export interface ReorderColumnsVariables {
  workspaceId: string;
  boardId: string;
  orderedColumnIds: string[];
  actor?: ActorRef;
}

export function useReorderColumnsMutation() {
  const noteboard = useNoteboardService();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      boardId,
      orderedColumnIds,
      actor = DEFAULT_LOCAL_ACTOR,
    }: ReorderColumnsVariables) =>
      noteboard.reorderColumns(boardId, orderedColumnIds, actor),
    onMutate: async ({ workspaceId, boardId, orderedColumnIds }) => {
      const queryKey = noteboardQueryKeys.boards(workspaceId);
      await queryClient.cancelQueries({ queryKey });

      const previousBoards = queryClient.getQueryData<Board[]>(queryKey);
      if (previousBoards) {
        queryClient.setQueryData<Board[]>(
          queryKey,
          previousBoards.map((board) => {
            if (board.id !== boardId) return board;
            const byId = new Map(board.columns.map((c) => [c.id, c]));
            const columns = orderedColumnIds
              .map((id, index) => {
                const col = byId.get(id);
                return col ? { ...col, order: index } : null;
              })
              .filter((c): c is Column => c !== null);
            return { ...board, columns };
          }),
        );
      }

      return { previousBoards, queryKey };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousBoards) {
        queryClient.setQueryData(context.queryKey, context.previousBoards);
      }
    },
    onSettled: (_data, _err, { workspaceId }) => {
      void queryClient.invalidateQueries({
        queryKey: noteboardQueryKeys.boards(workspaceId),
      });
    },
  });
}

export interface QuickCreateCardVariables {
  boardId: string;
  columnId: string;
  title: string;
  position: number;
  defaultHandoffState?: NoteCard['handoffState'];
  customFields?: CustomFieldsMap;
  author?: ActorRef;
}

export function useCreateCardMutation() {
  const noteboard = useNoteboardService();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      boardId,
      columnId,
      title,
      position,
      defaultHandoffState,
      customFields,
      author = DEFAULT_LOCAL_ACTOR,
    }: QuickCreateCardVariables) => {
      const created = await noteboard.createNote({
        boardId,
        columnId,
        title,
        markdown: '',
        author,
        audience: 'shared',
        handoffState: defaultHandoffState ?? 'none',
        priority: 'medium',
        tags: [],
        ...(customFields && Object.keys(customFields).length > 0
          ? { customFields }
          : {}),
        channel: 'web',
      });
      return noteboard.moveCard({
        noteId: created.id,
        targetColumnId: columnId,
        position,
        actor: author,
        handoffNote: `Added "${created.title}"`,
        channel: 'web',
      });
    },
    onSettled: (_data, _err, { boardId }) => {
      void queryClient.invalidateQueries({
        queryKey: noteboardQueryKeys.notes({ boardId }),
      });
    },
  });
}

export interface SaveBoardVariables {
  board: Board;
  actor?: ActorRef;
}

export function useSaveBoardMutation() {
  const noteboard = useNoteboardService();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ board, actor = DEFAULT_LOCAL_ACTOR }: SaveBoardVariables) =>
      noteboard.saveBoard(
        {
          ...board,
          updatedAt: new Date().toISOString(),
        },
        actor,
      ),
    onMutate: async ({ board }) => {
      const queryKey = noteboardQueryKeys.boards(board.workspaceId);
      await queryClient.cancelQueries({ queryKey });

      const previousBoards = queryClient.getQueryData<Board[]>(queryKey);
      if (previousBoards) {
        queryClient.setQueryData<Board[]>(
          queryKey,
          previousBoards.map((existing) =>
            existing.id === board.id ? board : existing,
          ),
        );
      }

      return { previousBoards, queryKey };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousBoards) {
        queryClient.setQueryData(context.queryKey, context.previousBoards);
      }
    },
    onSettled: (_data, _err, { board }) => {
      void queryClient.invalidateQueries({
        queryKey: noteboardQueryKeys.boards(board.workspaceId),
      });
    },
  });
}

export interface UpdateNoteVariables {
  boardId: string;
  noteId: string;
  expectedVersion: number;
  title?: string;
  markdown?: string;
  color?: string | null;
  summary?: string;
  actor?: ActorRef;
}

export function useUpdateNoteMutation() {
  const noteboard = useNoteboardService();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      noteId,
      expectedVersion,
      title,
      markdown,
      color,
      summary,
      actor = DEFAULT_LOCAL_ACTOR,
    }: UpdateNoteVariables) =>
      noteboard.updateNote({
        noteId,
        expectedVersion,
        actor,
        title,
        markdown,
        color,
        summary,
        channel: 'web',
      }),
    onMutate: async ({ boardId, noteId, title, markdown, color }) => {
      const queryKey = noteboardQueryKeys.notes({ boardId });
      await queryClient.cancelQueries({ queryKey });

      const previousNotes = queryClient.getQueryData<NoteCard[]>(queryKey);
      if (previousNotes) {
        queryClient.setQueryData<NoteCard[]>(
          queryKey,
          previousNotes.map((note) => {
            if (note.id !== noteId) return note;
            return {
              ...note,
              title: title ?? note.title,
              markdown: markdown ?? note.markdown,
              color:
                color === null
                  ? undefined
                  : color !== undefined
                    ? color
                    : note.color,
            };
          }),
        );
      }

      return { previousNotes, queryKey };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousNotes) {
        queryClient.setQueryData(context.queryKey, context.previousNotes);
      }
    },
    onSettled: (_data, _err, { boardId }) => {
      void queryClient.invalidateQueries({
        queryKey: noteboardQueryKeys.notes({ boardId }),
      });
    },
  });
}
