// Shows a component, or the whole app at an address, with the providers the app
// has: data fetching, the router, React Aria's en-US locale and the toasts, and
// reads what's on the screen where more than one test needs to.
// fakeApi answers in place of the server, with the records in tests/records.ts.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { I18nProvider } from 'react-aria-components';
import { createMemoryRouter, MemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { vi } from 'vitest';
import type {
  ContactDetail,
  Dashboard,
  DealDetail,
  OrganizationDetail,
  Page,
  Pipeline,
  Timeline,
  TimelineEntry,
} from '../src/api/types';
import { routes } from '../src/App';
import { ToastProvider } from '../src/components/Toast';
import { makePage } from './records';

function withProviders(children: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="en-US">
        <ToastProvider>{children}</ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

/** Shows one component. */
export function renderWithApp(ui: ReactElement, { route = '/' }: { route?: string } = {}) {
  return render(withProviders(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>));
}

/** Shows the whole app at an address, such as "/contacts/7". `router.state.location` says where it has gone since. */
export function renderAt(address: string) {
  const router = createMemoryRouter(routes, { initialEntries: [address] });
  return { router, ...render(withProviders(<RouterProvider router={router} />)) };
}

/** The headings of a table's columns, without the sorting each one describes to a screen reader. */
export function columnHeadings(table: string) {
  return within(screen.getByRole('table', { name: table }))
    .getAllByRole('columnheader')
    .map((heading) => heading.textContent.split(',')[0]);
}

export interface ApiRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
}

type ApiData =
  Page<unknown> | OrganizationDetail | ContactDetail | DealDetail | Timeline | TimelineEntry | Pipeline | Dashboard;
type Reply = { status: number; body?: unknown };
type Answer = ApiData | ((request: ApiRequest) => Reply | Promise<Reply>);

/**
 * Answers the app's requests, and returns the list of what was sent, which grows
 * as the app sends more. Each key is a method and path, such as
 * "GET /api/contacts/7". Its value is the data to answer with, or a function of
 * the request that returns a status and body, such as an error. A function that
 * throws stands for a server that can't be reached. Anything not listed is
 * answered as a server with no data would.
 */
export function fakeApi(answers: Record<string, Answer>): ApiRequest[] {
  const requests: ApiRequest[] = [];
  vi.stubGlobal('fetch', async (address: string, init: RequestInit = {}) => {
    const url = new URL(address, 'http://localhost');
    const request: ApiRequest = {
      method: init.method ?? 'GET',
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };
    requests.push(request);
    const answer = answers[`${request.method} ${request.path}`] ?? withNoData(request);
    const { status, body } = typeof answer === 'function' ? await answer(request) : { status: 200, body: answer };
    return new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status });
  });
  return requests;
}

function withNoData({ method, path }: ApiRequest): Answer {
  if (method === 'GET' && /\/(organizations|contacts|deals)$/.test(path)) return makePage([]);
  if (method === 'GET' && path.endsWith('/timeline')) return { items: [], next_before: null };
  return () => ({ status: 404, body: { detail: "That doesn't exist." } });
}
