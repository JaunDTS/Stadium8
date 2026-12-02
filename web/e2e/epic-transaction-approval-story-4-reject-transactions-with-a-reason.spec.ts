/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/transactions/page.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET /v1/auth/userinfo` → 200 with `userInfoFor('Approver')` from the shared
 *     identity source (display name "Sarah Naidoo").
 *   - The same-origin TransactionManagement proxy (`/transactions-api/v1/...`), stateful:
 *     - `GET transactions` → the current list (starts as `createMixedTransactions()`).
 *     - `POST transactions/reject?TransactionId={Id}` with a `LastChangedUser` header and
 *       a JSON `{ UserNote }` body → records the call; marks the transaction Rejected
 *       with that UserNote and user, then answers `createDecisionResponse`. A transaction
 *       this spec refuses answers `createAlreadyProcessedResponse` — either as a 500, or
 *       as a 200 whose `MessageType` is "Error" — and is marked decided by another
 *       Approver. A call that breaks the contract (wrong method, unknown Id, no
 *       `LastChangedUser`, no string `UserNote`) gets a 400.
 *     - Anything else under `/transactions-api/` is aborted.
 * - Implementation pattern this assumes:
 *   - The list load and each rejection are fetched FROM THE BROWSER (client components
 *     through `@/lib/api/client`), because page.route() cannot intercept Node-side
 *     fetches (server components, route handlers, Server Actions).
 *   - A signed-in session is faked with an HttpOnly `session` cookie; app code never
 *     reads its value.
 *   - Row checkboxes are labelled "Select {Reference}"; "Reject {N}" opens a Shadcn
 *     Dialog (role="dialog") titled "Reject {N} selected transactions?" with a
 *     "Rejection reason" text area and a "Reject {N} transaction(s)" confirm button.
 *   - The decision results are an inline `role="alert"` holding a "Dismiss decision
 *     results" button; the matching toast is the shared toast (its "Dismiss message"
 *     button). The toast system's own 6-second auto-dismiss is driven by page.clock.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic transaction-approval, Story 4: Reject transactions with a reason.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Locator, Page, Route } from '@playwright/test';

// Shared project-wide mock data — relative imports, not @/.
import { userInfoFor } from '../src/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '../src/mocks/data/role';
import {
  createAlreadyProcessedResponse,
  createDecisionResponse,
  createDefaultResponse,
} from '../src/mocks/data/default-response';
import {
  APPROVER_DISPLAY_NAME,
  createMixedTransactions,
  createTransactionList,
  OTHER_APPROVER_DISPLAY_NAME,
  TRANSACTION_STATUS_APPROVED,
  TRANSACTION_STATUS_REJECTED,
} from '../src/mocks/data/transaction';

import type { TransactionRead } from '../src/types/api-generated';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const TRANSACTIONS_API = '/transactions-api';

// Undecided (Imported) transactions from `createMixedTransactions()`, by Id.
const NEWEST_REFERENCE = 'TXN-20260420-0003'; // Id 8
const CONSULTING_FEE_REFERENCE = 'TXN-20260420-0001'; // Id 7
const UBER_TRIP_REFERENCE = 'TXN-20260419-0002'; // Id 5

const REJECTION_REASON = 'Card payment not recognised by the account holder';
const ALREADY_PROCESSED_MESSAGE =
  createAlreadyProcessedResponse().Messages?.[0] ?? '';
/** Longer than the toast system's 6-second auto-dismiss. */
const LONGER_THAN_TOAST_AUTO_DISMISS_MS = 10_000;

/** How the mock back-end refuses a transaction another Approver decided first. */
type Refusal = 'http-500' | 'error-message-type';

interface RecordedRejection {
  transactionId: number;
  userNote: unknown;
  lastChangedUser: string | undefined;
}

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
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

function userNoteOf(postData: string | null): unknown {
  if (!postData) return undefined;
  try {
    return (JSON.parse(postData) as { UserNote?: unknown }).UserNote;
  } catch {
    return undefined;
  }
}

/**
 * Mock the TransactionManagement endpoints this screen calls. The list is stateful:
 * each accepted rejection marks its transaction Rejected; each refusal marks it decided
 * by another Approver. Returns the rejection calls as the back-end received them.
 */
async function mockTransactionsApi(
  page: Page,
  refusals: ReadonlyMap<number, Refusal> = new Map(),
): Promise<RecordedRejection[]> {
  let transactions: TransactionRead[] = createMixedTransactions();
  const recordedRejections: RecordedRejection[] = [];
  const isTransactionsApiPath = (path: string) => (url: URL) =>
    url.pathname === `${TRANSACTIONS_API}${path}`;

  // Registered first so the specific routes below take precedence.
  await page.route(`**${TRANSACTIONS_API}/**`, (route) => route.abort());

  await page.route(isTransactionsApiPath('/v1/transactions'), (route) =>
    fulfillJson(route, createTransactionList(transactions)),
  );
  await page.route(
    isTransactionsApiPath('/v1/transactions/reject'),
    (route) => {
      const request = route.request();
      const transactionId = Number(
        new URL(request.url()).searchParams.get('TransactionId'),
      );
      const lastChangedUser = request.headers()['lastchangeduser'];
      const userNote = userNoteOf(request.postData());
      const isKnownTransaction = transactions.some(
        (transaction) => transaction.Id === transactionId,
      );

      if (
        request.method() !== 'POST' ||
        !isKnownTransaction ||
        !lastChangedUser ||
        typeof userNote !== 'string'
      ) {
        return fulfillJson(
          route,
          createDefaultResponse({
            MessageType: 'Error',
            Messages: [
              'Reject refused: expected a POST with TransactionId, a LastChangedUser header and a UserNote body.',
            ],
          }),
          400,
        );
      }

      recordedRejections.push({ transactionId, userNote, lastChangedUser });
      const refusal = refusals.get(transactionId);

      if (refusal) {
        transactions = transactions.map((transaction) =>
          transaction.Id === transactionId
            ? {
                ...transaction,
                Status: TRANSACTION_STATUS_APPROVED,
                LastChangedUser: OTHER_APPROVER_DISPLAY_NAME,
                LastChangedDate: '2026-04-21 09:10:00',
              }
            : transaction,
        );
        return fulfillJson(
          route,
          createAlreadyProcessedResponse({ Id: transactionId }),
          refusal === 'http-500' ? 500 : 200,
        );
      }

      transactions = transactions.map((transaction) =>
        transaction.Id === transactionId
          ? {
              ...transaction,
              Status: TRANSACTION_STATUS_REJECTED,
              UserNote: userNote,
              LastChangedUser: lastChangedUser,
              LastChangedDate: '2026-04-21 09:20:00',
            }
          : transaction,
      );
      return fulfillJson(route, createDecisionResponse({ Id: transactionId }));
    },
  );

  return recordedRejections;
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

function rejectDialog(page: Page, count: number): Locator {
  return page.getByRole('dialog', {
    name: `Reject ${count} selected transactions?`,
  });
}

function reasonField(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: /^Rejection reason/ });
}

function transactionRow(page: Page, reference: string): Locator {
  return page.getByRole('row').filter({
    has: page.getByRole('cell', { name: reference, exact: true }),
  });
}

function decisionResultsAlert(page: Page): Locator {
  return page.getByRole('alert').filter({
    has: page.getByRole('button', { name: 'Dismiss decision results' }),
  });
}

function dismissToastButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Dismiss message', exact: true });
}

/** The shared toast holding the "Dismiss message" button. */
function resultsToast(page: Page): Locator {
  return dismissToastButton(page).locator('xpath=..');
}

function byTransactionId(
  first: RecordedRejection,
  second: RecordedRejection,
): number {
  return first.transactionId - second.transactionId;
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic transaction-approval, Story 4: Reject transactions with a reason', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-4
  test('confirming with a reason rejects every selected transaction with the trimmed reason and shows the results and the reason on each row', async ({
    page,
  }) => {
    await signInAsApprover(page);
    const recordedRejections = await mockTransactionsApi(page);

    await page.goto('/transactions');
    await selectTransactions(page, [NEWEST_REFERENCE, UBER_TRIP_REFERENCE]);
    await page.getByRole('button', { name: 'Reject 2', exact: true }).click();

    const dialog = rejectDialog(page, 2);
    await expect(dialog).toBeVisible();
    await expect(reasonField(dialog)).toBeVisible();
    await expectNoAccessibilityViolations(page);

    const confirmButton = dialog.getByRole('button', {
      name: 'Reject 2 transactions',
      exact: true,
    });
    await confirmButton.click();
    await expect(dialog.getByText('Enter a rejection reason.')).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await reasonField(dialog).fill(`   ${REJECTION_REASON}  `);
    await confirmButton.click();

    await expect(dialog).toBeHidden();
    const results = decisionResultsAlert(page);
    await expect(results).toContainText('2 transactions rejected.');
    await expect(results).not.toContainText('failed');
    await expect(resultsToast(page)).toContainText('2 transactions rejected.');

    expect([...recordedRejections].sort(byTransactionId)).toEqual([
      {
        transactionId: 5,
        userNote: REJECTION_REASON,
        lastChangedUser: APPROVER_DISPLAY_NAME,
      },
      {
        transactionId: 8,
        userNote: REJECTION_REASON,
        lastChangedUser: APPROVER_DISPLAY_NAME,
      },
    ]);

    for (const reference of [NEWEST_REFERENCE, UBER_TRIP_REFERENCE]) {
      const row = transactionRow(page, reference);
      await expect(row).toContainText(TRANSACTION_STATUS_REJECTED);
      await expect(row).toContainText(`Reason: ${REJECTION_REASON}`);
    }
    await expectNoAccessibilityViolations(page);
  });

  // AC-5
  test('when some transactions are refused, the rest are still rejected, each refused one is listed with its message, and the warning toast stays until dismissed', async ({
    page,
  }) => {
    await page.clock.install();
    await signInAsApprover(page);
    const recordedRejections = await mockTransactionsApi(
      page,
      new Map<number, Refusal>([
        [7, 'http-500'],
        [5, 'error-message-type'],
      ]),
    );

    await page.goto('/transactions');
    await selectTransactions(page, [
      NEWEST_REFERENCE,
      CONSULTING_FEE_REFERENCE,
      UBER_TRIP_REFERENCE,
    ]);
    await page.getByRole('button', { name: 'Reject 3', exact: true }).click();

    const dialog = rejectDialog(page, 3);
    await reasonField(dialog).fill(REJECTION_REASON);
    await dialog
      .getByRole('button', { name: 'Reject 3 transactions', exact: true })
      .click();

    await expect(dialog).toBeHidden();
    const results = decisionResultsAlert(page);
    await expect(results).toContainText(
      '1 transaction rejected. 2 transactions failed.',
    );
    await expect(results).toContainText('These transactions were not changed:');
    const refusedTransactions = results.getByRole('listitem');
    await expect(refusedTransactions).toHaveCount(2);
    await expect(
      refusedTransactions.filter({ hasText: CONSULTING_FEE_REFERENCE }),
    ).toContainText(ALREADY_PROCESSED_MESSAGE);
    await expect(
      refusedTransactions.filter({ hasText: UBER_TRIP_REFERENCE }),
    ).toContainText(ALREADY_PROCESSED_MESSAGE);
    await expect(
      refusedTransactions.filter({ hasText: NEWEST_REFERENCE }),
    ).toHaveCount(0);

    expect(
      [...recordedRejections]
        .sort(byTransactionId)
        .map((rejection) => rejection.transactionId),
    ).toEqual([5, 7, 8]);
    const rejectedRow = transactionRow(page, NEWEST_REFERENCE);
    await expect(rejectedRow).toContainText(TRANSACTION_STATUS_REJECTED);
    await expect(rejectedRow).toContainText(`Reason: ${REJECTION_REASON}`);

    await expect(resultsToast(page)).toContainText(
      '1 transaction rejected. 2 transactions failed.',
    );
    await expectNoAccessibilityViolations(page);

    await page.clock.runFor(LONGER_THAN_TOAST_AUTO_DISMISS_MS);
    await expect(dismissToastButton(page)).toBeVisible();
    await expect(resultsToast(page)).toContainText(
      '1 transaction rejected. 2 transactions failed.',
    );

    await dismissToastButton(page).click();
    await expect(dismissToastButton(page)).toHaveCount(0);
    await expect(results).toBeVisible();
  });
});
