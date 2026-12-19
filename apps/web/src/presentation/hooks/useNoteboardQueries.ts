import { useQuery } from '@tanstack/react-query';
import type { SearchNotesQuery } from '../../domain/index.ts';
import { useNoteboardService } from '../context/appServices.ts';

export const noteboardQueryKeys = {
  all: ['noteboard'] as const,
  workspaces: () => [...noteboardQueryKeys.all, 'workspaces'] as const,
  boards: (workspaceId?: string) =>
    [...noteboardQueryKeys.all, 'boards', workspaceId ?? '__all__'] as const,
  notes: (query?: SearchNotesQuery) =>
    [...noteboardQueryKeys.all, 'notes', query ?? {}] as const,
};

export function useWorkspacesQuery() {
  const noteboard = useNoteboardService();
  return useQuery({
    queryKey: noteboardQueryKeys.workspaces(),
    queryFn: () => noteboard.listWorkspaces(),
  });
}

export function useBoardsQuery(workspaceId?: string) {
  const noteboard = useNoteboardService();
  return useQuery({
    queryKey: noteboardQueryKeys.boards(workspaceId),
    queryFn: () => noteboard.listBoards(workspaceId),
  });
}

export function useNotesQuery(query?: SearchNotesQuery) {
  const noteboard = useNoteboardService();
  return useQuery({
    queryKey: noteboardQueryKeys.notes(query),
    queryFn: () => noteboard.searchNotes(query ?? {}),
  });
}
