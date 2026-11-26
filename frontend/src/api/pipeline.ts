import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Stage } from '../lib/stages';
import { api } from './client';
import { refreshAfter } from './refresh';
import type { DealSaved, Pipeline, PipelineCard } from './types';

export const PIPELINE_KEY = ['pipeline'] as const;

export function usePipeline() {
  return useQuery({
    queryKey: PIPELINE_KEY,
    queryFn: ({ signal }) => api<Pipeline>('/pipeline', { signal }),
  });
}

export interface Move {
  id: number;
  stage: Stage;
  after_id: number | null;
  before_id: number | null;
  /** The board as it looks after the move, shown before the server replies (PIPE-5). */
  optimistic: PipelineCard[];
}

/**
 * Moves a card. The board changes straight away; if the server refuses, the card
 * goes back where it was (PIPE-7). Either way, the server's reply wins.
 */
export function useMoveDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (move: Move) =>
      api<DealSaved>(`/deals/${move.id}/move`, {
        method: 'POST',
        body: { stage: move.stage, after_id: move.after_id, before_id: move.before_id },
      }),
    onMutate: async (move) => {
      await queryClient.cancelQueries({ queryKey: PIPELINE_KEY });
      const before = queryClient.getQueryData<Pipeline>(PIPELINE_KEY);
      if (before) queryClient.setQueryData<Pipeline>(PIPELINE_KEY, { ...before, items: move.optimistic });
      return { before };
    },
    onError: (_error, _move, context) => {
      if (context?.before) queryClient.setQueryData(PIPELINE_KEY, context.before);
    },
    onSettled: () => refreshAfter(queryClient, 'deal'),
  });
}
