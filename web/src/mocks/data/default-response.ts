import type { DefaultResponse } from '@/types/api-generated';

/**
 * `DefaultResponse` body — the login / logout 200 confirmation and any 500.
 * Defaults to the auth spec's login example (`Messages: ['Login successful']`).
 */
export const createDefaultResponse = (
  overrides: Partial<DefaultResponse> = {},
): DefaultResponse => ({
  Messages: ['Login successful'],
  ...overrides,
});
