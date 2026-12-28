import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiQuery, type TableParams } from '../lib/useTableParams';
import { api } from './client';
import { refreshAfter, refreshAfterDelete } from './refresh';
import type { Contact, Deal, Organization, OrganizationDetail, Page } from './types';

export interface OrganizationInput {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export function useOrganizations(params: TableParams) {
  return useQuery({
    queryKey: ['organizations', 'list', params],
    queryFn: ({ signal }) => api<Page<Organization>>(`/organizations?${apiQuery(params)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** For the organization picker: the first 20 that match what's typed. */
export function useOrganizationSearch(search: string) {
  return useQuery({
    queryKey: ['organizations', 'search', search],
    queryFn: ({ signal }) =>
      api<Page<Organization>>(`/organizations?${new URLSearchParams({ search, page_size: '20', sort: 'name' })}`, {
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: number | null) {
  return useQuery({
    queryKey: ['organizations', id],
    queryFn: ({ signal }) => api<OrganizationDetail>(`/organizations/${id}`, { signal }),
    enabled: id !== null,
  });
}

export function useOrganizationContacts(id: number, params: TableParams) {
  return useQuery({
    queryKey: ['contacts', 'of-organization', id, params],
    queryFn: ({ signal }) => api<Page<Contact>>(`/organizations/${id}/contacts?${apiQuery(params)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useOrganizationDeals(id: number, params: TableParams) {
  return useQuery({
    queryKey: ['deals', 'of-organization', id, params],
    queryFn: ({ signal }) => api<Page<Deal>>(`/organizations/${id}/deals?${apiQuery(params)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useSaveOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: number | null; values: OrganizationInput }) =>
      id === null
        ? api<OrganizationDetail>('/organizations', { method: 'POST', body: values })
        : api<OrganizationDetail>(`/organizations/${id}`, { method: 'PATCH', body: values }),
    onSuccess: () => refreshAfter(queryClient, 'organization'),
  });
}

export function useDeleteOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/organizations/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => refreshAfterDelete(queryClient, 'organization', id),
  });
}
