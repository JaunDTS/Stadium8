/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/transactions/page.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET **\/v1/auth/userinfo` → 200 with `userInfoFor('Approver')` from the shared
 *     identity source (`web/src/mocks/data/identity.ts`).
 *   - `GET /transactions-api/v1/transactions` → 200 with a `TransactionReadList` built
 *     from the shared `transaction` factories (`web/src/mocks/data/transaction.ts`).
 *   - Every other `**\/transactions-api/**` call → aborted; this story asserts the
 *     selection only, and never approves or rejects anything.
 * - Implementation pattern this assumes:
 *   - The transaction list is fetched FROM THE BROWSER (a client component calling the
 *     transactions list API function through `@/lib/api/client`), because page.route()
 *     cannot intercept fetches made by the Next.js server. Filtering, sorting, paging
 *     and the selection all live client-side over the one fetched list, so the
 *     selection survives filter and page changes without a refetch.
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 *   - The filter row is a `search` landmark named "Filter transactions"; the Reference
 *     field is labelled "Reference" with a "Clear Reference filter" button.
 *   - Row checkboxes are `checkbox`es named "Select {Reference}". The selection bar text
 *     reads "{N} transaction(s) selected" / "Select transactions to approve or reject
 *     them.", "Clear selection" is a button, and the decision buttons are named
 *     "Approve" / "Reject" with nothing selected (disabled) and "Approve {N}" /
 *     "Reject {N}" otherwise.
 *   - The footer pager is the shared `ListPager`: "Previous" / "Next" buttons and
 *     "Page {p} of {pages}"; the default page size is 20, newest Date first.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-approval, Story 2: Select transactions.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page } from '@playwright/test';

import type { TransactionRead } from '../src/types/api-generated';
// Shared mock data — relative imports, not @/.
import { userInfoFor } from '../src/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '../src/mocks/data/role';
import {
  createImportedTransactions,
  createTransactionList,
} from '../src/mocks/data/transaction';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const TRANSACTIONS_REQUEST = /\/transactions-api\/v1\/transactions(\?.*)?$/;

const NOTHING_SELECTED_TEXT = 'Select transactions to approve or reject them.';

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

test.describe('Epic transaction-approval, Story 2: Select transactions', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-4
  test('the selection is kept across filter and page changes, and "Clear selection" empties it', async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    // 25 undecided transactions: page 1 holds TXN-20260416-0025…0006, page 2 holds 0005…0001.
    await serveTransactions(page, createImportedTransactions(25));
    await page.goto('/transactions');

    const transactionsTable = page.getByRole('table', { name: 'Transactions' });
    const dataRows = transactionsTable
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    const filterRow = page.getByRole('search', { name: 'Filter transactions' });
    const referenceFilter = filterRow.getByLabel('Reference', { exact: true });
    const checkboxFor = (reference: string) =>
      page.getByRole('checkbox', { name: `Select ${reference}`, exact: true });
    const nothingSelectedText = page.getByText(NOTHING_SELECTED_TEXT, {
      exact: true,
    });
    const nextButton = page.getByRole('button', { name: 'Next', exact: true });
    const previousButton = page.getByRole('button', {
      name: 'Previous',
      exact: true,
    });

    await expect(dataRows).toHaveCount(20);
    await expect(nothingSelectedText).toBeVisible();

    await checkboxFor('TXN-20260416-0025').click();
    await checkboxFor('TXN-20260416-0024').click();
    await expect(
      page.getByText('2 transactions selected', { exact: true }),
    ).toBeVisible();
    await expectNoAccessibilityViolations(page);

    // A Reference filter that hides both ticked rows keeps them selected.
    await referenceFilter.fill('TXN-20260416-0003');
    await expect(dataRows).toHaveCount(1);
    await expect(checkboxFor('TXN-20260416-0025')).toHaveCount(0);
    await expect(
      page.getByText('2 transactions selected', { exact: true }),
    ).toBeVisible();

    await filterRow
      .getByRole('button', { name: 'Clear Reference filter', exact: true })
      .click();
    await expect(dataRows).toHaveCount(20);
    await expect(checkboxFor('TXN-20260416-0025')).toBeChecked();
    await expect(checkboxFor('TXN-20260416-0024')).toBeChecked();

    // Ticking on page 2 adds to the page 1 ticks, which are still there on return.
    await nextButton.click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    await checkboxFor('TXN-20260416-0005').click();
    await expect(
      page.getByText('3 transactions selected', { exact: true }),
    ).toBeVisible();

    await previousButton.click();
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
    await expect(checkboxFor('TXN-20260416-0025')).toBeChecked();
    await expect(checkboxFor('TXN-20260416-0024')).toBeChecked();
    await expect(
      page.getByRole('button', { name: 'Approve 3', exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByRole('button', { name: 'Reject 3', exact: true }),
    ).toBeEnabled();

    await page
      .getByRole('button', { name: 'Clear selection', exact: true })
      .click();

    await expect(nothingSelectedText).toBeVisible();
    await expect(checkboxFor('TXN-20260416-0025')).not.toBeChecked();
    await expect(checkboxFor('TXN-20260416-0024')).not.toBeChecked();
    await expect(
      page.getByRole('button', { name: 'Approve', exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Reject', exact: true }),
    ).toBeDisabled();

    await nextButton.click();
    await expect(checkboxFor('TXN-20260416-0005')).not.toBeChecked();
  });
});
