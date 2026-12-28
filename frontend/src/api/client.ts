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

export const OFFLINE_MESSAGE =
  "Accountable can't reach its server. Check that npm run dev is still running, then try again.";

interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

/** What the server sends with an error: one message, or one for each field. */
interface ErrorReply {
  detail?: string;
  errors?: Record<string, string>;
}

export async function api<T>(path: string, init: RequestOptions = {}): Promise<T> {
  const response = await send(path, init);
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw replyError(response.status, payload);
  return payload as T;
}

async function send(path: string, init: RequestOptions): Promise<Response> {
  try {
    return await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, OFFLINE_MESSAGE);
  }
}

function replyError(status: number, reply: ErrorReply | null): ApiError {
  const fieldErrors = reply?.errors ?? {};
  const message =
    reply?.detail ??
    Object.values(fieldErrors)[0] ??
    (status >= 500 ? "Something went wrong on the server, so that wasn't saved." : "That didn't work.");
  return new ApiError(status, message, fieldErrors);
}

/** A short message for anything that went wrong. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong, so that wasn't saved.";
}
