import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Status } from '../lib/stages';
import { apiQuery, type TableParams } from '../lib/useTableParams';
import { api } from './client';
import { refreshAfter, refreshAfterDelete } from './refresh';
import type { Contact, ContactDetail, Deal, Page } from './types';

export interface ContactInput {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: Status;
}

export function useContacts(params: TableParams) {
  return useQuery({
    queryKey: ['contacts', 'list', params],
    queryFn: ({ signal }) => api<Page<Contact>>(`/contacts?${apiQuery(params, { status: params.status })}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** For the main-contact picker: the contacts at one organization that match what's typed. */
export function useContactSearch(organizationId: number | null, search: string) {
  return useQuery({
    queryKey: ['contacts', 'search', organizationId, search],
    queryFn: ({ signal }) =>
      api<Page<Contact>>(
        `/organizations/${organizationId}/contacts?${new URLSearchParams({ search, page_size: '50', sort: 'name' })}`,
        { signal },
      ),
    enabled: organizationId !== null,
    placeholderData: keepPreviousData,
  });
}

export function useContact(id: number | null) {
  return useQuery({
    queryKey: ['contacts', id],
    queryFn: ({ signal }) => api<ContactDetail>(`/contacts/${id}`, { signal }),
    enabled: id !== null,
  });
}

export function useContactDeals(id: number, params: TableParams) {
  return useQuery({
    queryKey: ['deals', 'of-contact', id, params],
    queryFn: ({ signal }) => api<Page<Deal>>(`/contacts/${id}/deals?${apiQuery(params)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useSaveContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: number | null; values: ContactInput }) =>
      id === null
        ? api<ContactDetail>('/contacts', { method: 'POST', body: values })
        : api<ContactDetail>(`/contacts/${id}`, { method: 'PATCH', body: values }),
    onSuccess: () => refreshAfter(queryClient, 'contact'),
  });
}

export function useDeleteContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/contacts/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => refreshAfterDelete(queryClient, 'contact', id),
  });
}
