import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { refreshAfter } from './refresh';
import type { Timeline, TimelineEntry } from './types';

export type TimelineOwner = { kind: 'contact' | 'deal'; id: number };

export interface ActivityInput {
  kind: 'note' | 'call' | 'email';
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
}

/** A timeline, newest first, 50 entries at a time (spec 2.10). */
export function useTimeline(owner: TimelineOwner) {
  return useInfiniteQuery({
    queryKey: ['timeline', owner.kind, owner.id],
    queryFn: ({ pageParam, signal }) =>
      api<Timeline>(
        `/${owner.kind}s/${owner.id}/timeline${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ''}`,
        {
          signal,
        },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_before,
  });
}

export function useLogActivity(owner: TimelineOwner) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: ActivityInput) =>
      api<TimelineEntry>('/activities', {
        method: 'POST',
        body: { ...values, [owner.kind === 'contact' ? 'contact_id' : 'deal_id']: owner.id },
      }),
    onSuccess: () => refreshAfter(queryClient, 'activity'),
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: number; values: Partial<ActivityInput> & { follow_up_done?: boolean } }) =>
      api<TimelineEntry>(`/activities/${id}`, { method: 'PATCH', body: values }),
    onSuccess: () => refreshAfter(queryClient, 'activity'),
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/activities/${id}`, { method: 'DELETE' }),
    onSuccess: () => refreshAfter(queryClient, 'activity'),
  });
}
