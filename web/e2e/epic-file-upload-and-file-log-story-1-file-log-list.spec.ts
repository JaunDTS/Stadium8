/**
 * Story Metadata:
 * - Route: /files (File Importer), /file-log (Approver)
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *   (+ web/src/app/(authenticated)/file-log/page.tsx)
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET **\/v1/auth/userinfo` → 200 with `userInfoFor(role)` from the shared
 *     identity source (`web/src/mocks/data/identity.ts`).
 *   - `GET /transactions-api/v1/file-logs?IsActive=Yes|No` → 200 with the active /
 *     inactive part of a `FileLogList` built from the shared `file-log` factories
 *     (`web/src/mocks/data/file-log.ts`); the app loads both and lists them together.
 *   - Every other `**\/transactions-api/**` call → aborted; this story asserts the
 *     file log only.
 * - Implementation pattern this assumes:
 *   - The file list is fetched FROM THE BROWSER (a client component calling
 *     `getFileLogs('Yes')` and `getFileLogs('No')` through `@/lib/api/client`), because page.route() cannot
 *     intercept fetches made by the Next.js server (server components, route
 *     handlers, Server Actions). Sorting and paging happen client-side over the
 *     one fetched list.
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 *   - The file log is a real table named "File log". Each sortable header is a
 *     `columnheader` carrying `aria-sort` and holding a button with the column's
 *     name ("File name", "Process date", "Records", "Status"); the ↕ / ↑ / ↓ arrow
 *     is `aria-hidden`. Records sort numerically (8 before 12).
 *   - The pager's page-size control is the Shadcn select: a `combobox` named
 *     "Rows per page" whose `option`s are "5", "10", "20", "50". "Previous" / "Next"
 *     are buttons; the summary reads "{from}–{to} of {count} files" (en dash) and
 *     the page label "Page {p} of {pages}".
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic file-upload-and-file-log, Story 1: File log with sorting,
 * paging and status badges.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page } from '@playwright/test';

import type { FileLog } from '../src/types/api-generated';
// Shared mock data — relative imports, not @/.
import {
  createFileLog,
  createFileLogListFor,
  createMixedFileLogEntries,
} from '../src/mocks/data/file-log';
import { userInfoFor } from '../src/mocks/data/identity';
import {
  APPROVER_ROLE_NAME,
  FILE_IMPORTER_ROLE_NAME,
} from '../src/mocks/data/role';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const FILE_LOGS_REQUEST =
  /\/transactions-api\/v1\/file-logs\?(.*&)?IsActive=(Yes|No)(&|$)/;

/**
 * Fake a signed-in session for `roleName`: a mock HttpOnly `session` cookie plus the
 * role's userinfo from the shared identity source.
 */
async function signInAs(page: Page, roleName: string): Promise<void> {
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
      body: JSON.stringify(userInfoFor(roleName)),
    }),
  );
}

/**
 * Answer the file log calls from `entries`: `IsActive=Yes` gets the active ones,
 * `IsActive=No` the inactive ones. Registered after the catch-all abort, so it wins.
 */
async function serveFileLogs(page: Page, entries: FileLog[]): Promise<void> {
  await page.route(FILE_LOGS_REQUEST, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        createFileLogListFor(
          new URL(route.request().url()).searchParams.get('IsActive'),
          entries,
        ),
      ),
    }),
  );
}

async function chooseRowsPerPage(page: Page, rowsPerPage: string) {
  await page.getByRole('combobox', { name: 'Rows per page' }).click();
  await page.getByRole('option', { name: rowsPerPage, exact: true }).click();
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

/** Twelve files, one per day in March, so the log spans several pages at 5 or 10 rows. */
const twelveFiles = (): FileLog[] =>
  Array.from({ length: 12 }, (_, index) => {
    const day = String(index + 1).padStart(2, '0');
    return createFileLog({
      Id: index + 1,
      CurrentFileName: `transactions_2026-03-${day}.csv`,
      ProcessDate: `2026-03-${day} 09:00:00`,
    });
  });

test.describe('Epic file-upload-and-file-log, Story 1: File log with sorting, paging and status badges', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-3
  test('a column heading sorts ascending then descending, one column at a time, and returns to page 1', async ({
    page,
  }) => {
    await signInAs(page, FILE_IMPORTER_ROLE_NAME);
    await serveFileLogs(page, createMixedFileLogEntries());
    await page.goto('/files');

    const fileLogTable = page.getByRole('table', { name: 'File log' });
    const dataRows = fileLogTable
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    const processDateHeader = fileLogTable.getByRole('columnheader', {
      name: 'Process date',
    });
    const recordsHeader = fileLogTable.getByRole('columnheader', {
      name: 'Records',
    });
    const fileNameHeader = fileLogTable.getByRole('columnheader', {
      name: 'File name',
    });

    await expect(dataRows).toHaveCount(6);
    await expect(processDateHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(recordsHeader).not.toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );
    await expectNoAccessibilityViolations(page);

    await chooseRowsPerPage(page, '5');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();

    await recordsHeader.getByRole('button', { name: 'Records' }).click();

    await expect(recordsHeader).toHaveAttribute('aria-sort', 'ascending');
    await expect(processDateHeader).not.toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );
    await expect(fileNameHeader).not.toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
    await expect(
      page.getByText('1–5 of 6 files', { exact: true }),
    ).toBeVisible();
    await expect(dataRows).toHaveCount(5);
    // Records 8, 12, 20, 27, 31
    await expect(dataRows).toContainText([
      'transactions_2026-04-17.txt',
      'transactions_2026-04-19.csv',
      'transactions_2026-04-15.csv',
      'transactions_2026-04-18.csv',
      'transactions_2026-04-20.csv',
    ]);

    await recordsHeader.getByRole('button', { name: 'Records' }).click();

    await expect(recordsHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(processDateHeader).not.toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );
    await expect(dataRows).toHaveCount(5);
    // Records 45, 31, 27, 20, 12
    await expect(dataRows).toContainText([
      'transactions_2026-04-16.csv',
      'transactions_2026-04-20.csv',
      'transactions_2026-04-18.csv',
      'transactions_2026-04-15.csv',
      'transactions_2026-04-19.csv',
    ]);
  });

  // AC-4
  test('the pager shows its summary, rows-per-page choice and page controls, even on a single page, and a new page size returns to page 1', async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveFileLogs(page, twelveFiles());
    await page.goto('/file-log');

    const fileLogTable = page.getByRole('table', { name: 'File log' });
    const dataRows = fileLogTable
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    const rowsPerPage = page.getByRole('combobox', { name: 'Rows per page' });
    const previousButton = page.getByRole('button', {
      name: 'Previous',
      exact: true,
    });
    const nextButton = page.getByRole('button', { name: 'Next', exact: true });

    // One page holds every file at the default 20 rows, and the pager still shows.
    await expect(dataRows).toHaveCount(12);
    await expect(
      page.getByText('1–12 of 12 files', { exact: true }),
    ).toBeVisible();
    await expect(rowsPerPage).toHaveText('20');
    await expect(page.getByText('Page 1 of 1', { exact: true })).toBeVisible();
    await expect(previousButton).toBeVisible();
    await expect(nextButton).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await rowsPerPage.click();
    await expect(page.getByRole('option')).toHaveText(['5', '10', '20', '50']);
    await page.getByRole('option', { name: '5', exact: true }).click();

    await expect(dataRows).toHaveCount(5);
    await expect(
      page.getByText('1–5 of 12 files', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 3', { exact: true })).toBeVisible();

    await nextButton.click();
    await nextButton.click();

    await expect(
      page.getByText('11–12 of 12 files', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Page 3 of 3', { exact: true })).toBeVisible();
    await expect(dataRows).toHaveCount(2);

    await previousButton.click();
    await expect(
      page.getByText('6–10 of 12 files', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Page 2 of 3', { exact: true })).toBeVisible();

    await chooseRowsPerPage(page, '10');

    await expect(
      page.getByText('1–10 of 12 files', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
    await expect(dataRows).toHaveCount(10);
  });
});
