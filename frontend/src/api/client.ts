// The one place the frontend talks to the backend. Every path is under /api,
// which Vite passes on to FastAPI.

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export const OFFLINE_MESSAGE = "Accountable can't reach its server. Check that npm run dev is still running, then try again.";

export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, OFFLINE_MESSAGE);
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const fieldErrors: Record<string, string> = payload?.errors ?? {};
    const message =
      payload?.detail ??
      Object.values(fieldErrors)[0] ??
      (response.status >= 500 ? "Something went wrong on the server, so that wasn't saved." : 'That didn\'t work.');
    throw new ApiError(response.status, message, fieldErrors);
  }
  return payload as T;
}

/** A short message for anything that went wrong. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong, so that wasn't saved.";
}
