// Puts the server's messages (a 422 reply) next to the fields they're about, and
// keeps what was typed (GEN-14).

import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError, errorMessage } from '../api/client';

/** Returns a message for the whole form when the problem isn't with one field. */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: Record<string, Path<T>>,
): string | null {
  if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
    let left: string | null = null;
    for (const [apiField, message] of Object.entries(error.fieldErrors)) {
      const field = fields[apiField];
      if (field) setError(field, { type: 'server', message }, { shouldFocus: true });
      else left = message;
    }
    return left;
  }
  return errorMessage(error);
}
