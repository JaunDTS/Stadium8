/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/transactions/page.tsx
 *
 * Tests for Epic transaction-approval, Story 1: Find transactions from all files.
 *
 * Render scope: full page. The page's default export is rendered the way `AppFrame`
 * renders it — inside `SignedInUserProvider` (the Approver from the shared identity
 * source) and under the root layout's `ToastProvider`. The page must stay a plain
 * (non-async) component that renders the client Transactions screen.
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - The list comes from `get('/v1/transactions')` (the `getTransactions` endpoint
 *   function) through `@/lib/api/client`, loaded in the browser via `useApiData`.
 * - The transactions list is a real table named "Transactions" (by its heading), with
 *   column headers "Reference", "Date", "File", "Account", "Description", "Type",
 *   "Ccy", "Amount", "Status", "Last change"; the Date header carries
 *   `aria-sort="descending"` by default. Each row shows its Reference as its own text.
 * - Dates (TransactionDate, LastChangedDate) show as "YYYY-MM-DD HH:mm" through the
 *   shared `formatDateTime`; TransactionType shows exactly as sent ("Debit" / "Credit").
 * - Amounts show two decimals with a space as the thousands separator ("12 500.00").
 * - Status badges carry their intent on `data-intent` (shared `StatusBadge`):
 *   Imported = info, Approved = success, Rejected = error.
 * - "Last change": an Imported row shows only "Awaiting decision" (never its
 *   LastChangedUser / LastChangedDate); a decided row shows who, when and, when a
 *   reason exists, "Reason: {UserNote}".
 * - The filter row is a `search` landmark named "Filter transactions" holding fields
 *   labelled "Reference", "Description" and "File name".
 * - No match: "No transactions match the filters.", a chip per active filter
 *   ("Reference: “{value}”", "Description: “{value}”", "File name: “{value}”") with
 *   remove buttons "Remove Reference filter" / "Remove Description filter" /
 *   "Remove File name filter", and a "Clear all filters" button outside the filter row.
 * - Empty: "No transactions yet." / "Transactions appear here once a file is imported
 *   successfully.", with no action button.
 * - Loading: nothing for the first 300 ms; then a placeholder labelled
 *   "Loading transactions" with `aria-busy="true"`; after 3 s also a
 *   "Still loading transactions…" message. A failed load shows a `role="alert"`
 *   "Couldn't load …" message with a "Try again" button that loads again.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import TransactionsPage from '@/app/(authenticated)/transactions/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { get } from '@/lib/api/client';
import type { APIError } from '@/types/api';
import type { TransactionRead } from '@/types/api-generated';
// Project-wide entity factories and identity source — never re-define mock data here.
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '@/mocks/data/role';
import {
  APPROVER_DISPLAY_NAME,
  createMixedTransactions,
  createTransactionList,
  DEFAULT_REJECTION_REASON,
  IMPORTER_DISPLAY_NAME,
  OTHER_APPROVER_DISPLAY_NAME,
  TRANSACTION_STATUS_APPROVED,
  TRANSACTION_STATUS_IMPORTED,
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

/** R6: no indicator under 300 ms. */
const LOADING_PLACEHOLDER_DELAY_MS = 300;
/** R6: a still-loading message beyond 3 seconds. */
const STILL_LOADING_AFTER_MS = 3_000;

const transactionsLoadFailure: APIError = {
  message: 'Internal Server Error: Something went wrong on the server',
  statusCode: 500,
  details: [
    'Please try again later or contact support if the problem persists.',
  ],
  endpoint: '/transactions-api/v1/transactions',
};

/** One answer to `GET /v1/transactions`: a list, a failure, or a load that waits to be settled. */
type TransactionsAnswer =
  | { transactions: TransactionRead[] }
  | { failure: APIError }
  | { pending: Promise<unknown> };

/**
 * Answers `GET /v1/transactions` with the answers in turn (the last one repeats). Any
 * other call stays pending, so later stories' calls never add their own states here.
 */
const answerTransactionsWith = (...answers: TransactionsAnswer[]) => {
  const remainingAnswers = [...answers];
  mockGet.mockImplementation((endpoint: string) => {
    if (endpoint !== '/v1/transactions') return new Promise(() => {});
    const answer = remainingAnswers[0];
    if (remainingAnswers.length > 1) remainingAnswers.shift();
    if ('failure' in answer) return Promise.reject(answer.failure);
    if ('pending' in answer) return answer.pending;
    return Promise.resolve(createTransactionList(answer.transactions));
  });
};

const renderTransactionsScreen = () =>
  render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(APPROVER_ROLE_NAME)}>
        <TransactionsPage />
      </SignedInUserProvider>
    </ToastProvider>,
  );

const REFERENCE_PATTERN = /^TXN-\d{8}-\d{4}$/;

const dataRowsOf = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('cell').length > 0);

const referencesInOrder = (table: HTMLElement) =>
  dataRowsOf(table).map(
    (row) => within(row).getByText(REFERENCE_PATTERN).textContent,
  );

const rowOfReference = (table: HTMLElement, reference: string): HTMLElement => {
  const row = within(table).getByText(reference, { exact: true }).closest('tr');
  expect(row).not.toBeNull();
  return row as HTMLElement;
};

const intentOfStatusIn = (row: HTMLElement, status: string) =>
  within(row).getByText(status, { exact: true }).closest('[data-intent]');

const filterRow = () =>
  within(screen.getByRole('search', { name: 'Filter transactions' }));

/** Newest TransactionDate first — the mixed list's references in default sort order. */
const NEWEST_FIRST_REFERENCES = createMixedTransactions().map(
  (transaction) => transaction.Reference,
);

describe('Epic transaction-approval, Story 1: Find transactions from all files', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC-1
  it('lists transactions from all files newest first, with formatted values, status badges and last-change details', async () => {
    // Served oldest first, so the newest-first order must come from the screen's default sort.
    answerTransactionsWith({
      transactions: createMixedTransactions().reverse(),
    });

    renderTransactionsScreen();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Transactions' }),
    ).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Transactions' });
    await waitFor(() => {
      expect(referencesInOrder(table)).toEqual(NEWEST_FIRST_REFERENCES);
    });

    for (const columnName of [
      'Reference',
      'Date',
      'File',
      'Account',
      'Description',
      'Type',
      'Ccy',
      'Amount',
      'Status',
      'Last change',
    ]) {
      expect(
        within(table).getByRole('columnheader', { name: columnName }),
      ).toBeInTheDocument();
    }
    expect(
      within(table).getByRole('columnheader', { name: 'Date' }),
    ).toHaveAttribute('aria-sort', 'descending');

    // Undecided credit from the newest file: full account, USD, thousands separator.
    const creditRow = rowOfReference(table, 'TXN-20260420-0001');
    expect(within(creditRow).getByText('2026-04-20 08:05')).toBeInTheDocument();
    expect(
      within(creditRow).getByText('transactions_2026-04-20.csv'),
    ).toBeInTheDocument();
    expect(within(creditRow).getByText('2002-8841-0093')).toBeInTheDocument();
    expect(
      within(creditRow).getByText('Consulting fee - Acme Ltd'),
    ).toBeInTheDocument();
    expect(within(creditRow).getByText('Credit')).toBeInTheDocument();
    expect(within(creditRow).getByText('USD')).toBeInTheDocument();
    expect(within(creditRow).getByText('12 500.00')).toBeInTheDocument();
    expect(
      intentOfStatusIn(creditRow, TRANSACTION_STATUS_IMPORTED),
    ).toHaveAttribute('data-intent', 'info');

    // An Imported row shows only "Awaiting decision", whatever its last-change fields hold.
    const undecidedDebitRow = rowOfReference(table, 'TXN-20260420-0003');
    expect(within(undecidedDebitRow).getByText('Debit')).toBeInTheDocument();
    expect(within(undecidedDebitRow).getByText('912.45')).toBeInTheDocument();
    expect(undecidedDebitRow).toHaveTextContent('Awaiting decision');
    expect(undecidedDebitRow).not.toHaveTextContent(IMPORTER_DISPLAY_NAME);
    expect(undecidedDebitRow).not.toHaveTextContent('2026-04-20 10:31');

    // Approved: who and when, no reason.
    const approvedRow = rowOfReference(table, 'TXN-20260419-0004');
    expect(
      within(approvedRow).getByText('2026-04-19 14:22'),
    ).toBeInTheDocument();
    expect(within(approvedRow).getByText('1 834.60')).toBeInTheDocument();
    expect(
      intentOfStatusIn(approvedRow, TRANSACTION_STATUS_APPROVED),
    ).toHaveAttribute('data-intent', 'success');
    expect(approvedRow).toHaveTextContent(APPROVER_DISPLAY_NAME);
    expect(approvedRow).toHaveTextContent('2026-04-21 09:15');
    expect(approvedRow).not.toHaveTextContent('Awaiting decision');
    expect(approvedRow).not.toHaveTextContent('Reason:');

    // Approved by another Approver: the last change names who actually decided it.
    const otherApproverRow = rowOfReference(table, 'TXN-20260415-0003');
    expect(otherApproverRow).toHaveTextContent(OTHER_APPROVER_DISPLAY_NAME);
    expect(otherApproverRow).toHaveTextContent('2026-04-16 11:40');

    // Rejected: who, when and the reason.
    const rejectedRow = rowOfReference(table, 'TXN-20260419-0001');
    expect(within(rejectedRow).getByText('499.00')).toBeInTheDocument();
    expect(
      intentOfStatusIn(rejectedRow, TRANSACTION_STATUS_REJECTED),
    ).toHaveAttribute('data-intent', 'error');
    expect(rejectedRow).toHaveTextContent(APPROVER_DISPLAY_NAME);
    expect(rejectedRow).toHaveTextContent('2026-04-21 09:20');
    expect(rejectedRow).toHaveTextContent(
      `Reason: ${DEFAULT_REJECTION_REASON}`,
    );
  });

  // AC-3
  it('shows a chip per active filter with "Clear all filters" when nothing matches, and "No transactions yet." with no action when the list is empty', async () => {
    answerTransactionsWith({ transactions: createMixedTransactions() });
    const user = userEvent.setup();

    const { unmount } = renderTransactionsScreen();

    await screen.findByRole('table', { name: 'Transactions' });
    await user.type(filterRow().getByLabelText('Reference'), 'TXN-20260420');
    await user.type(filterRow().getByLabelText('Description'), 'uber');
    await user.type(filterRow().getByLabelText('File name'), '04-20');

    expect(
      await screen.findByText('No transactions match the filters.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Reference: “TXN-20260420”')).toBeInTheDocument();
    expect(screen.getByText('Description: “uber”')).toBeInTheDocument();
    expect(screen.getByText('File name: “04-20”')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove Reference filter' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove File name filter' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('TXN-20260420-0003')).not.toBeInTheDocument();

    // Removing one chip clears just that filter: the 04-20 file's two transactions return.
    await user.click(
      screen.getByRole('button', { name: 'Remove Description filter' }),
    );

    const table = await screen.findByRole('table', { name: 'Transactions' });
    await waitFor(() => {
      expect(referencesInOrder(table)).toEqual([
        'TXN-20260420-0003',
        'TXN-20260420-0001',
      ]);
    });
    expect(filterRow().getByLabelText('Description')).toHaveValue('');
    expect(
      screen.queryByText('No transactions match the filters.'),
    ).not.toBeInTheDocument();

    // The no-match state's own "Clear all filters" restores the full list.
    await user.type(filterRow().getByLabelText('Description'), 'uber');
    await screen.findByText('No transactions match the filters.');
    const searchRegion = screen.getByRole('search', {
      name: 'Filter transactions',
    });
    const noMatchClearAll = screen
      .getAllByRole('button', { name: 'Clear all filters' })
      .find((button) => !searchRegion.contains(button));
    expect(noMatchClearAll).toBeDefined();
    await user.click(noMatchClearAll as HTMLElement);

    const restoredTable = await screen.findByRole('table', {
      name: 'Transactions',
    });
    await waitFor(() => {
      expect(referencesInOrder(restoredTable)).toEqual(NEWEST_FIRST_REFERENCES);
    });
    expect(filterRow().getByLabelText('Reference')).toHaveValue('');
    expect(filterRow().getByLabelText('File name')).toHaveValue('');
    unmount();

    answerTransactionsWith({ transactions: [] });
    renderTransactionsScreen();

    expect(await screen.findByText('No transactions yet.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Transactions appear here once a file is imported successfully.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('No transactions match the filters.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Clear all filters' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /import|upload|add|create|choose/i,
      }),
    ).not.toBeInTheDocument();
  });

  // AC-4
  it('shows nothing for 300 ms, then the "Loading transactions" placeholder, a still-loading message after 3 s, and an error with Try again when loading fails', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'Date',
      ],
    });
    let failFirstLoad: (reason: unknown) => void = () => {};
    const firstLoad = new Promise<unknown>((_resolve, reject) => {
      failFirstLoad = reject;
    });
    answerTransactionsWith(
      { pending: firstLoad },
      { transactions: createMixedTransactions() },
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderTransactionsScreen();

    expect(
      screen.queryByLabelText('Loading transactions'),
    ).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOADING_PLACEHOLDER_DELAY_MS - 100);
    });
    expect(
      screen.queryByLabelText('Loading transactions'),
    ).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(screen.getByLabelText('Loading transactions')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(
      screen.queryByText(/still loading transactions/i),
    ).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(STILL_LOADING_AFTER_MS);
    });
    expect(screen.getByText(/still loading transactions/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Loading transactions')).toBeInTheDocument();

    await act(async () => {
      failFirstLoad(transactionsLoadFailure);
    });

    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert).toHaveTextContent(/couldn.t load/i);
    expect(
      screen.queryByLabelText('Loading transactions'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('table', { name: 'Transactions' }),
    ).not.toBeInTheDocument();

    await user.click(
      within(errorAlert).getByRole('button', { name: 'Try again' }),
    );

    const table = await screen.findByRole('table', { name: 'Transactions' });
    await waitFor(() => {
      expect(referencesInOrder(table)).toEqual(NEWEST_FIRST_REFERENCES);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
