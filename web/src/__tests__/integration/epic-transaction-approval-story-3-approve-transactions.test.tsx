/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/transactions/page.tsx
 *
 * Tests for Epic transaction-approval, Story 3: Approve transactions — the Approve
 * confirmation dialog (what it lists, where focus starts, how it closes, and its
 * in-flight state).
 *
 * Render scope: full page. `TransactionsPage` is rendered inside the providers the real
 * app supplies: `SignedInUserProvider` (what `AppFrame` provides) and `ToastProvider`
 * with its `ToastContainer` (what the root layout provides).
 *
 * Contract this test assumes (will fail until implemented — TDD red):
 * - Row checkboxes are `checkbox`es named "Select {Reference}"; the selection bar's
 *   button reads "Approve {N}".
 * - "Approve {N}" opens a `dialog` named "Approve {N} selected transaction(s)?" holding
 *   one list item per selected transaction (Reference, Description, "{amount} {Currency}"
 *   with two decimals and a space as the thousands separator), a "Cancel" button that
 *   has focus when the dialog opens, and the confirm button "Approve {N} transaction(s)".
 * - While the decision is applied, the confirm button reads "Approving…", both buttons
 *   are disabled and Esc is ignored. Approve calls go through `@/lib/api/client`
 *   (`approveTransaction` → `apiClient('/v1/transactions/approve', { params:
 *   { TransactionId } })`).
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import TransactionsPage from '@/app/(authenticated)/transactions/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastContainer } from '@/components/toast/ToastContainer';
import { ToastProvider } from '@/contexts/ToastContext';
import { apiClient, get, post } from '@/lib/api/client';
import type { APIError, QueryParams } from '@/types/api';
import type { DefaultResponse, TransactionRead } from '@/types/api-generated';
// Project-wide mock data — never re-define mock data here.
import { createDecisionResponse } from '@/mocks/data/default-response';
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '@/mocks/data/role';
import {
  APPROVER_DISPLAY_NAME,
  createMixedTransactions,
  createTransactionList,
  TRANSACTION_STATUS_APPROVED,
} from '@/mocks/data/transaction';

vi.mock('@/lib/api/client', () => ({
  apiClient: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/transactions',
  useSearchParams: () => new URLSearchParams(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;
const mockPost = post as ReturnType<typeof vi.fn>;
const mockApiClient = apiClient as ReturnType<typeof vi.fn>;

const APPROVE_ENDPOINT = '/v1/transactions/approve';

interface BackendScenario {
  transactions: TransactionRead[];
  approve: (transactionId: number) => Promise<DefaultResponse>;
}

let backend: BackendScenario;

function notFound(endpoint: string): APIError {
  return {
    message: 'Not Found: The requested resource does not exist',
    statusCode: 404,
    details: ['Resource not found.'],
    endpoint,
  };
}

/** The back-end decides the transaction: it becomes Approved by the signed-in Approver. */
function approveSucceeds(transactionId: number): Promise<DefaultResponse> {
  backend.transactions = backend.transactions.map((transaction) =>
    transaction.Id === transactionId
      ? {
          ...transaction,
          Status: TRANSACTION_STATUS_APPROVED,
          LastChangedUser: APPROVER_DISPLAY_NAME,
        }
      : transaction,
  );
  return Promise.resolve(createDecisionResponse({ Id: transactionId }));
}

function respondTo(endpoint: string, params?: QueryParams): Promise<unknown> {
  if (endpoint === '/v1/transactions') {
    return Promise.resolve(createTransactionList(backend.transactions));
  }
  if (endpoint.startsWith(APPROVE_ENDPOINT)) {
    const queryTransactionId = new URLSearchParams(
      endpoint.split('?')[1] ?? '',
    ).get('TransactionId');
    return backend.approve(Number(params?.TransactionId ?? queryTransactionId));
  }
  return Promise.reject(notFound(endpoint));
}

interface ListedTransaction {
  Reference: string;
  Description: string;
}

/** A transaction from the mixed mock list, by Id, with the fields the dialog names it by. */
function transactionWithId(transactionId: number): ListedTransaction {
  const transaction = createMixedTransactions().find(
    (candidate) => candidate.Id === transactionId,
  );
  if (!transaction?.Reference || !transaction.Description) {
    throw new Error(`No mock transaction with Id ${transactionId}`);
  }
  return {
    Reference: transaction.Reference,
    Description: transaction.Description,
  };
}

function renderTransactionsScreen() {
  return render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(APPROVER_ROLE_NAME)}>
        <TransactionsPage />
      </SignedInUserProvider>
      <ToastContainer />
    </ToastProvider>,
  );
}

async function selectTransactions(
  user: ReturnType<typeof userEvent.setup>,
  references: string[],
): Promise<void> {
  for (const reference of references) {
    await user.click(
      await screen.findByRole('checkbox', { name: `Select ${reference}` }),
    );
  }
}

/** The dialog's line for one transaction: the list item that holds its Reference. */
function dialogLineFor(dialog: HTMLElement, reference: string): HTMLElement {
  const line = within(dialog)
    .getAllByRole('listitem')
    .find((listItem) => listItem.textContent?.includes(reference));
  expect(line).toBeDefined();
  return line as HTMLElement;
}

async function waitForDialogToClose(): Promise<void> {
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
}

/** Nothing was decided: every transaction is still ticked (so still undecided) and no results are shown. */
function expectSelectionUnchanged(references: string[]): void {
  for (const reference of references) {
    expect(
      screen.getByRole('checkbox', { name: `Select ${reference}` }),
    ).toBeChecked();
  }
  expect(
    screen.getByText(`${references.length} transactions selected`),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Dismiss decision results' }),
  ).not.toBeInTheDocument();
}

describe('Epic transaction-approval, Story 3: Approve transactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    backend = {
      transactions: createMixedTransactions(),
      approve: approveSucceeds,
    };
    mockGet.mockImplementation((endpoint: string, params?: QueryParams) =>
      respondTo(endpoint, params),
    );
    mockPost.mockImplementation((endpoint: string) => respondTo(endpoint));
    mockApiClient.mockImplementation(
      (endpoint: string, options?: { params?: QueryParams }) =>
        respondTo(endpoint, options?.params),
    );
  });

  // AC-1
  it('lists every selected transaction in the confirmation, opens with focus on Cancel, and Esc or Cancel closes it without approving anything', async () => {
    const user = userEvent.setup();
    const groceries = transactionWithId(8);
    const consultingFee = transactionWithId(7);
    const uberTrip = transactionWithId(5);
    const selectedReferences = [
      groceries.Reference,
      consultingFee.Reference,
      uberTrip.Reference,
    ];
    renderTransactionsScreen();

    await selectTransactions(user, selectedReferences);
    await user.click(screen.getByRole('button', { name: 'Approve 3' }));

    const dialog = await screen.findByRole('dialog', {
      name: 'Approve 3 selected transactions?',
    });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(3);

    const groceriesLine = dialogLineFor(dialog, groceries.Reference);
    expect(groceriesLine).toHaveTextContent(groceries.Description);
    expect(groceriesLine).toHaveTextContent('912.45 ZAR');

    const consultingFeeLine = dialogLineFor(dialog, consultingFee.Reference);
    expect(consultingFeeLine).toHaveTextContent(consultingFee.Description);
    expect(consultingFeeLine).toHaveTextContent('12 500.00 USD');

    const uberTripLine = dialogLineFor(dialog, uberTrip.Reference);
    expect(uberTripLine).toHaveTextContent(uberTrip.Description);
    expect(uberTripLine).toHaveTextContent('142.80 ZAR');

    expect(
      within(dialog).getByRole('button', { name: 'Approve 3 transactions' }),
    ).toBeEnabled();
    await waitFor(() => {
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      ).toHaveFocus();
    });

    await user.keyboard('{Escape}');
    await waitForDialogToClose();
    expectSelectionUnchanged(selectedReferences);

    await user.click(screen.getByRole('button', { name: 'Approve 3' }));
    const reopenedDialog = await screen.findByRole('dialog', {
      name: 'Approve 3 selected transactions?',
    });
    await user.click(
      within(reopenedDialog).getByRole('button', { name: 'Cancel' }),
    );
    await waitForDialogToClose();
    expectSelectionUnchanged(selectedReferences);
  });

  // AC-2
  it('shows "Approving…" with both buttons disabled while approving, and ignores Esc until the decision is applied', async () => {
    const user = userEvent.setup();
    let releaseApprovals: () => void = () => undefined;
    const approvalsReleased = new Promise<void>((resolve) => {
      releaseApprovals = resolve;
    });
    backend.approve = (transactionId) =>
      approvalsReleased.then(() => approveSucceeds(transactionId));
    renderTransactionsScreen();

    await selectTransactions(user, [
      transactionWithId(8).Reference,
      transactionWithId(7).Reference,
    ]);
    await user.click(screen.getByRole('button', { name: 'Approve 2' }));

    const dialog = await screen.findByRole('dialog', {
      name: 'Approve 2 selected transactions?',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Approve 2 transactions' }),
    );

    expect(
      await within(dialog).findByRole('button', { name: 'Approving…' }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toBeDisabled();
    expect(
      within(dialog).queryByRole('button', { name: 'Approve 2 transactions' }),
    ).not.toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(
      screen.getByRole('dialog', { name: 'Approve 2 selected transactions?' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Approving…' }),
    ).toBeDisabled();

    releaseApprovals();
    await waitForDialogToClose();
  });
});
