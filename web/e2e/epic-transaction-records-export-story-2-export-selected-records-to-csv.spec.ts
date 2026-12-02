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
 *     from the shared `transaction` factories (`web/src/mocks/data/transaction.ts`).
 *   - Every other `**\/transactions-api/**` call → aborted. Exporting makes no back-end
 *     call (NFR4), so the export must not depend on one.
 * - Implementation pattern this assumes:
 *   - The records are fetched FROM THE BROWSER (a client component calling the
 *     transactions list API function through `@/lib/api/client`), because page.route()
 *     cannot intercept fetches made by the Next.js server. Filtering, sorting, paging
 *     and the selection all live client-side over the one fetched list.
 *   - The CSV is built in the browser from the loaded records and saved as a Blob
 *     download (`<a download="transaction-records-YYYYMMDD-HHMM.csv">`), which Playwright
 *     observes as a `download` event. The file-name time is the browser's local time;
 *     this spec pins the clock (`page.clock.setFixedTime`) and the time zone.
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 *   - The records `table` is named "Transaction records"; column headers are
 *     `SortableTableHead` buttons ("Amount", …) with `aria-sort`.
 *   - The filter row is a `search` landmark named "Filter transaction records" with
 *     `textbox`es named "Reference" and "Description" and a "Clear Reference filter" button.
 *   - Row checkboxes are `checkbox`es named "Select {Reference} for export". The selection
 *     bar reads "{N} transaction(s) selected" / "Select transactions, or filter the list,
 *     to export them to CSV."; the export button is "Export to CSV" (disabled) with
 *     nothing selected and no filter, otherwise "Export {N} to CSV".
 *   - The footer pager is the shared `ListPager`: "Previous" / "Next" buttons and
 *     "Page {p} of {pages}"; the default page size is 20, newest Date first.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-records-export, Story 2: Export selected records to CSV.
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

const NOTHING_SELECTED_TEXT =
  'Select transactions, or filter the list, to export them to CSV.';

/** 14:07 on 22 April 2026 in Johannesburg — the browser's local time during the export. */
const EXPORT_TIME_ZONE = 'Africa/Johannesburg';
const EXPORT_MOMENT = new Date('2026-04-22T14:07:00+02:00');
const EXPECTED_FILE_NAME = 'transaction-records-20260422-1407.csv';

const UTF8_BYTE_ORDER_MARK = [0xef, 0xbb, 0xbf];

/**
 * The selected records from `createCsvEdgeCaseTransactions()` + `createMixedTransactions()`,
 * in Amount ascending order (the list's sort at export time), written exactly as the
 * back-end returns them except Amount (two decimals, no thousands separator). Values
 * holding a comma, a double quote or a line break are quoted, with quotes doubled.
 */
const EXPECTED_CSV_LINES = [
  'Reference,TransactionDate,FileName,AccountNumber,Description,TransactionType,Currency,Amount,Status,UserNote,LastChangedUser,LastChangedDate',
  'TXN-20260421-0002,2026-04-21 11:25:00,transactions_2026-04-21.csv,1001-2034-5567,Café Société Crème brûlée,Debit,EUR,86.40,Imported,,John Doe,2026-04-21 16:00:00',
  'TXN-20260415-0002,2026-04-15 08:34:00,transactions_2026-04-15.csv,1001-2034-5567,Woolworths Sandton,Debit,ZAR,487.32,Imported,,John Doe,2026-04-15 17:52:00',
  'TXN-20260421-0003,2026-04-21 13:10:00,transactions_2026-04-21.csv,3003-1120-7781,"Invoice ""INV-0042"" settlement",Debit,ZAR,2345.50,Approved,,Sarah Naidoo,2026-04-22 09:02:00',
  'TXN-20260421-0001,2026-04-21 09:00:00,transactions_2026-04-21.csv,2002-8841-0093,"Transfer to savings\nmonthly top-up",Credit,ZAR,3000.00,Imported,,,',
  'TXN-20260421-0004,2026-04-21 15:40:00,transactions_2026-04-21.csv,3003-1120-7781,"Rent, April 2026 - Unit 4B",Debit,ZAR,8750.00,Rejected,"Duplicate payment, already settled on 2026-04-18",Sarah Naidoo,2026-04-22 09:05:00',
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

const checkboxFor = (page: Page, reference: string) =>
  page.getByRole('checkbox', {
    name: `Select ${reference} for export`,
    exact: true,
  });

const selectedCountText = (page: Page, selectedCount: number) =>
  page.getByText(`${selectedCount} transactions selected`, { exact: true });

test.describe('Epic transaction-records-export, Story 2: Export selected records to CSV', () => {
  test.use({ timezoneId: EXPORT_TIME_ZONE });

  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-3
  test('records ticked on one page or under one filter stay selected after the page or filters change', async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    // 25 records: page 1 holds TXN-20260416-0025…0006, page 2 holds 0005…0001.
    await serveTransactions(page, createImportedTransactions(25));
    await page.goto('/transaction-records');

    const recordsTable = page.getByRole('table', {
      name: 'Transaction records',
    });
    const dataRows = recordsTable
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    const filterRow = page.getByRole('search', {
      name: 'Filter transaction records',
    });
    const referenceFilter = filterRow.getByRole('textbox', {
      name: 'Reference',
      exact: true,
    });

    await expect(dataRows).toHaveCount(20);
    await expect(
      page.getByText(NOTHING_SELECTED_TEXT, { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Export to CSV', exact: true }),
    ).toBeDisabled();
    await expectNoAccessibilityViolations(page);

    await checkboxFor(page, 'TXN-20260416-0025').click();
    await checkboxFor(page, 'TXN-20260416-0024').click();
    await expect(selectedCountText(page, 2)).toBeVisible();

    // Under a filter that hides both ticks, tick one more.
    await referenceFilter.fill('TXN-20260416-0003');
    await expect(dataRows).toHaveCount(1);
    await expect(selectedCountText(page, 2)).toBeVisible();
    await checkboxFor(page, 'TXN-20260416-0003').click();
    await expect(selectedCountText(page, 3)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Export 3 to CSV', exact: true }),
    ).toBeEnabled();
    await expectNoAccessibilityViolations(page);

    await filterRow
      .getByRole('button', { name: 'Clear Reference filter', exact: true })
      .click();
    await expect(dataRows).toHaveCount(20);
    await expect(checkboxFor(page, 'TXN-20260416-0025')).toBeChecked();
    await expect(checkboxFor(page, 'TXN-20260416-0024')).toBeChecked();

    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    await expect(checkboxFor(page, 'TXN-20260416-0003')).toBeChecked();
    await checkboxFor(page, 'TXN-20260416-0005').click();
    await expect(selectedCountText(page, 4)).toBeVisible();

    await page.getByRole('button', { name: 'Previous', exact: true }).click();
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
    await expect(checkboxFor(page, 'TXN-20260416-0025')).toBeChecked();
    await expect(checkboxFor(page, 'TXN-20260416-0024')).toBeChecked();
    await expect(
      page.getByRole('button', { name: 'Export 4 to CSV', exact: true }),
    ).toBeEnabled();
  });

  // AC-4
  test('"Export {N} to CSV" saves one transaction-records-YYYYMMDD-HHMM.csv holding only the selected records in the current sort order, in the brief\'s CSV format', async ({
    page,
  }) => {
    await page.clock.setFixedTime(EXPORT_MOMENT);
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactions(page, [
      ...createCsvEdgeCaseTransactions(),
      ...createMixedTransactions(),
    ]);
    await page.goto('/transaction-records');

    const recordsTable = page.getByRole('table', {
      name: 'Transaction records',
    });
    const dataRows = recordsTable
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(dataRows).toHaveCount(12);

    // Sort by Amount ascending — different from both the default and the tick order.
    await recordsTable
      .getByRole('button', { name: 'Amount', exact: true })
      .click();
    await expect(
      recordsTable.getByRole('columnheader', { name: 'Amount' }),
    ).toHaveAttribute('aria-sort', 'ascending');

    for (const reference of [
      'TXN-20260421-0004',
      'TXN-20260415-0002',
      'TXN-20260421-0001',
      'TXN-20260421-0003',
      'TXN-20260421-0002',
    ]) {
      await checkboxFor(page, reference).click();
    }
    await expect(selectedCountText(page, 5)).toBeVisible();

    // A filter showing only an unticked record: the export still writes the selection only.
    await page
      .getByRole('search', { name: 'Filter transaction records' })
      .getByRole('textbox', { name: 'Description', exact: true })
      .fill('Engen');
    await expect(dataRows).toHaveCount(1);
    await expect(checkboxFor(page, 'TXN-20260415-0003')).not.toBeChecked();

    const downloadEvent = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Export 5 to CSV', exact: true })
      .click();
    const download = await downloadEvent;

    expect(download.suggestedFilename()).toBe(EXPECTED_FILE_NAME);

    const fileBytes = await readFile(await download.path());
    expect([...fileBytes.subarray(0, UTF8_BYTE_ORDER_MARK.length)]).toEqual(
      UTF8_BYTE_ORDER_MARK,
    );
    const fileText = fileBytes
      .subarray(UTF8_BYTE_ORDER_MARK.length)
      .toString('utf8');
    // A final CRLF after the last record is optional in RFC 4180 CSV.
    expect(fileText.replace(/\r\n$/, '')).toBe(EXPECTED_CSV_LINES.join('\r\n'));
  });
});
