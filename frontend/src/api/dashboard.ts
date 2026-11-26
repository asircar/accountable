import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { Dashboard } from './types';

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api<Dashboard>('/dashboard', { signal }),
  });
}
