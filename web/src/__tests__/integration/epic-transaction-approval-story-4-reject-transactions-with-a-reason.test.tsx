/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/transactions/page.tsx
 *
 * Tests for Epic transaction-approval, Story 4: Reject transactions with a reason.
 *
 * Render scope: full page. `TransactionsPage` is rendered the way `AppFrame` renders it —
 * inside `SignedInUserProvider` (the signed-in Approver from the shared identity source) —
 * under the root layout's `ToastProvider` + `ToastContainer`. The page must stay a plain
 * (non-async) component.
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - The list comes from `get('/v1/transactions')` (`getTransactions`). Row checkboxes are
 *   labelled "Select {Reference}"; the selection bar reads "{N} transaction(s) selected"
 *   and its button reads "Reject {N}".
 * - "Reject {N}" opens the shared confirmation dialog (story 3) in its reject variant: a
 *   Shadcn Dialog (role="dialog") titled "Reject {N} selected transaction?" /
 *   "Reject {N} selected transactions?", listing each selected transaction's Reference,
 *   with "Cancel" focused on open and a destructive "Reject {N} transaction(s)" confirm.
 * - A required text area labelled "Rejection reason" (a red "*" marker may follow the
 *   label), placeholder "Explain why these transactions are rejected", hint
 *   "The same reason is recorded on all {N} transactions." / "The reason is recorded with
 *   the transaction.", and an error slot (role="alert") showing "Enter a rejection
 *   reason." with the field marked `aria-invalid="true"`.
 * - Each rejection goes through `rejectTransaction` (endpoints.ts):
 *   `apiClient('/v1/transactions/reject', { method: 'POST', params: { TransactionId },
 *   body: JSON '{ UserNote }', lastChangedUser })`, one transaction at a time.
 * - While rejecting, the confirm button reads "Rejecting…" and both buttons are disabled.
 *
 * Only `@/lib/api/client` is mocked (a stateful fake back-end); navigation hooks are
 * stubbed for jsdom.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import TransactionsPage from '@/app/(authenticated)/transactions/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastContainer } from '@/components/toast/ToastContainer';
import { ToastProvider } from '@/contexts/ToastContext';
import { apiClient, get } from '@/lib/api/client';
import type { APIError, APIRequestConfig } from '@/types/api';
import type {
  DefaultResponse,
  TransactionRead,
  TransactionRejectWrite,
} from '@/types/api-generated';
// Project-wide mock data — never re-define mock data here.
import { createDecisionResponse } from '@/mocks/data/default-response';
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '@/mocks/data/role';
import {
  createMixedTransactions,
  createTransactionList,
  TRANSACTION_STATUS_REJECTED,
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
const mockApiClient = apiClient as ReturnType<typeof vi.fn>;

const LIST_ENDPOINT = '/v1/transactions';
const REJECT_ENDPOINT = '/v1/transactions/reject';

// Two undecided (Imported) transactions from `createMixedTransactions()`.
const FIRST_REFERENCE = 'TXN-20260420-0003';
const SECOND_REFERENCE = 'TXN-20260419-0002';

const REASON_PLACEHOLDER = 'Explain why these transactions are rejected';
const REASON_REQUIRED_MESSAGE = 'Enter a rejection reason.';
const REJECTION_REASON = 'Card payment not recognised by the account holder';
const REASON_FIELD_NAME = /^Rejection reason/;

interface RecordedRejection {
  transactionId: number;
  userNote: string | undefined;
  lastChangedUser: string | undefined;
}

interface BackendScenario {
  transactions: TransactionRead[];
  rejections: RecordedRejection[];
  answerRejection: (transactionId: number) => Promise<DefaultResponse>;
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

function userNoteOf(body: APIRequestConfig['body']): string | undefined {
  if (typeof body !== 'string') return undefined;
  const parsedBody = JSON.parse(body) as TransactionRejectWrite;
  return parsedBody.UserNote;
}

/** The fake back-end records each rejection and marks that transaction Rejected. */
function rejectOnBackend(config: APIRequestConfig): Promise<DefaultResponse> {
  const transactionId = Number(config.params?.TransactionId);
  const userNote = userNoteOf(config.body);
  backend.rejections.push({
    transactionId,
    userNote,
    lastChangedUser: config.lastChangedUser,
  });
  backend.transactions = backend.transactions.map((transaction) =>
    transaction.Id === transactionId
      ? {
          ...transaction,
          Status: TRANSACTION_STATUS_REJECTED,
          UserNote: userNote ?? '',
          LastChangedUser: config.lastChangedUser ?? '',
        }
      : transaction,
  );
  return backend.answerRejection(transactionId);
}

function respondTo(endpoint: string, config: APIRequestConfig = {}) {
  if (endpoint === LIST_ENDPOINT) {
    return Promise.resolve(createTransactionList(backend.transactions));
  }
  if (endpoint === REJECT_ENDPOINT) {
    return rejectOnBackend(config);
  }
  return Promise.reject(notFound(endpoint));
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

function rejectDialogTitle(count: number): string {
  return count === 1
    ? 'Reject 1 selected transaction?'
    : `Reject ${count} selected transactions?`;
}

function rowCheckbox(reference: string): HTMLElement {
  return screen.getByRole('checkbox', { name: `Select ${reference}` });
}

/** Tick each reference, choose "Reject {N}" and return the open reject dialog. */
async function openRejectDialog(
  user: ReturnType<typeof userEvent.setup>,
  references: string[],
): Promise<HTMLElement> {
  await screen.findByRole('checkbox', { name: `Select ${references[0]}` });
  for (const reference of references) {
    await user.click(rowCheckbox(reference));
  }
  await user.click(
    screen.getByRole('button', { name: `Reject ${references.length}` }),
  );
  return screen.findByRole('dialog', {
    name: rejectDialogTitle(references.length),
  });
}

async function expectDialogClosed(): Promise<void> {
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
}

describe('Epic transaction-approval, Story 4: Reject transactions with a reason', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    backend = {
      transactions: createMixedTransactions(),
      rejections: [],
      answerRejection: (transactionId) =>
        Promise.resolve(createDecisionResponse({ Id: transactionId })),
    };
    mockGet.mockImplementation((endpoint: string) => respondTo(endpoint));
    mockApiClient.mockImplementation(
      (endpoint: string, config?: APIRequestConfig) =>
        respondTo(endpoint, config),
    );
  });

  // AC-1
  it('opens a reject confirmation naming every selected transaction with a required reason field, focused on Cancel, and Cancel or Esc closes it without changing anything', async () => {
    const user = userEvent.setup();
    renderTransactionsScreen();

    const dialog = await openRejectDialog(user, [
      FIRST_REFERENCE,
      SECOND_REFERENCE,
    ]);

    expect(within(dialog).getByText(FIRST_REFERENCE)).toBeInTheDocument();
    expect(within(dialog).getByText(SECOND_REFERENCE)).toBeInTheDocument();
    const reasonField = within(dialog).getByRole('textbox', {
      name: REASON_FIELD_NAME,
    });
    expect(reasonField).toBeRequired();
    expect(reasonField).toHaveAttribute('placeholder', REASON_PLACEHOLDER);
    expect(
      within(dialog).getByText(
        'The same reason is recorded on all 2 transactions.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      ).toHaveFocus();
    });

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await expectDialogClosed();
    expect(rowCheckbox(FIRST_REFERENCE)).toBeChecked();
    expect(rowCheckbox(SECOND_REFERENCE)).toBeChecked();
    expect(screen.getByText('2 transactions selected')).toBeInTheDocument();
    const firstRow = screen
      .getByRole('cell', { name: FIRST_REFERENCE })
      .closest('tr') as HTMLElement;
    expect(within(firstRow).getByText('Awaiting decision')).toBeInTheDocument();
    expect(backend.rejections).toEqual([]);

    await user.click(rowCheckbox(SECOND_REFERENCE));
    await user.click(screen.getByRole('button', { name: 'Reject 1' }));
    const singleDialog = await screen.findByRole('dialog', {
      name: rejectDialogTitle(1),
    });
    expect(
      within(singleDialog).getByText(
        'The reason is recorded with the transaction.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(singleDialog).getByRole('button', { name: 'Cancel' }),
      ).toHaveFocus();
    });

    await user.keyboard('{Escape}');

    await expectDialogClosed();
    expect(rowCheckbox(FIRST_REFERENCE)).toBeChecked();
    expect(screen.getByText('1 transaction selected')).toBeInTheDocument();
    expect(backend.rejections).toEqual([]);
  });

  // AC-2
  it('shows "Enter a rejection reason." when the reason is left blank on blur, and on confirm moves focus to the field and rejects nothing', async () => {
    const user = userEvent.setup();
    const { unmount } = renderTransactionsScreen();

    const blurDialog = await openRejectDialog(user, [
      FIRST_REFERENCE,
      SECOND_REFERENCE,
    ]);
    expect(
      within(blurDialog).queryByText(REASON_REQUIRED_MESSAGE),
    ).not.toBeInTheDocument();

    const blurReasonField = within(blurDialog).getByRole('textbox', {
      name: REASON_FIELD_NAME,
    });
    await user.click(blurReasonField);
    await user.type(blurReasonField, '   ');
    await user.tab();

    expect(
      await within(blurDialog).findByText(REASON_REQUIRED_MESSAGE),
    ).toBeInTheDocument();
    expect(within(blurDialog).getByRole('alert')).toHaveTextContent(
      REASON_REQUIRED_MESSAGE,
    );
    expect(blurReasonField).toHaveAttribute('aria-invalid', 'true');
    unmount();

    renderTransactionsScreen();
    const confirmDialog = await openRejectDialog(user, [
      FIRST_REFERENCE,
      SECOND_REFERENCE,
    ]);
    const confirmReasonField = within(confirmDialog).getByRole('textbox', {
      name: REASON_FIELD_NAME,
    });

    await user.click(
      within(confirmDialog).getByRole('button', {
        name: 'Reject 2 transactions',
      }),
    );

    expect(
      await within(confirmDialog).findByText(REASON_REQUIRED_MESSAGE),
    ).toBeInTheDocument();
    expect(confirmReasonField).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => {
      expect(confirmReasonField).toHaveFocus();
    });
    expect(
      screen.getByRole('dialog', { name: rejectDialogTitle(2) }),
    ).toBeInTheDocument();
    expect(backend.rejections).toEqual([]);
  });

  // AC-3
  it('while rejecting, shows "Rejecting…", disables both buttons and ignores Esc', async () => {
    const user = userEvent.setup();
    let releaseRejections: () => void = () => undefined;
    const rejectionsReleased = new Promise<void>((resolve) => {
      releaseRejections = resolve;
    });
    backend.answerRejection = async (transactionId) => {
      await rejectionsReleased;
      return createDecisionResponse({ Id: transactionId });
    };
    renderTransactionsScreen();

    const dialog = await openRejectDialog(user, [
      FIRST_REFERENCE,
      SECOND_REFERENCE,
    ]);
    await user.type(
      within(dialog).getByRole('textbox', { name: REASON_FIELD_NAME }),
      REJECTION_REASON,
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Reject 2 transactions' }),
    );

    expect(
      await within(dialog).findByRole('button', { name: 'Rejecting…' }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toBeDisabled();

    await user.keyboard('{Escape}');

    expect(
      screen.getByRole('dialog', { name: rejectDialogTitle(2) }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Rejecting…' }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toBeDisabled();

    releaseRejections();

    await expectDialogClosed();
  });
});
