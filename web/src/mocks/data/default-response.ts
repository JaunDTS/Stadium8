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

/**
 * `POST /v1/transactions/approve` or `/reject` 200 body for one transaction the back-end
 * decided. `Id` is the decided transaction. The API does not document `MessageType`
 * values; `Success` / `Error` follow the upload samples.
 */
export const createDecisionResponse = (
  overrides: Partial<DefaultResponse> = {},
): DefaultResponse =>
  createDefaultResponse({
    Id: 1,
    MessageType: 'Success',
    Messages: ['Transaction updated'],
    ...overrides,
  });

/**
 * Approve / reject body for a transaction the back-end refused because another Approver
 * decided it first (BR3). Unconfirmed whether it comes with a 500 or a 200 whose
 * `MessageType` is `Error` — the app treats both as a failure for that transaction.
 */
export const createAlreadyProcessedResponse = (
  overrides: Partial<DefaultResponse> = {},
): DefaultResponse =>
  createDefaultResponse({
    Id: 1,
    MessageType: 'Error',
    Messages: ['Transaction already processed'],
    ...overrides,
  });
