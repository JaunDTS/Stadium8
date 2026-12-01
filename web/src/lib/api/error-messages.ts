import type { APIError } from '@/types/api';

/**
 * The wording the API client substitutes on a 401 when the service sent no message
 * of its own. Kept apart from the client so callers can tell it from a real service
 * message (and so it survives tests that mock the client module).
 */
export const UNAUTHORIZED_DEFAULT_DETAIL =
  'Your session may have expired. Please log in again.';

/** Narrows an unknown rejection to the `APIError` shape the API client throws. */
export function isAPIError(error: unknown): error is APIError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string'
  );
}

/** HTTP status of a failed API call, or `undefined` when the rejection isn't an `APIError`. */
export function statusCodeOf(error: unknown): number | undefined {
  return isAPIError(error) ? error.statusCode : undefined;
}
