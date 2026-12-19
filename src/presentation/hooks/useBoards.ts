import { useEffect, useState } from 'react';
import type { Board } from '../../domain/index.ts';
import { useNoteboardService } from '../context/appServices.ts';

export interface UseBoardsResult {
  boards: Board[];
  isLoading: boolean;
  error: Error | null;
}

interface BoardsState {
  key: string;
  boards: Board[];
  error: Error | null;
}

export function useBoards(workspaceId?: string): UseBoardsResult {
  const noteboard = useNoteboardService();
  const requestKey = workspaceId ?? '__all__';
  const [state, setState] = useState<BoardsState | null>(null);

  useEffect(() => {
    let active = true;

    noteboard
      .listBoards(workspaceId)
      .then((boards) => {
        if (active) {
          setState({ key: requestKey, boards, error: null });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setState({
            key: requestKey,
            boards: [],
            error: err instanceof Error ? err : new Error(String(err)),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [noteboard, workspaceId, requestKey]);

  const isLoading = state === null || state.key !== requestKey;
  return {
    boards: isLoading ? [] : state.boards,
    isLoading,
    error: isLoading ? null : state.error,
  };
}
