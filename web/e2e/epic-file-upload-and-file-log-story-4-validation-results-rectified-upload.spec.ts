/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET **\/v1/auth/userinfo` → 200 with `userInfoFor('File Importer')` from the
 *     shared identity source; a mock HttpOnly `session` cookie fakes the sign-in.
 *   - `**\/transactions-api/**` (the same-origin TransactionManagement proxy) → one
 *     dispatcher answering from the shared entity factories in `web/src/mocks/data/`:
 *     - GET  /v1/file-logs → the mixed-status log; once the upload has been received,
 *       the rectified file (Id 7, "Import successful") is added at the top.
 *     - GET  /v1/file-process-logs/{Id} → that file's processing steps.
 *     - GET  /v1/files/validation-errors?FileLogId= → three failed records for the
 *       failed file (Id 4), none for any other file.
 *     - GET  /v1/files/validation-errors/columns?FileLogId= → the column definitions.
 *     - GET  /v1/file-settings → the single active file setting.
 *     - POST /v1/files/upload → 200 `createUploadResponse()` (new file log entry Id 7).
 * - Implementation pattern this assumes:
 *   - Every file call is made FROM THE BROWSER through the API client to the
 *     same-origin `/transactions-api/...` path (a client-component fetch), because
 *     page.route() cannot intercept fetches made by the Next.js server (server
 *     components, route handlers, Server Actions).
 *   - The session cookie is browser-managed; app code never reads its value.
 *   - A file is opened by clicking its file-name button in the file log; the File
 *     details panel names it in an h2.
 *   - The validation results table's accessible name is "Validation results".
 *   - "Upload rectified file" opens the upload card's file picker; the chosen file is
 *     then sent with the upload card's "Upload" button (brief W1 steps 2–7), as a new
 *     upload that becomes the selected file.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic file-upload-and-file-log, Story 4: Validation results and
 * uploading a rectified file.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page, Route } from '@playwright/test';

// Shared mock sources — relative imports, not @/.
import { createUploadResponse } from '../src/mocks/data/default-response';
import {
  createFileLog,
  createFileLogList,
  createMixedFileLogEntries,
  FILE_STATUS_IMPORT_SUCCESSFUL,
  FILE_STATUS_VALIDATION_FAILED,
} from '../src/mocks/data/file-log';
import {
  createFileProcessLogList,
  createFileProcessSteps,
} from '../src/mocks/data/file-process-log';
import { createFileSettingReadList } from '../src/mocks/data/file-setting';
import { userInfoFor } from '../src/mocks/data/identity';
import { FILE_IMPORTER_ROLE_NAME } from '../src/mocks/data/role';
import { createValidationErrorColumnList } from '../src/mocks/data/validation-error-column';
import {
  createValidationErrorRecords,
  createValidationErrors,
} from '../src/mocks/data/validation-errors';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// The failed file from `createMixedFileLogEntries()`.
const FAILED_FILE_ID = 4;
const FAILED_FILE_NAME = 'transactions_2026-04-18.csv';

const RECTIFIED_FILE_ID = 7;
const RECTIFIED_FILE_NAME = 'transactions_2026-04-18-rectified.csv';
const RECTIFIED_FILE_CONTENTS = [
  'Reference,TransactionDate,AccountNumber,Description,Amount,TransactionType,Currency',
  'TXN-20260415-0002,2026/04/15 08:34,1001-2034-5567,Woolworths Sandton,487.32,D,ZAR',
].join('\n');

const rectifiedFileLog = createFileLog({
  Id: RECTIFIED_FILE_ID,
  ProcessDate: '2026-04-21 09:15:00',
  CurrentFileName: RECTIFIED_FILE_NAME,
  RecordCount: '27',
  CurrentStatus: FILE_STATUS_IMPORT_SUCCESSFUL,
});

/** Fake a signed-in File Importer: a mock HttpOnly `session` cookie plus their userinfo. */
async function signInAsFileImporter(page: Page): Promise<void> {
  await page.context().addCookies([
    {
      name: 'session',
      value: 'mock-session-token',
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Strict',
    },
  ]);
  await page.route('**/v1/auth/userinfo', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(userInfoFor(FILE_IMPORTER_ROLE_NAME)),
    }),
  );
}

const fulfillJson = (route: Route, body: unknown) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });

/**
 * Mock the TransactionManagement proxy. The file log gains the rectified file once
 * the upload has been received, as the real back-end would after a new upload.
 */
async function mockTransactionsApi(page: Page): Promise<void> {
  const mockBackend = { uploadReceived: false };

  await page.route('**/transactions-api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const endpoint = url.pathname.replace(/^\/transactions-api/, '');
    const fileLogId = Number(url.searchParams.get('FileLogId'));

    if (request.method() === 'POST' && endpoint === '/v1/files/upload') {
      mockBackend.uploadReceived = true;
      return fulfillJson(
        route,
        createUploadResponse({ Id: RECTIFIED_FILE_ID }),
      );
    }
    if (endpoint === '/v1/file-logs') {
      const fileLogs = createMixedFileLogEntries();
      return fulfillJson(
        route,
        createFileLogList(
          mockBackend.uploadReceived
            ? [rectifiedFileLog, ...fileLogs]
            : fileLogs,
        ),
      );
    }
    if (endpoint.startsWith('/v1/file-process-logs/')) {
      const steps =
        Number(endpoint.split('/').pop()) === RECTIFIED_FILE_ID
          ? createFileProcessSteps(
              FILE_STATUS_IMPORT_SUCCESSFUL,
              RECTIFIED_FILE_NAME,
            )
          : createFileProcessSteps(
              FILE_STATUS_VALIDATION_FAILED,
              FAILED_FILE_NAME,
            );
      return fulfillJson(route, createFileProcessLogList(steps));
    }
    if (endpoint === '/v1/files/validation-errors/columns') {
      return fulfillJson(route, createValidationErrorColumnList());
    }
    if (endpoint === '/v1/files/validation-errors') {
      return fulfillJson(
        route,
        createValidationErrors(
          fileLogId === FAILED_FILE_ID ? createValidationErrorRecords() : [],
        ),
      );
    }
    if (endpoint === '/v1/file-settings') {
      return fulfillJson(route, createFileSettingReadList());
    }
    return route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ Messages: [`No mock for ${endpoint}`] }),
    });
  });
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic file-upload-and-file-log, Story 4: Validation results and uploading a rectified file', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-4
  test('"Upload rectified file" opens the picker, and the uploaded file becomes a new, selected file log entry with its own validation results', async ({
    page,
  }) => {
    await signInAsFileImporter(page);
    await mockTransactionsApi(page);
    await page.goto('/files');

    await page
      .getByRole('button', { name: FAILED_FILE_NAME, exact: true })
      .click();

    const validationTable = page.getByRole('table', {
      name: 'Validation results',
    });
    await expect(validationTable).toBeVisible();
    await expect(
      page.getByText('3 records failed', { exact: true }),
    ).toBeVisible();
    await expect(
      validationTable.getByRole('cell', { name: 'TXN-20260415-0002' }),
    ).toBeVisible();
    await expectNoAccessibilityViolations(page);

    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Upload rectified file' }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: RECTIFIED_FILE_NAME,
      mimeType: 'text/csv',
      buffer: Buffer.from(RECTIFIED_FILE_CONTENTS),
    });
    await page.getByRole('button', { name: 'Upload', exact: true }).click();

    await expect(
      page.getByRole('heading', {
        level: 2,
        name: RECTIFIED_FILE_NAME,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('cell', { name: RECTIFIED_FILE_NAME, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('cell', { name: FAILED_FILE_NAME, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('All records passed validation.', { exact: true }),
    ).toBeVisible();
    await expect(validationTable).toHaveCount(0);
    await expect(
      page.getByText('3 records failed', { exact: true }),
    ).toHaveCount(0);
    await expectNoAccessibilityViolations(page);
  });
});
