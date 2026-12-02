/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `**\/transactions-api/**` → aborted by default; the routes below override it.
 *   - GET  `**\/v1/auth/userinfo` → 200 with `userInfoFor('File Importer')`.
 *   - GET  `/transactions-api/v1/file-logs?IsActive=Yes|No` → the active / inactive part
 *     of the shared mixed-status file log (all active); after the upload, the same list
 *     with the new file (Id 7) at the top.
 *   - GET  `/transactions-api/v1/file-settings` → the shared settings list (one active).
 *   - POST `/transactions-api/v1/files/upload` → 200 `createUploadResponse()` (Id 7).
 *   - GET  `/transactions-api/v1/file-process-logs/{Id}` → that file's shared sample
 *     steps, newest first as the live back-end sends them.
 *   - GET  `/transactions-api/v1/files/validation-errors[/columns]` → no failed
 *     records / the shared column set (loaded by the panel from a later story).
 * - Implementation pattern this assumes:
 *   - Every file call is made FROM THE BROWSER through the same-origin
 *     `/transactions-api` proxy (client-component fetches via `@/lib/api/client`),
 *     because page.route() cannot intercept Node-side fetches (server components,
 *     route handlers, Server Actions).
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie; app code
 *     never reads its value.
 *   - "Choose file" is a button that opens the browser file picker; "Upload" sends it.
 *   - The File details panel is a `region` named "File details" holding the file name
 *     as a level-2 heading and a `table` named "Processing steps".
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic file-upload-and-file-log, Story 3: File details panel with
 * processing steps.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page, Route } from '@playwright/test';

// Shared mock data — relative imports, not @/.
import { createUploadResponse } from '../src/mocks/data/default-response';
import {
  createFileLog,
  createFileLogListFor,
  createMixedFileLogEntries,
  FILE_STATUS_FINISHED,
} from '../src/mocks/data/file-log';
import {
  createFileProcessLogList,
  createFileProcessSteps,
} from '../src/mocks/data/file-process-log';
import { createFileSettingReadList } from '../src/mocks/data/file-setting';
import { userInfoFor } from '../src/mocks/data/identity';
import { FILE_IMPORTER_ROLE_NAME } from '../src/mocks/data/role';
import { createValidationErrorColumnList } from '../src/mocks/data/validation-error-column';
import { createValidationErrors } from '../src/mocks/data/validation-errors';

import type { FileLog } from '../src/types/api-generated';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const UPLOADED_FILE_NAME = 'transactions_2026-04-21.csv';
const uploadResponse = createUploadResponse();
const uploadedFile = createFileLog({
  Id: uploadResponse.Id,
  ProcessDate: '2026-04-21 09:15:00',
  CurrentFileName: UPLOADED_FILE_NAME,
  RecordCount: '20',
  CurrentStatus: FILE_STATUS_FINISHED,
  LastExecutedActivityName: 'End',
});

const fulfillJson = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });

const isTransactionsApiPath = (url: URL, endpoint: string) =>
  url.pathname === `/transactions-api${endpoint}`;

/** Fake a signed-in File Importer: a mock HttpOnly `session` cookie plus userinfo. */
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
    fulfillJson(route, userInfoFor(FILE_IMPORTER_ROLE_NAME)),
  );
}

/**
 * Mock the file back-end: the file log gains the uploaded file once the upload
 * has been accepted; each file's processing steps come from the shared samples.
 */
async function mockFileBackend(page: Page): Promise<void> {
  const fileLog: { entries: FileLog[] } = {
    entries: createMixedFileLogEntries(),
  };

  await page.route(
    (url) => isTransactionsApiPath(url, '/v1/file-logs'),
    (route) =>
      fulfillJson(
        route,
        createFileLogListFor(
          new URL(route.request().url()).searchParams.get('IsActive'),
          fileLog.entries,
        ),
      ),
  );

  await page.route(
    (url) => isTransactionsApiPath(url, '/v1/file-settings'),
    (route) => fulfillJson(route, createFileSettingReadList()),
  );

  await page.route(
    (url) => isTransactionsApiPath(url, '/v1/files/upload'),
    (route) => {
      fileLog.entries = [uploadedFile, ...createMixedFileLogEntries()];
      return fulfillJson(route, uploadResponse);
    },
  );

  await page.route(
    (url) => url.pathname.startsWith('/transactions-api/v1/file-process-logs/'),
    (route) => {
      const fileLogId = Number(
        new URL(route.request().url()).pathname.split('/').pop(),
      );
      const file = fileLog.entries.find((entry) => entry.Id === fileLogId);
      if (!file) {
        return fulfillJson(route, { Messages: ['File log not found.'] }, 404);
      }
      return fulfillJson(
        route,
        createFileProcessLogList(
          createFileProcessSteps(FILE_STATUS_FINISHED, file.CurrentFileName),
        ),
      );
    },
  );

  await page.route(
    (url) => isTransactionsApiPath(url, '/v1/files/validation-errors'),
    (route) => fulfillJson(route, createValidationErrors([])),
  );

  await page.route(
    (url) => isTransactionsApiPath(url, '/v1/files/validation-errors/columns'),
    (route) => fulfillJson(route, createValidationErrorColumnList()),
  );
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic file-upload-and-file-log, Story 3: File details panel with processing steps', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-4
  test('after a successful upload, File details opens for the newly uploaded file', async ({
    page,
  }) => {
    await signInAsFileImporter(page);
    await mockFileBackend(page);
    await page.goto('/files');

    await expect(
      page.getByRole('button', {
        name: 'transactions_2026-04-20.csv',
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText('Select a file', { exact: true }),
    ).toBeVisible();

    const fileChooserPromise = page.waitForEvent('filechooser');
    await page
      .getByRole('button', { name: 'Choose file', exact: true })
      .click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: UPLOADED_FILE_NAME,
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'Reference,TransactionDate,AccountNumber,Description,Amount,TransactionType,Currency\n' +
          'TXN-20260421-0001,2026/04/21 08:12,1001-2034-5567,Woolworths Sandton,487.32,D,ZAR\n',
      ),
    });
    await page.getByRole('button', { name: 'Upload', exact: true }).click();

    const fileDetails = page.getByRole('region', { name: 'File details' });
    await expect(
      fileDetails.getByRole('heading', { level: 2, name: UPLOADED_FILE_NAME }),
    ).toBeVisible();
    const stepsTable = fileDetails.getByRole('table', {
      name: 'Processing steps',
    });
    await expect(
      stepsTable.getByRole('cell', {
        name: 'ValidateFileDuplicate',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText('Select a file', { exact: true })).toHaveCount(
      0,
    );

    await expectNoAccessibilityViolations(page);
  });
});
