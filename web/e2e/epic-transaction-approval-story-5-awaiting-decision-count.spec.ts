/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/components/app-shell/SideNav.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET **\/v1/auth/userinfo` → 200 with `userInfoFor('Approver')` from the shared
 *     identity source (`web/src/mocks/data/identity.ts`).
 *   - `GET /transactions-api/v1/transactions` → 200 with a `TransactionReadList` built
 *     from the shared transaction factories (`web/src/mocks/data/transaction.ts`). The
 *     mock keeps the list's state: every later GET returns the statuses as the mocked
 *     decisions left them.
 *   - `POST /transactions-api/v1/transactions/approve?TransactionId={id}` and
 *     `/reject?TransactionId={id}` → 200 `createDecisionResponse({ Id })` (from
 *     `web/src/mocks/data/default-response.ts`) and the transaction becomes Approved /
 *     Rejected, except for a transaction the back-end refuses: that one gets a 500
 *     `DefaultResponse` with `MessageType: 'Error'` and stays Imported.
 *   - Every other `**\/transactions-api/**` call → aborted.
 * - Implementation pattern this assumes:
 *   - The count is loaded FROM THE BROWSER (a client component calling
 *     `getTransactions()` through `@/lib/api/client`), because page.route() cannot
 *     intercept fetches made by the Next.js server. It counts the Imported
 *     transactions in that list (no count endpoint exists).
 *   - The count is the pill badge on the Approver's "Transactions" link in the side
 *     nav (`navigation` landmark "Main"), announced as "{N} awaiting a decision" — so
 *     the link's accessible name is "Transactions" followed by "{N} awaiting a
 *     decision". It is part of the signed-in frame, so it shows on every screen.
 *   - After every approve or reject run the count is brought back in step with the
 *     back-end (the decided transactions no longer count; a refused one still does).
 *   - Transactions screen controls (stories 2–4): row checkboxes "Select {Reference}";
 *     selection-bar buttons "Approve {N}" / "Reject {N}"; dialogs "Approve {N} selected
 *     transactions?" / "Reject {N} selected transactions?" with confirm buttons
 *     "Approve {N} transactions" / "Reject {N} transactions"; the reject dialog's text
 *     area is labelled "Rejection reason".
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-approval, Story 5: Awaiting-decision count in the
 * navigation.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page } from '@playwright/test';

import type {
  TransactionRead,
  TransactionRejectWrite,
} from '../src/types/api-generated';
// Shared mock data — relative imports, not @/.
import {
  createDecisionResponse,
  createDefaultResponse,
} from '../src/mocks/data/default-response';
import { userInfoFor } from '../src/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '../src/mocks/data/role';
import {
  APPROVER_DISPLAY_NAME,
  createMixedTransactions,
  createTransactionList,
  TRANSACTION_STATUS_APPROVED,
  TRANSACTION_STATUS_REJECTED,
} from '../src/mocks/data/transaction';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const TRANSACTIONS_LIST_REQUEST =
  /\/transactions-api\/v1\/transactions(\?.*)?$/;
const APPROVE_REQUEST = /\/transactions-api\/v1\/transactions\/approve\?/;
const REJECT_REQUEST = /\/transactions-api\/v1\/transactions\/reject\?/;

/** The Approver's "Transactions" nav link while it shows `count` awaiting a decision. */
const awaitingDecisionLinkName = (count: number) =>
  new RegExp(`^Transactions\\s*${count} awaiting a decision$`);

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

const transactionIdOf = (requestUrl: string): number =>
  Number(new URL(requestUrl).searchParams.get('TransactionId'));

/**
 * A stateful TransactionManagement mock: GET lists `transactions` as they currently
 * stand; approve / reject decide one transaction per call. Ids in `refusedIds` are
 * refused with a 500 and stay Imported. Registered after the catch-all abort, so it wins.
 */
async function serveTransactionsBackend(
  page: Page,
  transactions: TransactionRead[],
  refusedIds: number[] = [],
): Promise<void> {
  const serverTransactions = transactions.map((transaction) => ({
    ...transaction,
  }));

  const decide = (
    transactionId: number,
    decision: Partial<TransactionRead>,
  ) => {
    const decided = serverTransactions.find(
      (transaction) => transaction.Id === transactionId,
    );
    if (decided) {
      Object.assign(decided, decision, {
        LastChangedUser: APPROVER_DISPLAY_NAME,
        LastChangedDate: '2026-04-21 10:00:00',
      });
    }
  };

  const refuse = (transactionId: number) => ({
    status: 500,
    contentType: 'application/json',
    body: JSON.stringify(
      createDefaultResponse({
        Id: transactionId,
        MessageType: 'Error',
        Messages: ['Transaction could not be updated'],
      }),
    ),
  });

  const confirmDecision = (transactionId: number) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(createDecisionResponse({ Id: transactionId })),
  });

  await page.route(TRANSACTIONS_LIST_REQUEST, (route) => {
    if (route.request().method() !== 'GET') return route.abort();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(createTransactionList(serverTransactions)),
    });
  });

  await page.route(APPROVE_REQUEST, (route) => {
    const transactionId = transactionIdOf(route.request().url());
    if (refusedIds.includes(transactionId)) {
      return route.fulfill(refuse(transactionId));
    }
    decide(transactionId, {
      Status: TRANSACTION_STATUS_APPROVED,
      UserNote: '',
    });
    return route.fulfill(confirmDecision(transactionId));
  });

  await page.route(REJECT_REQUEST, (route) => {
    const transactionId = transactionIdOf(route.request().url());
    if (refusedIds.includes(transactionId)) {
      return route.fulfill(refuse(transactionId));
    }
    const rejection = route.request().postDataJSON() as TransactionRejectWrite;
    decide(transactionId, {
      Status: TRANSACTION_STATUS_REJECTED,
      UserNote: rejection.UserNote,
    });
    return route.fulfill(confirmDecision(transactionId));
  });
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic transaction-approval, Story 5: Awaiting-decision count in the navigation', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-3
  test('the count goes down by the number of transactions actually approved or rejected', async ({
    page,
  }) => {
    // createMixedTransactions(): Imported ×5 — Ids 8, 7, 5, 3, 1. Id 5
    // (TXN-20260419-0002) is refused by the back-end and stays Imported.
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactionsBackend(page, createMixedTransactions(), [5]);
    await page.goto('/transactions');

    const sideNav = page.getByRole('navigation', { name: 'Main' });

    await expect(
      sideNav.getByRole('link', { name: awaitingDecisionLinkName(5) }),
    ).toBeVisible();
    await expect(
      page.getByRole('checkbox', { name: 'Select TXN-20260420-0003' }),
    ).toBeVisible();
    await expectNoAccessibilityViolations(page);

    // Approve two — both succeed.
    await page
      .getByRole('checkbox', { name: 'Select TXN-20260420-0003' })
      .check();
    await page
      .getByRole('checkbox', { name: 'Select TXN-20260420-0001' })
      .check();
    await page.getByRole('button', { name: 'Approve 2', exact: true }).click();
    const approveDialog = page.getByRole('dialog', {
      name: 'Approve 2 selected transactions?',
    });
    await approveDialog
      .getByRole('button', { name: 'Approve 2 transactions', exact: true })
      .click();

    await expect(approveDialog).toBeHidden();
    await expect(
      sideNav.getByRole('link', { name: awaitingDecisionLinkName(3) }),
    ).toBeVisible();

    // Reject two — the back-end refuses TXN-20260419-0002, so only one is decided.
    await page
      .getByRole('checkbox', { name: 'Select TXN-20260419-0002' })
      .check();
    await page
      .getByRole('checkbox', { name: 'Select TXN-20260415-0005' })
      .check();
    await page.getByRole('button', { name: 'Reject 2', exact: true }).click();
    const rejectDialog = page.getByRole('dialog', {
      name: 'Reject 2 selected transactions?',
    });
    await rejectDialog
      .getByRole('textbox', { name: /^Rejection reason/ })
      .fill('Refund not supported by a credit note');
    await rejectDialog
      .getByRole('button', { name: 'Reject 2 transactions', exact: true })
      .click();

    await expect(rejectDialog).toBeHidden();
    await expect(
      sideNav.getByRole('link', { name: awaitingDecisionLinkName(2) }),
    ).toBeVisible();
  });

  // AC-4
  test("the count shows on the Approver's other screens, not only on Transactions", async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    await serveTransactionsBackend(page, createMixedTransactions());
    await page.goto('/file-log');

    const sideNav = page.getByRole('navigation', { name: 'Main' });

    await expect(
      sideNav.getByRole('link', { name: 'File log', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      sideNav.getByRole('link', { name: awaitingDecisionLinkName(5) }),
    ).toBeVisible();

    await sideNav
      .getByRole('link', { name: 'Transaction records', exact: true })
      .click();

    await expect(page).toHaveURL(/\/transaction-records$/);
    await expect(
      sideNav.getByRole('link', { name: 'Transaction records', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      sideNav.getByRole('link', { name: awaitingDecisionLinkName(5) }),
    ).toBeVisible();
  });
});
