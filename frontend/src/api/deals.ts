import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Stage } from '../lib/stages';
import { apiQuery, type TableParams } from '../lib/useTableParams';
import { api } from './client';
import { refreshAfter, refreshAfterDelete } from './refresh';
import type { Deal, DealDetail, DealSaved, Page } from './types';

export interface DealInput {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string;
}

export function useDeals(params: TableParams) {
  return useQuery({
    queryKey: ['deals', 'list', params],
    queryFn: ({ signal }) => api<Page<Deal>>(`/deals?${apiQuery(params)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useDeal(id: number | null) {
  return useQuery({
    queryKey: ['deals', id],
    queryFn: ({ signal }) => api<DealDetail>(`/deals/${id}`, { signal }),
    enabled: id !== null,
  });
}

export function useSaveDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: number | null; values: DealInput }) =>
      id === null
        ? api<DealSaved>('/deals', { method: 'POST', body: values })
        : api<DealSaved>(`/deals/${id}`, { method: 'PATCH', body: values }),
    onSuccess: () => refreshAfter(queryClient, 'deal'),
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/deals/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => refreshAfterDelete(queryClient, 'deal', id),
  });
}
