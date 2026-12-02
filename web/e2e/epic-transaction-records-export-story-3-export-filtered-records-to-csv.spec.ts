/**
 * Story Metadata:
 * - Route: /transaction-records
 * - Target File: web/src/app/(authenticated)/transaction-records/page.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET **\/v1/auth/userinfo` → 200 with `userInfoFor('Approver')` from the shared
 *     identity source (`web/src/mocks/data/identity.ts`).
 *   - `GET /transactions-api/v1/transactions` → 200 with a `TransactionReadList` built
 *     from the shared `transaction` factories (`web/src/mocks/data/transaction.ts`),
 *     including the CSV edge-case records (comma, quotes, accents, line break, empty
 *     decision fields).
 *   - Every other `**\/transactions-api/**` call → aborted; the export is built in the
 *     browser from the already-loaded list and makes no back-end call (NFR4).
 * - Implementation pattern this assumes:
 *   - The records are fetched FROM THE BROWSER (a client component calling the
 *     transactions API function through `@/lib/api/client`), because page.route()
 *     cannot intercept fetches made by the Next.js server. Filtering, sorting and paging
 *     run client-side over the one fetched list.
 *   - The CSV file is saved through a real browser download (Blob + an anchor with a
 *     `download` file name), so Playwright's `download` event receives it.
 *   - The file-name timestamp uses the browser's local time; `page.clock.setFixedTime`
 *     pins it.
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 *   - The table is named "Transaction records"; its Amount header is a sort button named
 *     "Amount" (first click ascending). The filter row is a `search` landmark named
 *     "Filter transaction records" with a field labelled "Reference". The pager is the
 *     shared `ListPager` ("Rows per page" combobox, "{from}–{to} of {count} records").
 *   - With nothing ticked and a filter active, the export button is named
 *     "Export {N} filtered to CSV".
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-records-export, Story 3: Export filtered records to CSV.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { readFile } from 'node:fs/promises';

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page } from '@playwright/test';

import type { TransactionRead } from '../src/types/api-generated';
// Shared mock data — relative imports, not @/.
import { userInfoFor } from '../src/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '../src/mocks/data/role';
import {
  createCsvEdgeCaseTransactions,
  createImportedTransactions,
  createMixedTransactions,
  createTransactionList,
} from '../src/mocks/data/transaction';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const TRANSACTIONS_REQUEST = /\/transactions-api\/v1\/transactions(\?.*)?$/;

const UTF8_BYTE_ORDER_MARK = [0xef, 0xbb, 0xbf];

/** Export moment in the browser's local time: 22 April 2026, 14:07. */
const EXPORT_MOMENT = new Date(2026, 3, 22, 14, 7, 0);
const EXPECTED_FILE_NAME = 'transaction-records-20260422-1407.csv';

const CSV_HEADER =
  'Reference,TransactionDate,FileName,AccountNumber,Description,TransactionType,Currency,Amount,Status,UserNote,LastChangedUser,LastChangedDate';

/**
 * The six records whose Reference contains "TXN-2026042" (the two 2026-04-20 mixed
 * records and the four 2026-04-21 edge-case records), in Amount ascending order.
 */
const EXPECTED_ROWS_BY_AMOUNT_ASCENDING = [
  'TXN-20260421-0002,2026-04-21 11:25:00,transactions_2026-04-21.csv,1001-2034-5567,Café Société Crème brûlée,Debit,EUR,86.40,Imported,,John Doe,2026-04-21 16:00:00',
  'TXN-20260420-0003,2026-04-20 09:48:00,transactions_2026-04-20.csv,1001-2034-5567,Checkers Rosebank groceries,Debit,ZAR,912.45,Imported,,John Doe,2026-04-20 10:31:00',
  'TXN-20260421-0003,2026-04-21 13:10:00,transactions_2026-04-21.csv,3003-1120-7781,"Invoice ""INV-0042"" settlement",Debit,ZAR,2345.50,Approved,,Sarah Naidoo,2026-04-22 09:02:00',
  'TXN-20260421-0001,2026-04-21 09:00:00,transactions_2026-04-21.csv,2002-8841-0093,"Transfer to savings\nmonthly top-up",Credit,ZAR,3000.00,Imported,,,',
  'TXN-20260421-0004,2026-04-21 15:40:00,transactions_2026-04-21.csv,3003-1120-7781,"Rent, April 2026 - Unit 4B",Debit,ZAR,8750.00,Rejected,"Duplicate payment, already settled on 2026-04-18",Sarah Naidoo,2026-04-22 09:05:00',
  'TXN-20260420-0001,2026-04-20 08:05:00,transactions_2026-04-20.csv,2002-8841-0093,Consulting fee - Acme Ltd,Credit,USD,12500.00,Imported,,John Doe,2026-04-20 10:31:00',
];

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

/** Answer `GET /v1/transactions`. Registered after the catch-all abort, so it wins. */
async function serveTransactions(
  page: Page,
  transactions: TransactionRead[],
): Promise<void> {
  await page.route(TRANSACTIONS_REQUEST, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createTransactionList(transactions)),
        })
      : route.abort(),
  );
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

/** 37 records: 8 mixed-status, 25 Imported "TXN-20260416-…", and 4 CSV edge cases. */
const thirtySevenRecords = (): TransactionRead[] => [
  ...createMixedTransactions(),
  ...createImportedTransactions(25),
  ...createCsvEdgeCaseTransactions(),
];

test.describe('Epic transaction-records-export, Story 3: Export filtered records to CSV', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-4
  test('"Export {N} filtered to CSV" saves one CSV holding the header and every matching record across all pages, in the current sort order, in the brief\'s format', async ({
    page,
  }) => {
    await page.clock.setFixedTime(EXPORT_MOMENT);
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactions(page, thirtySevenRecords());
    await page.goto('/transaction-records');

    const recordsTable = page.getByRole('table', {
      name: 'Transaction records',
    });
    const dataRows = recordsTable
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(dataRows).toHaveCount(20);

    await page.getByRole('combobox', { name: 'Rows per page' }).click();
    await page.getByRole('option', { name: '5', exact: true }).click();
    await expect(dataRows).toHaveCount(5);

    await page
      .getByRole('search', { name: 'Filter transaction records' })
      .getByLabel('Reference', { exact: true })
      .fill('TXN-2026042');

    // Six records match: five on page 1, one on page 2.
    await expect(
      page.getByText('1–5 of 6 records', { exact: true }),
    ).toBeVisible();

    await recordsTable
      .getByRole('button', { name: 'Amount', exact: true })
      .click();

    const exportFilteredButton = page.getByRole('button', {
      name: 'Export 6 filtered to CSV',
      exact: true,
    });
    await expect(exportFilteredButton).toBeEnabled();
    await expectNoAccessibilityViolations(page);

    const downloadEvent = page.waitForEvent('download');
    await exportFilteredButton.click();
    const download = await downloadEvent;

    expect(download.suggestedFilename()).toBe(EXPECTED_FILE_NAME);

    const fileBytes = await readFile(await download.path());
    expect([...fileBytes.subarray(0, 3)]).toEqual(UTF8_BYTE_ORDER_MARK);

    // A trailing line ending after the last row is allowed; the rows are CRLF-separated.
    const csvText = fileBytes.subarray(3).toString('utf8').replace(/\r\n$/, '');
    expect(csvText).toBe(
      [CSV_HEADER, ...EXPECTED_ROWS_BY_AMOUNT_ASCENDING].join('\r\n'),
    );
  });
});
