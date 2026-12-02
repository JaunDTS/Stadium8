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
 * prototype's samples. The back-end accepts duplicate files here — it detects them
 * later, during processing (the `ValidateFileDuplicate` step), and sets them inactive.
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

/**
 * `POST /v1/files/upload` body for an upload the back-end refused, with its own
 * message. Sent with a 500, or with a 200 whose `MessageType` is `Error` — the app
 * treats both as a failed upload. (Not a duplicate: duplicates are accepted at upload.)
 */
export const createFailedUploadResponse = (
  overrides: Partial<DefaultResponse> = {},
): DefaultResponse =>
  createDefaultResponse({
    MessageType: 'Error',
    Messages: [
      'The file could not be stored for processing. Try again, or contact your system administrator if it keeps failing.',
    ],
    ...overrides,
  });
