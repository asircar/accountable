import { describe, expect, it, vi } from 'vitest';
import { api, ApiError, errorMessage, OFFLINE_MESSAGE } from '../src/api/client';
import { fakeApi } from './render';

function answerWith(status: number, body?: unknown) {
  fakeApi({ 'GET /api/deals/9': () => ({ status, body }) });
  return api('/deals/9');
}

describe('talking to the server', () => {
  it('asks under /api and gives back what the server sends', async () => {
    const requests = fakeApi({ 'PATCH /api/deals/9': () => ({ status: 200, body: { name: 'Renewal' } }) });
    expect(await api('/deals/9', { method: 'PATCH', body: { name: 'Renewal' } })).toEqual({ name: 'Renewal' });
    expect(requests).toEqual([{ method: 'PATCH', path: '/api/deals/9', query: {}, body: { name: 'Renewal' } }]);
  });

  it('gives back nothing when there is nothing to send, as after a delete', async () => {
    expect(await answerWith(204)).toBeUndefined();
  });

  it("passes on the server's own message", async () => {
    await expect(answerWith(404, { detail: "That deal doesn't exist." })).rejects.toMatchObject({
      status: 404,
      message: "That deal doesn't exist.",
      fieldErrors: {},
    });
  });

  it('keeps the message for each field, and leads with the first (GEN-14)', async () => {
    const errors = { name: 'Enter a name.', value_cents: 'Enter a value.' };
    await expect(answerWith(422, { errors })).rejects.toMatchObject({
      status: 422,
      message: 'Enter a name.',
      fieldErrors: errors,
    });
  });

  it('has a message of its own when the server gives none', async () => {
    await expect(answerWith(500)).rejects.toThrow("Something went wrong on the server, so that wasn't saved.");
    await expect(answerWith(400)).rejects.toThrow("That didn't work.");
  });

  it("copes with an error that isn't JSON, such as a proxy's error page", async () => {
    vi.stubGlobal('fetch', async () => new Response('<h1>Bad gateway</h1>', { status: 502 }));
    await expect(api('/deals/9')).rejects.toMatchObject({
      status: 502,
      message: "Something went wrong on the server, so that wasn't saved.",
    });
  });

  it("says what to check when the server can't be reached", async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(api('/deals')).rejects.toMatchObject({ status: 0, message: OFFLINE_MESSAGE });
  });

  it("doesn't call a cancelled request a failure to reach the server", async () => {
    const cancelled = new DOMException('The operation was aborted.', 'AbortError');
    vi.stubGlobal('fetch', () => Promise.reject(cancelled));
    await expect(api('/deals')).rejects.toBe(cancelled);
  });
});

describe('the message for anything that went wrong', () => {
  it("is the server's when there is one, and a plain one otherwise", () => {
    expect(errorMessage(new ApiError(409, 'That name is taken.'))).toBe('That name is taken.');
    expect(errorMessage(new Error('x is undefined'))).toBe("Something went wrong, so that wasn't saved.");
  });
});
