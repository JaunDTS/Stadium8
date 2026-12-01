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

/**
 * `POST /v1/files/upload` 200 body: `Id` is the new file log entry. The API does
 * not document `MessageType` values; `Success` / `Warning` / `Error` are the
 * prototype's samples.
 */
export const createUploadResponse = (
  overrides: Partial<DefaultResponse> = {},
): DefaultResponse =>
  createDefaultResponse({
    Id: 7,
    MessageType: 'Success',
    Messages: ['20 transactions added.'],
    ...overrides,
  });

/** `POST /v1/files/upload` 500 body for a file the back-end has already imported. */
export const createDuplicateUploadResponse = (
  overrides: Partial<DefaultResponse> = {},
): DefaultResponse =>
  createDefaultResponse({
    MessageType: 'Error',
    Messages: [
      'The back-end found a file identical to transactions_2026-04-15.csv. Check that you chose the right file.',
    ],
    ...overrides,
  });
