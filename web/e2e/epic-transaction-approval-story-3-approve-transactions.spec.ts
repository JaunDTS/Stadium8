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
 *     identity source (display name "Sarah Naidoo").
 *   - The same-origin TransactionManagement proxy (`/transactions-api/v1/...`):
 *     `GET transactions` (stateful: an approved transaction comes back Approved, with
 *     the `LastChangedUser` header value the approve call carried as its last change)
 *     and `POST transactions/approve?TransactionId={Id}`. Anything else under
 *     `/transactions-api/` is aborted.
 *   - The approve mock behaves like the back-end's contract: it answers only a POST
 *     with a known numeric `TransactionId` query value and a non-empty
 *     `LastChangedUser` header; otherwise 400. A refused transaction is answered either
 *     with a 500 or with a 200 whose `MessageType` is "Error" (both carry the back-end's
 *     `Messages`), and comes back on the reloaded list as decided by another Approver.
 * - Implementation pattern this assumes:
 *   - The list and every approve call are made FROM THE BROWSER (client components
 *     through `@/lib/api/client`, e.g. `approveTransaction(id, displayName)`), because
 *     page.route() cannot intercept Node-side fetches (server components, route
 *     handlers, Server Actions). Approve is one call per selected transaction.
 *   - A signed-in session is faked with an HttpOnly `session` cookie; app code never
 *     reads its value.
 *   - Row checkboxes are `checkbox`es named "Select {Reference}"; the selection bar
 *     reads "{N} transaction(s) selected" / "Select transactions to approve or reject
 *     them." and its button "Approve {N}". The confirmation is a `dialog` named
 *     "Approve {N} selected transaction(s)?" with the confirm button
 *     "Approve {N} transaction(s)".
 *   - The decision results are a `role="alert"` holding the "Dismiss decision results"
 *     button; failures are list items "{Reference} — {message}" under "These
 *     transactions were not changed:". The matching toast is the shared toast (its
 *     "Dismiss message" button) in the toast container's `aria-live="polite"` region;
 *     the partial-failure warning toast has no auto-dismiss timer (page.clock).
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-approval, Story 3: Approve transactions.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Locator, Page, Route } from '@playwright/test';

// Shared project-wide mock data — relative imports, not @/.
import {
  createAlreadyProcessedResponse,
  createDecisionResponse,
  createDefaultResponse,
} from '../src/mocks/data/default-response';
import { userInfoFor } from '../src/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '../src/mocks/data/role';
import {
  APPROVER_DISPLAY_NAME,
  createMixedTransactions,
  createTransactionList,
  OTHER_APPROVER_DISPLAY_NAME,
  TRANSACTION_STATUS_APPROVED,
} from '../src/mocks/data/transaction';

import type {
  DefaultResponse,
  TransactionRead,
} from '../src/types/api-generated';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const TRANSACTIONS_API = '/transactions-api';
const DECIDED_AT = '2026-04-22 10:05:00';
/** Longer than the toast system's 6-second auto-dismiss. */
const PAST_TOAST_AUTO_DISMISS_MS = 10_000;

interface RefusedDecision {
  status: number;
  body: DefaultResponse;
}

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

function referenceOf(transactionId: number): string {
  const transaction = createMixedTransactions().find(
    (candidate) => candidate.Id === transactionId,
  );
  if (!transaction?.Reference) {
    throw new Error(`No mock transaction with Id ${transactionId}`);
  }
  return transaction.Reference;
}

/** Fake a signed-in Approver: a mock HttpOnly `session` cookie plus their userinfo. */
async function signInAsApprover(page: Page): Promise<void> {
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
    fulfillJson(route, userInfoFor(APPROVER_ROLE_NAME)),
  );
}

/**
 * Mock the TransactionManagement endpoints this screen calls. The list is stateful:
 * an approved transaction is returned Approved by the acting user; a refused one is
 * returned as already decided by another Approver.
 */
async function mockTransactionsApi(
  page: Page,
  refusedDecisions: Map<number, RefusedDecision> = new Map(),
): Promise<void> {
  let transactions: TransactionRead[] = createMixedTransactions();
  const isTransactionsApiPath = (path: string) => (url: URL) =>
    url.pathname === `${TRANSACTIONS_API}${path}`;
  const markApproved = (transactionId: number, decidedBy: string) => {
    transactions = transactions.map((transaction) =>
      transaction.Id === transactionId
        ? {
            ...transaction,
            Status: TRANSACTION_STATUS_APPROVED,
            UserNote: '',
            LastChangedUser: decidedBy,
            LastChangedDate: DECIDED_AT,
          }
        : transaction,
    );
  };

  // Registered first so the specific routes below take precedence.
  await page.route(`**${TRANSACTIONS_API}/**`, (route) => route.abort());

  await page.route(isTransactionsApiPath('/v1/transactions'), (route) =>
    fulfillJson(route, createTransactionList(transactions)),
  );
  await page.route(
    isTransactionsApiPath('/v1/transactions/approve'),
    (route) => {
      const request = route.request();
      const transactionId = Number(
        new URL(request.url()).searchParams.get('TransactionId'),
      );
      const actingUser = request.headers()['lastchangeduser'] ?? '';
      const isKnownTransaction = transactions.some(
        (transaction) => transaction.Id === transactionId,
      );
      if (
        request.method() !== 'POST' ||
        !isKnownTransaction ||
        actingUser.trim() === ''
      ) {
        return fulfillJson(
          route,
          createDefaultResponse({
            MessageType: 'Error',
            Messages: [
              'Approve rejected: expected a POST with a known TransactionId and the LastChangedUser header.',
            ],
          }),
          400,
        );
      }

      const refusal = refusedDecisions.get(transactionId);
      if (refusal) {
        markApproved(transactionId, OTHER_APPROVER_DISPLAY_NAME);
        return fulfillJson(route, refusal.body, refusal.status);
      }

      markApproved(transactionId, actingUser);
      return fulfillJson(route, createDecisionResponse({ Id: transactionId }));
    },
  );
}

async function selectTransactions(
  page: Page,
  references: string[],
): Promise<void> {
  for (const reference of references) {
    await page
      .getByRole('checkbox', { name: `Select ${reference}`, exact: true })
      .check();
  }
}

function transactionRow(page: Page, reference: string): Locator {
  return page.getByRole('row').filter({ hasText: reference });
}

function decisionResultsAlert(page: Page): Locator {
  return page.getByRole('alert').filter({
    has: page.getByRole('button', { name: 'Dismiss decision results' }),
  });
}

function toastDismissButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Dismiss message', exact: true });
}

/** The toast container (the polite live region) while it holds a toast. */
function toastRegion(page: Page): Locator {
  return page
    .locator('[aria-live="polite"]')
    .filter({ has: toastDismissButton(page) });
}

async function expectApprovedBySignedInApprover(
  page: Page,
  reference: string,
): Promise<void> {
  const row = transactionRow(page, reference);
  await expect(
    row.getByText(TRANSACTION_STATUS_APPROVED, { exact: true }),
  ).toBeVisible();
  await expect(row).toContainText(APPROVER_DISPLAY_NAME);
  await expect(row).not.toContainText('Awaiting decision');
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic transaction-approval, Story 3: Approve transactions', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-3
  test('confirming approves every selected transaction, reports it in the results and a toast, and the list shows them Approved by the Approver', async ({
    page,
  }) => {
    const selectedReferences = [referenceOf(8), referenceOf(7), referenceOf(5)];
    await signInAsApprover(page);
    await mockTransactionsApi(page);

    await page.goto('/transactions');
    await selectTransactions(page, selectedReferences);
    await expect(
      page.getByText('3 transactions selected', { exact: true }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Approve 3', exact: true }).click();
    const dialog = page.getByRole('dialog', {
      name: 'Approve 3 selected transactions?',
    });
    await expect(dialog).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await dialog
      .getByRole('button', { name: 'Approve 3 transactions', exact: true })
      .click();

    await expect(dialog).toBeHidden();
    const resultsAlert = decisionResultsAlert(page);
    await expect(resultsAlert).toContainText('3 transactions approved.');
    await expect(resultsAlert).not.toContainText('failed');
    await expect(toastRegion(page)).toContainText('3 transactions approved.');
    await expect(
      page.getByText('Select transactions to approve or reject them.', {
        exact: true,
      }),
    ).toBeVisible();

    for (const reference of selectedReferences) {
      await expectApprovedBySignedInApprover(page, reference);
    }
    await expectNoAccessibilityViolations(page);
  });

  // AC-4
  test('refused transactions are listed with their own messages while the rest are approved, and the warning toast stays until dismissed', async ({
    page,
  }) => {
    const approvedReferences = [referenceOf(8), referenceOf(3)];
    const refusedWithServerError = referenceOf(7);
    const refusedWithErrorMessageType = referenceOf(5);
    const alreadyProcessedMessage =
      createAlreadyProcessedResponse().Messages?.[0] ?? '';
    const noLongerAwaitingMessage =
      'Transaction is no longer awaiting a decision';

    await page.clock.install();
    await signInAsApprover(page);
    await mockTransactionsApi(
      page,
      new Map<number, RefusedDecision>([
        [7, { status: 500, body: createAlreadyProcessedResponse({ Id: 7 }) }],
        [
          5,
          {
            status: 200,
            body: createAlreadyProcessedResponse({
              Id: 5,
              Messages: [noLongerAwaitingMessage],
            }),
          },
        ],
      ]),
    );

    await page.goto('/transactions');
    await selectTransactions(page, [
      referenceOf(8),
      refusedWithServerError,
      refusedWithErrorMessageType,
      referenceOf(3),
    ]);
    await page.getByRole('button', { name: 'Approve 4', exact: true }).click();
    const dialog = page.getByRole('dialog', {
      name: 'Approve 4 selected transactions?',
    });
    await dialog
      .getByRole('button', { name: 'Approve 4 transactions', exact: true })
      .click();

    await expect(dialog).toBeHidden();
    const resultsAlert = decisionResultsAlert(page);
    await expect(resultsAlert).toContainText(
      '2 transactions approved. 2 transactions failed.',
    );
    await expect(resultsAlert).toContainText(
      'These transactions were not changed:',
    );
    const failureLines = resultsAlert.getByRole('listitem');
    await expect(failureLines).toHaveCount(2);
    await expect(
      failureLines.filter({ hasText: refusedWithServerError }),
    ).toContainText(`${refusedWithServerError} — ${alreadyProcessedMessage}`);
    await expect(
      failureLines.filter({ hasText: refusedWithErrorMessageType }),
    ).toContainText(
      `${refusedWithErrorMessageType} — ${noLongerAwaitingMessage}`,
    );

    for (const reference of approvedReferences) {
      await expectApprovedBySignedInApprover(page, reference);
    }

    const warningToast = toastRegion(page);
    await expect(warningToast).toContainText(
      '2 transactions approved. 2 transactions failed.',
    );
    await page.clock.runFor(PAST_TOAST_AUTO_DISMISS_MS);
    await expect(warningToast).toContainText(
      '2 transactions approved. 2 transactions failed.',
    );

    await toastDismissButton(page).click();
    await expect(toastDismissButton(page)).toHaveCount(0);
    await expect(resultsAlert).toBeVisible();
  });
});
