/**
 * Story Metadata:
 * - Route: /transaction-records
 * - Target File: web/src/app/(authenticated)/transaction-records/page.tsx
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
 *     records list only.
 * - Implementation pattern this assumes:
 *   - The list is fetched FROM THE BROWSER (a client component calling the shared
 *     `getTransactions()` / `loadTransactions()` through `@/lib/api/client`, via
 *     `useApiData`), because page.route() cannot intercept fetches made by the Next.js
 *     server (server components, route handlers, Server Actions). Filtering, sorting
 *     and paging run client-side over the one fetched list.
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 *   - The list is a real table named "Transaction records" (by its h1); each row's
 *     Reference is its own cell. Sortable headers are `columnheader`s carrying
 *     `aria-sort`, each holding a button with the column's name (shared
 *     `SortableTableHead`); default sort Date descending.
 *   - The filter row is a `search` landmark named "Filter transaction records" holding
 *     fields labelled "Reference" and "Description", plus "Clear all filters" while any
 *     filter is set. Filters apply as the user types — a case-insensitive "contains" on
 *     the trimmed value — and return the list to page 1.
 *   - The footer pager is the shared `ListPager`: summary "{from}–{to} of {count}
 *     records" (en dash), "Page {p} of {pages}", "Previous" / "Next" buttons, and a
 *     `combobox` "Rows per page" with options "5", "10", "20", "50" (default 20).
 *   - The table is ~1530px wide with no horizontal scroller around it: the document
 *     itself scrolls sideways (so the keyboard's arrow keys scroll it when nothing is
 *     focused).
 *   - The Approver's side nav (`navigation` "Main") has a "Transaction records" link
 *     marked `aria-current="page"` when open. A File Importer opening
 *     /transaction-records keeps the URL and sees the app frame's Permission denied
 *     panel ("You don't have access to Transaction records").
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-records-export, Story 1: Look up transaction records.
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
  IMPORTER_DISPLAY_NAME,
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

/**
 * Eight mixed-status records from three files plus 25 undecided ones: 33, two pages at 20.
 * Amounts: the 25 undecided run 101.01 (TXN-20260416-0001) up to 125.25; the mixed ones
 * are 142.80 … 12 500.00 (TXN-20260420-0001).
 */
const thirtyThreeRecords = (): TransactionRead[] => [
  ...createMixedTransactions(),
  ...createImportedTransactions(25),
];

function recordsTableOf(page: Page) {
  return page.getByRole('table', { name: 'Transaction records' });
}

function dataRowsOf(page: Page) {
  return recordsTableOf(page)
    .getByRole('row')
    .filter({ has: page.getByRole('cell') });
}

function recordRowOf(page: Page, reference: string) {
  return recordsTableOf(page)
    .getByRole('row')
    .filter({
      has: page.getByRole('cell', { name: reference, exact: true }),
    });
}

test.describe('Epic transaction-records-export, Story 1: Look up transaction records', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-3
  test('Reference and Description filters narrow as the user types, one column sorts at a time ascending then reversed, the pager offers 5/10/20/50 "records", and each change returns to page 1', async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactions(page, thirtyThreeRecords());
    await page.goto('/transaction-records');

    const recordsTable = recordsTableOf(page);
    const dataRows = dataRowsOf(page);
    const filterRow = page.getByRole('search', {
      name: 'Filter transaction records',
    });
    const referenceFilter = filterRow.getByLabel('Reference', { exact: true });
    const descriptionFilter = filterRow.getByLabel('Description', {
      exact: true,
    });
    const dateHeader = recordsTable.getByRole('columnheader', { name: 'Date' });
    const amountHeader = recordsTable.getByRole('columnheader', {
      name: 'Amount',
    });
    const amountSortButton = amountHeader.getByRole('button', {
      name: 'Amount',
    });
    const rowsPerPage = page.getByRole('combobox', { name: 'Rows per page' });
    const nextButton = page.getByRole('button', { name: 'Next', exact: true });

    // Default: 20 rows, newest Date first, pager in "records".
    await expect(dataRows).toHaveCount(20);
    await expect(
      page.getByText('1–20 of 33 records', { exact: true }),
    ).toBeVisible();
    await expect(rowsPerPage).toHaveText('20');
    await expect(dateHeader).toHaveAttribute('aria-sort', 'descending');
    await expectNoAccessibilityViolations(page);

    // A filter change returns to page 1; matching is trimmed and case-insensitive.
    await nextButton.click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    // 31 references start "TXN-2026041" (04-15, 04-16, 04-19).
    await referenceFilter.fill('  txn-2026041  ');
    await expect(
      page.getByText('1–20 of 31 records', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();

    await referenceFilter.fill(' txn-20260419 ');
    await expect(dataRows).toHaveCount(3);
    await descriptionFilter.fill('UBER');
    await expect(dataRows).toHaveCount(1);
    await expect(
      recordsTable.getByRole('cell', {
        name: 'TXN-20260419-0002',
        exact: true,
      }),
    ).toBeVisible();

    // Nothing matches → the no-match state.
    await descriptionFilter.fill('no-such-description');
    await expect(
      page.getByText('No transaction records match the filters.', {
        exact: true,
      }),
    ).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await filterRow.getByRole('button', { name: 'Clear all filters' }).click();
    await expect(referenceFilter).toHaveValue('');
    await expect(descriptionFilter).toHaveValue('');
    await expect(
      page.getByText('1–20 of 33 records', { exact: true }),
    ).toBeVisible();

    // A sort change returns to page 1; first click ascending, the next reverses it.
    await nextButton.click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    await amountSortButton.click();
    await expect(amountHeader).toHaveAttribute('aria-sort', 'ascending');
    await expect(dateHeader).not.toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();

    await amountSortButton.click();
    await expect(amountHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(dateHeader).not.toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );

    // A page-size change returns to page 1; the options are 5 / 10 / 20 / 50.
    await nextButton.click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    await rowsPerPage.click();
    await expect(page.getByRole('option')).toHaveText(['5', '10', '20', '50']);
    await page.getByRole('option', { name: '5', exact: true }).click();

    await expect(dataRows).toHaveCount(5);
    await expect(
      page.getByText('1–5 of 33 records', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 7', { exact: true })).toBeVisible();
    // Amount descending: 12 500.00, 1 834.60, 1 299.99, 912.45, 650.00.
    await expect(dataRows).toContainText([
      'TXN-20260420-0001',
      'TXN-20260419-0004',
      'TXN-20260415-0005',
      'TXN-20260420-0003',
      'TXN-20260415-0003',
    ]);

    await nextButton.click();
    await expect(page.getByText('Page 2 of 7', { exact: true })).toBeVisible();
    await amountSortButton.click();
    await expect(amountHeader).toHaveAttribute('aria-sort', 'ascending');
    await expect(page.getByText('Page 1 of 7', { exact: true })).toBeVisible();
    // Amount ascending: 101.01 … 105.05.
    await expect(dataRows).toContainText([
      'TXN-20260416-0001',
      'TXN-20260416-0002',
      'TXN-20260416-0003',
      'TXN-20260416-0004',
      'TXN-20260416-0005',
    ]);
  });

  // AC-5
  test("in a window narrower than the table, the page itself scrolls sideways — no scroller inside the table — so a mid-list row's Rejection reason, Changed by and Changed on are reachable by keyboard", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 640 });
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactions(page, thirtyThreeRecords());
    await page.goto('/transaction-records');

    const recordsTable = recordsTableOf(page);
    // Undecided, mid-way down page 1: no reason ("—"), imported by the File Importer.
    const midListRow = recordRowOf(page, 'TXN-20260416-0015');
    const rejectionReasonCell = midListRow.getByRole('cell', {
      name: '—',
      exact: true,
    });
    const changedByCell = midListRow.getByRole('cell', {
      name: IMPORTER_DISPLAY_NAME,
      exact: true,
    });
    const changedOnCell = midListRow.getByRole('cell', {
      name: '2026-04-16 16:20',
      exact: true,
    });

    await expect(dataRowsOf(page)).toHaveCount(20);
    await expect(midListRow).toHaveCount(1);

    // The document is wider than the window: the page itself scrolls sideways.
    const pageOverflowsSideways = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(pageOverflowsSideways).toBe(true);

    // No element between the table and the page scrolls horizontally on its own.
    const innerHorizontalScrollerCount = await recordsTable.evaluate(
      (tableElement) => {
        let scrollerCount = 0;
        let ancestor = tableElement.parentElement;
        while (ancestor && ancestor !== document.body) {
          const { overflowX } = getComputedStyle(ancestor);
          const scrollsSideways =
            (overflowX === 'auto' || overflowX === 'scroll') &&
            ancestor.scrollWidth > ancestor.clientWidth;
          if (scrollsSideways) scrollerCount += 1;
          ancestor = ancestor.parentElement;
        }
        return scrollerCount;
      },
    );
    expect(innerHorizontalScrollerCount).toBe(0);

    // Bring the mid-list row into view vertically only — not the end of the list.
    await midListRow.evaluate((rowElement) => {
      const rowTop = rowElement.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, rowTop - window.innerHeight / 2);
    });
    await expect(changedOnCell).not.toBeInViewport();

    // With nothing focused, the arrow key scrolls the page sideways.
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
    for (let keyPress = 0; keyPress < 40; keyPress += 1) {
      await page.keyboard.press('ArrowRight');
    }

    await expect(rejectionReasonCell).toBeInViewport();
    await expect(changedByCell).toBeInViewport();
    await expect(changedOnCell).toBeInViewport();
    const pageScrolledSideways = await page.evaluate(() => window.scrollX > 0);
    expect(pageScrolledSideways).toBe(true);
  });

  // AC-6
  test('the Approver opens Transaction records from the nav as the current item, while a File Importer opening its address sees "You don\'t have access to Transaction records" and no records', async ({
    page,
  }) => {
    const sideNav = page.getByRole('navigation', { name: 'Main' });
    const transactionRecordsLink = sideNav.getByRole('link', {
      name: 'Transaction records',
      exact: true,
    });

    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactions(page, createMixedTransactions());
    await page.goto('/transactions');
    await expect(transactionRecordsLink).not.toHaveAttribute(
      'aria-current',
      'page',
    );

    await transactionRecordsLink.click();

    await expect(page).toHaveURL(/\/transaction-records$/);
    await expect(transactionRecordsLink).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Transaction records',
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      recordsTableOf(page).getByRole('cell', {
        name: 'TXN-20260420-0003',
        exact: true,
      }),
    ).toBeVisible();

    await signInAs(page, FILE_IMPORTER_ROLE_NAME);
    await page.goto('/transaction-records');

    await expect(page).toHaveURL(/\/transaction-records$/);
    await expect(
      page.getByRole('heading', {
        name: /^You don['’]t have access to Transaction records$/,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Transaction records', exact: true }),
    ).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByText('TXN-20260420-0003')).toHaveCount(0);
    await expect(page.getByText('Consulting fee - Acme Ltd')).toHaveCount(0);
  });
});
