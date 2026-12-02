/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/transactions/page.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET **\/v1/auth/userinfo` → 200 with `userInfoFor(role)` from the shared
 *     identity source (`web/src/mocks/data/identity.ts`).
 *   - `GET /transactions-api/v1/transactions` → 200 with a `TransactionReadList` built
 *     from the shared `transaction` factories (`web/src/mocks/data/transaction.ts`).
 *   - Every other `**\/transactions-api/**` call → aborted; this story asserts the
 *     transactions list only.
 * - Implementation pattern this assumes:
 *   - The list is fetched FROM THE BROWSER (a client component calling
 *     `getTransactions()` through `@/lib/api/client`, via `useApiData`), because
 *     page.route() cannot intercept fetches made by the Next.js server (server
 *     components, route handlers, Server Actions). Filtering, sorting and paging run
 *     client-side over the one fetched list.
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 *   - The list is a real table named "Transactions"; each row's Reference is its own
 *     cell. The footer pager is the shared `ListPager`: summary
 *     "{from}–{to} of {count} transactions" (en dash), "Page {p} of {pages}",
 *     "Previous" / "Next" buttons.
 *   - The filter row is a `search` landmark named "Filter transactions" holding three
 *     fields labelled "Reference", "Description" and "File name"; each has a clear
 *     button ("Clear Reference filter", "Clear Description filter",
 *     "Clear File name filter"), and the row has a "Clear all filters" button while
 *     any filter is set. Filters apply as the user types (no submit) — a
 *     case-insensitive "contains" on the trimmed value, all together — and return the
 *     list to page 1.
 *   - A File Importer opening /transactions keeps the URL and sees the app frame's
 *     Permission denied panel ("You don't have access to Transactions").
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-approval, Story 1: Find transactions from all files.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page } from '@playwright/test';

import type { TransactionRead } from '../src/types/api-generated';
// Shared mock data — relative imports, not @/.
import { userInfoFor } from '../src/mocks/data/identity';
import {
  APPROVER_ROLE_NAME,
  FILE_IMPORTER_ROLE_NAME,
} from '../src/mocks/data/role';
import {
  createImportedTransactions,
  createMixedTransactions,
  createTransactionList,
} from '../src/mocks/data/transaction';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const TRANSACTIONS_REQUEST = /\/transactions-api\/v1\/transactions(\?.*)?$/;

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

/** Answer `GET /v1/transactions` with `transactions`. Registered after the catch-all abort, so it wins. */
async function serveTransactions(
  page: Page,
  transactions: TransactionRead[],
): Promise<void> {
  await page.route(TRANSACTIONS_REQUEST, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(createTransactionList(transactions)),
    }),
  );
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

/** Eight mixed-status transactions from three files plus 25 undecided ones: 33, two pages at 20. */
const thirtyThreeTransactions = (): TransactionRead[] => [
  ...createMixedTransactions(),
  ...createImportedTransactions(25),
];

test.describe('Epic transaction-approval, Story 1: Find transactions from all files', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-2
  test('Reference, Description and File name filters narrow the list as the user types, together, ignoring case and spaces, back on page 1; clear buttons and "Clear all filters" restore it', async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactions(page, thirtyThreeTransactions());
    await page.goto('/transactions');

    const transactionsTable = page.getByRole('table', { name: 'Transactions' });
    const dataRows = transactionsTable
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    const referenceCell = (reference: string) =>
      transactionsTable.getByRole('cell', { name: reference, exact: true });
    const filterRow = page.getByRole('search', { name: 'Filter transactions' });
    const referenceFilter = filterRow.getByLabel('Reference', { exact: true });
    const descriptionFilter = filterRow.getByLabel('Description', {
      exact: true,
    });
    const fileNameFilter = filterRow.getByLabel('File name', { exact: true });
    const clearAllFilters = filterRow.getByRole('button', {
      name: 'Clear all filters',
    });

    await expect(dataRows).toHaveCount(20);
    await expect(
      page.getByText('1–20 of 33 transactions', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();

    // 31 references start "TXN-2026041" (04-15, 04-16, 04-19): still two pages, back on page 1.
    await referenceFilter.fill('  txn-2026041  ');
    await expect(
      page.getByText('1–20 of 31 transactions', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();

    await referenceFilter.fill(' txn-20260419 ');
    await expect(dataRows).toHaveCount(3);
    await expect(
      page.getByText('1–3 of 3 transactions', { exact: true }),
    ).toBeVisible();

    // Both filters apply together.
    await descriptionFilter.fill('UBER');
    await expect(dataRows).toHaveCount(1);
    await expect(referenceCell('TXN-20260419-0002')).toBeVisible();

    await filterRow
      .getByRole('button', { name: 'Clear Description filter' })
      .click();
    await expect(descriptionFilter).toHaveValue('');
    await expect(dataRows).toHaveCount(3);

    await filterRow
      .getByRole('button', { name: 'Clear Reference filter' })
      .click();
    await expect(referenceFilter).toHaveValue('');
    await expect(
      page.getByText('1–20 of 33 transactions', { exact: true }),
    ).toBeVisible();

    await fileNameFilter.fill(' 2026-04-20.CSV ');
    await expect(dataRows).toHaveCount(2);
    await expect(referenceCell('TXN-20260420-0003')).toBeVisible();
    await expect(referenceCell('TXN-20260420-0001')).toBeVisible();

    await filterRow
      .getByRole('button', { name: 'Clear File name filter' })
      .click();
    await expect(fileNameFilter).toHaveValue('');
    await expect(
      page.getByText('1–20 of 33 transactions', { exact: true }),
    ).toBeVisible();

    // All three filters together.
    await referenceFilter.fill('TXN-20260420');
    await descriptionFilter.fill('acme');
    await fileNameFilter.fill('04-20');
    await expect(dataRows).toHaveCount(1);
    await expect(referenceCell('TXN-20260420-0001')).toBeVisible();

    await clearAllFilters.click();
    await expect(referenceFilter).toHaveValue('');
    await expect(descriptionFilter).toHaveValue('');
    await expect(fileNameFilter).toHaveValue('');
    await expect(
      page.getByText('1–20 of 33 transactions', { exact: true }),
    ).toBeVisible();
    await expect(dataRows).toHaveCount(20);
  });

  // AC-5
  test('a File Importer opening the Transactions address sees the permission-denied screen and no transaction data', async ({
    page,
  }) => {
    await signInAs(page, FILE_IMPORTER_ROLE_NAME);
    await serveTransactions(page, createMixedTransactions());
    await page.goto('/transactions');

    await expect(page).toHaveURL(/\/transactions$/);
    await expect(
      page.getByRole('heading', {
        name: /^You don['’]t have access to Transactions$/,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Transactions', exact: true }),
    ).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByText('TXN-20260420-0003')).toHaveCount(0);
    await expect(page.getByText('Consulting fee - Acme Ltd')).toHaveCount(0);
  });

  // AC-6
  test('the Transactions screen has no accessibility violations with a populated list or when no transaction matches the filters', async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactions(page, createMixedTransactions());
    await page.goto('/transactions');

    const transactionsTable = page.getByRole('table', { name: 'Transactions' });
    await expect(
      transactionsTable.getByRole('cell', {
        name: 'TXN-20260420-0003',
        exact: true,
      }),
    ).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await page
      .getByRole('search', { name: 'Filter transactions' })
      .getByLabel('Reference', { exact: true })
      .fill('no-such-reference');
    await expect(
      page.getByText('No transactions match the filters.', { exact: true }),
    ).toBeVisible();
    await expectNoAccessibilityViolations(page);
  });
});
