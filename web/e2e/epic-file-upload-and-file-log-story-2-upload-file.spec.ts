/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET /v1/auth/userinfo` → 200 with `userInfoFor('File Importer')` from the shared
 *     identity source.
 *   - The same-origin TransactionManagement proxy (`/transactions-api/v1/...`):
 *     `GET file-logs?IsActive=Yes|No` (stateful: the new file is added once the upload
 *     succeeds; `Yes` answers the active files, `No` the inactive ones — none here),
 *     `GET file-settings`, `POST files/upload`, and the details-panel reads
 *     (`file-process-logs/{Id}`, `files/validation-errors[/columns]`). Anything else
 *     under `/transactions-api/` is aborted.
 *   - The upload mock behaves like the back-end's contract: it answers 200 only when
 *     the request is a POST with the raw file as `application/octet-stream` and the
 *     single active setting's `FileSettingId` / `FileSettingName` plus `FileName` as
 *     query values; otherwise 400.
 * - Implementation pattern this assumes:
 *   - The file log, the file-setting lookup and the upload are fetched FROM THE BROWSER
 *     (client components through `@/lib/api/client`), because page.route() cannot
 *     intercept Node-side fetches (server components, route handlers, Server Actions).
 *   - A signed-in session is faked with an HttpOnly `session` cookie; app code never
 *     reads its value.
 *   - The "Choose file" button opens a hidden file input that carries the same label.
 *   - The file log is the table with a "File name" column header; the selected file's
 *     row carries `aria-selected="true"`. The pager shows "Page {p} of {pages}" with
 *     "Previous" / "Next" buttons, 20 rows per page by default.
 *   - The success confirmation is the shared toast (its "Dismiss message" button), with
 *     the toast system's own 6-second timer, driven here by page.clock.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic file-upload-and-file-log, Story 2: Upload a transactions file and
 * see the outcome.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Locator, Page, Route } from '@playwright/test';

// Shared project-wide mock data — relative imports, not @/.
import { userInfoFor } from '../src/mocks/data/identity';
import { FILE_IMPORTER_ROLE_NAME } from '../src/mocks/data/role';
import {
  createDefaultResponse,
  createUploadResponse,
} from '../src/mocks/data/default-response';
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
import {
  createFileSetting,
  createFileSettingReadList,
} from '../src/mocks/data/file-setting';
import { createValidationErrorColumnList } from '../src/mocks/data/validation-error-column';
import { createValidationErrors } from '../src/mocks/data/validation-errors';

import type { FileLog } from '../src/types/api-generated';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const TRANSACTIONS_API = '/transactions-api';
const NEW_FILE_ID = 22;
const NEW_FILE_NAME = 'transactions_2026-04-21.csv';
const SAMPLE_FILE_CONTENTS = [
  'Reference,TransactionDate,AccountNumber,Description,Amount,TransactionType,Currency',
  'TXN-20260421-0001,2026/04/21 08:12,1001-2034-5567,Woolworths Sandton,487.32,D,ZAR',
].join('\n');

const newlyUploadedFile = createFileLog({
  Id: NEW_FILE_ID,
  CurrentFileName: NEW_FILE_NAME,
  ProcessDate: '2026-04-21 09:15:00',
  RecordCount: '1',
});

/** 21 earlier files (one more than the default page holds), so the log has two pages. */
const twoPagesOfEarlierFiles = (): FileLog[] =>
  Array.from({ length: 21 }, (_, index) => {
    const dayOfMonth = String(index + 1).padStart(2, '0');
    return createFileLog({
      Id: index + 1,
      CurrentFileName: `transactions_2026-03-${dayOfMonth}.csv`,
      ProcessDate: `2026-03-${dayOfMonth} 09:00:00`,
    });
  });

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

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
    fulfillJson(route, userInfoFor(FILE_IMPORTER_ROLE_NAME)),
  );
}

/**
 * Mock the TransactionManagement endpoints this screen calls. The file log is
 * stateful: once an upload is accepted, the new file is added to it.
 */
async function mockTransactionsApi(
  page: Page,
  earlierFiles: FileLog[],
): Promise<void> {
  let hasUploaded = false;
  const activeSetting = createFileSetting();
  const isTransactionsApiPath = (path: string) => (url: URL) =>
    url.pathname === `${TRANSACTIONS_API}${path}`;

  // Registered first so the specific routes below take precedence.
  await page.route(`**${TRANSACTIONS_API}/**`, (route) => route.abort());

  await page.route(isTransactionsApiPath('/v1/file-logs'), (route) =>
    fulfillJson(
      route,
      createFileLogListFor(
        new URL(route.request().url()).searchParams.get('IsActive'),
        hasUploaded ? [newlyUploadedFile, ...earlierFiles] : earlierFiles,
      ),
    ),
  );
  await page.route(isTransactionsApiPath('/v1/file-settings'), (route) =>
    fulfillJson(route, createFileSettingReadList()),
  );
  await page.route(
    (url) =>
      url.pathname.startsWith(`${TRANSACTIONS_API}/v1/file-process-logs/`),
    (route) =>
      fulfillJson(
        route,
        createFileProcessLogList(
          createFileProcessSteps(FILE_STATUS_FINISHED, NEW_FILE_NAME),
        ),
      ),
  );
  await page.route(
    isTransactionsApiPath('/v1/files/validation-errors/columns'),
    (route) => fulfillJson(route, createValidationErrorColumnList()),
  );
  await page.route(
    isTransactionsApiPath('/v1/files/validation-errors'),
    (route) => fulfillJson(route, createValidationErrors([])),
  );
  await page.route(isTransactionsApiPath('/v1/files/upload'), (route) => {
    const request = route.request();
    const query = new URL(request.url()).searchParams;
    const contentType = request.headers()['content-type'] ?? '';
    const matchesUploadContract =
      request.method() === 'POST' &&
      contentType.includes('application/octet-stream') &&
      query.get('FileSettingId') === String(activeSetting.Id) &&
      query.get('FileSettingName') === activeSetting.Name &&
      query.get('FileName') === NEW_FILE_NAME;

    if (!matchesUploadContract) {
      return fulfillJson(
        route,
        createDefaultResponse({
          MessageType: 'Error',
          Messages: [
            'Upload rejected: expected the raw file with the active file setting and file name.',
          ],
        }),
        400,
      );
    }
    hasUploaded = true;
    return fulfillJson(route, createUploadResponse({ Id: NEW_FILE_ID }));
  });
}

/** Choose the sample file with "Choose file", then select "Upload". */
async function chooseAndUploadNewFile(page: Page): Promise<void> {
  await page.getByLabel('Choose file', { exact: true }).setInputFiles({
    name: NEW_FILE_NAME,
    mimeType: 'text/csv',
    buffer: Buffer.from(SAMPLE_FILE_CONTENTS),
  });
  await page.getByRole('button', { name: 'Upload', exact: true }).click();
}

function fileLogTable(page: Page): Locator {
  return page
    .getByRole('table')
    .filter({ has: page.getByRole('columnheader', { name: /File name/ }) });
}

function confirmationToastDismiss(page: Page): Locator {
  return page.getByRole('button', { name: 'Dismiss message', exact: true });
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic file-upload-and-file-log, Story 2: Upload a transactions file', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-4
  test('after a successful upload the new file is the selected row in the file log, back on page 1', async ({
    page,
  }) => {
    const earlierFiles = twoPagesOfEarlierFiles();
    await signInAsFileImporter(page);
    await mockTransactionsApi(page, earlierFiles);

    await page.goto('/files');
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    await expect(
      fileLogTable(page).getByRole('cell', {
        name: 'transactions_2026-03-01.csv',
        exact: true,
      }),
    ).toBeVisible();

    await chooseAndUploadNewFile(page);

    await expect(
      page.getByRole('button', { name: 'Dismiss upload message' }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();

    const newFileRow = fileLogTable(page)
      .getByRole('row')
      .filter({
        has: page.getByRole('cell', { name: NEW_FILE_NAME, exact: true }),
      });
    await expect(newFileRow).toBeVisible();
    await expect(newFileRow).toHaveAttribute('aria-selected', 'true');
    await expect(
      fileLogTable(page).getByRole('row', { selected: true }),
    ).toHaveCount(1);

    await expect(confirmationToastDismiss(page)).toBeVisible();
    await expectNoAccessibilityViolations(page);
  });

  // AC-5
  test('the upload confirmation clears by itself about 6 seconds after it appears', async ({
    page,
  }) => {
    await page.clock.install();
    await signInAsFileImporter(page);
    await mockTransactionsApi(page, createMixedFileLogEntries());

    await page.goto('/files');
    await expect(
      page.getByRole('button', { name: 'Upload', exact: true }),
    ).toBeVisible();

    await chooseAndUploadNewFile(page);

    const dismissConfirmation = confirmationToastDismiss(page);
    await expect(dismissConfirmation).toBeVisible();

    await page.clock.runFor(5000);
    await expect(dismissConfirmation).toBeVisible();

    await page.clock.runFor(2000);
    await expect(dismissConfirmation).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Dismiss upload message' }),
    ).toBeVisible();
  });
});
