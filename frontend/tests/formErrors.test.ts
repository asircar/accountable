import { describe, expect, it, vi } from 'vitest';
import { ApiError, OFFLINE_MESSAGE } from '../src/api/client';
import { showServerErrors } from '../src/components/formErrors';

const FIELDS = { name: 'name', organization_id: 'organization' } as const;

function refused(fieldErrors: Record<string, string>) {
  return new ApiError(422, 'Refused.', fieldErrors);
}

describe("showing the server's messages in a form (GEN-14)", () => {
  it("puts each one next to the form's own field for it", () => {
    const setError = vi.fn();
    const left = showServerErrors(refused({ name: 'Taken.', organization_id: 'Choose one.' }), setError, FIELDS);
    expect(left).toBeNull();
    expect(setError.mock.calls.map(([field, error]) => [field, error.message])).toEqual([
      ['name', 'Taken.'],
      ['organization', 'Choose one.'],
    ]);
  });

  it('returns a message about something the form has no field for', () => {
    const setError = vi.fn();
    expect(showServerErrors(refused({ position: 'Out of range.' }), setError, FIELDS)).toBe('Out of range.');
    expect(setError).not.toHaveBeenCalled();
  });

  it('returns a message for the whole form when no field is to blame', () => {
    expect(showServerErrors(new ApiError(0, OFFLINE_MESSAGE), vi.fn(), FIELDS)).toBe(OFFLINE_MESSAGE);
    expect(showServerErrors(new TypeError('x is undefined'), vi.fn(), FIELDS)).toBe(
      "Something went wrong, so that wasn't saved.",
    );
  });
});
