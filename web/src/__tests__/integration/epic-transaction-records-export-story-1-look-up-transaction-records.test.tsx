/**
 * Story Metadata:
 * - Route: /transaction-records
 * - Target File: web/src/app/(authenticated)/transaction-records/page.tsx
 *
 * Tests for Epic transaction-records-export, Story 1: Look up transaction records.
 *
 * Render scope: full page. The page's default export is rendered the way `AppFrame`
 * renders it — inside `SignedInUserProvider` (the Approver from the shared identity
 * source) and under the root layout's `ToastProvider`. The page must stay a plain
 * (non-async) component that renders the client Transaction records screen.
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - The list comes from `get('/v1/transactions')` (the shared `getTransactions` /
 *   `loadTransactions` function) through `@/lib/api/client`, loaded in the browser
 *   via `useApiData`.
 * - An h1 "Transaction records" with a separate "View only" badge beside it (the
 *   badge is not part of the heading's name).
 * - The records list is a real table named "Transaction records" (by its heading),
 *   with column headers "Reference", "Date", "File", "Account", "Description", "Type",
 *   "Ccy", "Amount", "Status", "Rejection reason", "Changed by", "Changed on"; the Date
 *   header carries `aria-sort="descending"` by default. Each row shows its Reference
 *   as its own text.
 * - Dates (TransactionDate, LastChangedDate) show as "YYYY-MM-DD HH:mm" through the
 *   shared `formatDateTime`; Account is unmasked; Amount via `formatAmount`
 *   ("12 500.00"). Status badges carry their intent on `data-intent` (shared
 *   `StatusBadge`): Imported = info, Approved = success, Rejected = error.
 * - Rejection reason / Changed by / Changed on show the record's UserNote /
 *   LastChangedUser / LastChangedDate whatever its status, and "—" when empty.
 * - The filter row is a `search` landmark named "Filter transaction records" holding
 *   fields labelled "Reference" and "Description".
 * - No match: "No transaction records match the filters.", a chip per active filter
 *   ("Reference: “{value}”", "Description: “{value}”") and a "Clear all filters"
 *   button outside the filter row.
 * - Empty: "No transaction records yet." / "Records appear here once a file is
 *   imported successfully."
 * - Loading: nothing for the first 300 ms; then a placeholder labelled
 *   "Loading transaction records" with `aria-busy="true"`; after 3 s also a
 *   "Still loading …" message. A failed load shows a `role="alert"` "Couldn't load …"
 *   message with a "Try again" button that loads again.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import TransactionRecordsPage from '@/app/(authenticated)/transaction-records/page';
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
  createCsvEdgeCaseTransactions,
  createMixedTransactions,
  createTransactionList,
  DEFAULT_REJECTION_REASON,
  IMPORTER_DISPLAY_NAME,
  REJECTION_REASON_WITH_COMMA,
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
  usePathname: () => '/transaction-records',
  useSearchParams: () => new URLSearchParams(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;

/** No indicator under 300 ms. */
const LOADING_PLACEHOLDER_DELAY_MS = 300;
/** A still-loading message beyond 3 seconds. */
const STILL_LOADING_AFTER_MS = 3_000;

const EMPTY_CELL_TEXT = '—';

const recordsLoadFailure: APIError = {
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

const renderTransactionRecordsScreen = () =>
  render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(APPROVER_ROLE_NAME)}>
        <TransactionRecordsPage />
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
  within(screen.getByRole('search', { name: 'Filter transaction records' }));

/** CSV edge cases (all 2026-04-21) then the mixed list — newest TransactionDate first. */
const allFilesRecords = () => [
  ...createCsvEdgeCaseTransactions(),
  ...createMixedTransactions(),
];

const NEWEST_FIRST_REFERENCES = allFilesRecords().map(
  (transaction) => transaction.Reference,
);

const MIXED_NEWEST_FIRST_REFERENCES = createMixedTransactions().map(
  (transaction) => transaction.Reference,
);

/** Any control that would decide or change a transaction. "Rejection reason" is not one. */
const DECISION_OR_EDIT_CONTROL_NAME = /\b(approve|reject|edit)\b/i;

describe('Epic transaction-records-export, Story 1: Look up transaction records', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC-1
  it('lists records from all files newest first in the brief columns, with status badges, decision details, "—" for empty decision cells and a "View only" badge', async () => {
    // Served oldest first, so the newest-first order must come from the screen's default sort.
    answerTransactionsWith({ transactions: allFilesRecords().reverse() });

    renderTransactionRecordsScreen();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Transaction records' }),
    ).toBeInTheDocument();
    expect(screen.getByText('View only', { exact: true })).toBeInTheDocument();

    const table = await screen.findByRole('table', {
      name: 'Transaction records',
    });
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
      'Rejection reason',
      'Changed by',
      'Changed on',
    ]) {
      expect(
        within(table).getByRole('columnheader', { name: columnName }),
      ).toBeInTheDocument();
    }
    expect(
      within(table).getByRole('columnheader', { name: 'Date' }),
    ).toHaveAttribute('aria-sort', 'descending');

    // Undecided credit: file name, unmasked account, type, currency, formatted amount,
    // and its last change shown as returned (not "Awaiting decision").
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
    expect(
      within(creditRow).getByText(IMPORTER_DISPLAY_NAME),
    ).toBeInTheDocument();
    expect(within(creditRow).getByText('2026-04-20 10:31')).toBeInTheDocument();
    expect(within(creditRow).getAllByText(EMPTY_CELL_TEXT)).toHaveLength(1);
    expect(creditRow).not.toHaveTextContent('Awaiting decision');

    // Approved: who and when, no reason → one "—".
    const approvedRow = rowOfReference(table, 'TXN-20260419-0004');
    expect(within(approvedRow).getByText('1 834.60')).toBeInTheDocument();
    expect(
      intentOfStatusIn(approvedRow, TRANSACTION_STATUS_APPROVED),
    ).toHaveAttribute('data-intent', 'success');
    expect(
      within(approvedRow).getByText(APPROVER_DISPLAY_NAME),
    ).toBeInTheDocument();
    expect(
      within(approvedRow).getByText('2026-04-21 09:15'),
    ).toBeInTheDocument();
    expect(within(approvedRow).getAllByText(EMPTY_CELL_TEXT)).toHaveLength(1);

    // Rejected: reason, who and when — no "—".
    const rejectedRow = rowOfReference(table, 'TXN-20260419-0001');
    expect(within(rejectedRow).getByText('499.00')).toBeInTheDocument();
    expect(
      intentOfStatusIn(rejectedRow, TRANSACTION_STATUS_REJECTED),
    ).toHaveAttribute('data-intent', 'error');
    expect(
      within(rejectedRow).getByText(DEFAULT_REJECTION_REASON),
    ).toBeInTheDocument();
    expect(
      within(rejectedRow).getByText(APPROVER_DISPLAY_NAME),
    ).toBeInTheDocument();
    expect(
      within(rejectedRow).getByText('2026-04-21 09:20'),
    ).toBeInTheDocument();
    expect(within(rejectedRow).queryAllByText(EMPTY_CELL_TEXT)).toHaveLength(0);

    // A rejection reason containing a comma is shown whole.
    const rejectedWithCommaRow = rowOfReference(table, 'TXN-20260421-0004');
    expect(
      within(rejectedWithCommaRow).getByText(REJECTION_REASON_WITH_COMMA),
    ).toBeInTheDocument();
    expect(
      within(rejectedWithCommaRow).getByText('8 750.00'),
    ).toBeInTheDocument();

    // Empty UserNote, LastChangedUser and LastChangedDate → three "—" cells.
    const noDecisionDetailsRow = rowOfReference(table, 'TXN-20260421-0001');
    expect(
      within(noDecisionDetailsRow).getAllByText(EMPTY_CELL_TEXT),
    ).toHaveLength(3);
    expect(
      intentOfStatusIn(noDecisionDetailsRow, TRANSACTION_STATUS_IMPORTED),
    ).toHaveAttribute('data-intent', 'info');
  });

  // AC-2
  it('offers no approve, reject or edit control anywhere on the screen', async () => {
    answerTransactionsWith({ transactions: allFilesRecords() });

    renderTransactionRecordsScreen();

    const table = await screen.findByRole('table', {
      name: 'Transaction records',
    });
    await waitFor(() => {
      expect(referencesInOrder(table)).toEqual(NEWEST_FIRST_REFERENCES);
    });

    // Undecided (Imported) records are listed, yet nothing offers to decide them.
    expect(
      intentOfStatusIn(
        rowOfReference(table, 'TXN-20260420-0003'),
        TRANSACTION_STATUS_IMPORTED,
      ),
    ).toHaveAttribute('data-intent', 'info');
    expect(
      screen.queryAllByRole('button', { name: DECISION_OR_EDIT_CONTROL_NAME }),
    ).toHaveLength(0);
    expect(
      screen.queryAllByRole('link', { name: DECISION_OR_EDIT_CONTROL_NAME }),
    ).toHaveLength(0);
    expect(
      screen.queryAllByRole('menuitem', {
        name: DECISION_OR_EDIT_CONTROL_NAME,
      }),
    ).toHaveLength(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // The only text fields are the two filters — no value in the list can be edited.
    const searchRegion = screen.getByRole('search', {
      name: 'Filter transaction records',
    });
    const textFields = screen.getAllByRole('textbox');
    expect(textFields).toHaveLength(2);
    for (const textField of textFields) {
      expect(searchRegion).toContainElement(textField);
    }
    expect(within(table).queryAllByRole('textbox')).toHaveLength(0);
  });

  // AC-4
  it('shows the loading skeleton with a still-loading message after 3 s, an error with Try again, no-match chips with "Clear all filters", and "No transaction records yet." when there are none', async () => {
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

    const { unmount } = renderTransactionRecordsScreen();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOADING_PLACEHOLDER_DELAY_MS + 50);
    });
    expect(
      screen.getByLabelText('Loading transaction records'),
    ).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/still loading/i)).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(STILL_LOADING_AFTER_MS);
    });
    expect(screen.getByText(/still loading/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText('Loading transaction records'),
    ).toBeInTheDocument();

    await act(async () => {
      failFirstLoad(recordsLoadFailure);
    });

    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert).toHaveTextContent(/couldn.t load/i);
    expect(
      screen.queryByLabelText('Loading transaction records'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('table', { name: 'Transaction records' }),
    ).not.toBeInTheDocument();

    await user.click(
      within(errorAlert).getByRole('button', { name: 'Try again' }),
    );

    const table = await screen.findByRole('table', {
      name: 'Transaction records',
    });
    await waitFor(() => {
      expect(referencesInOrder(table)).toEqual(MIXED_NEWEST_FIRST_REFERENCES);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Nothing matches both filters: a chip per filter and "Clear all filters".
    await user.type(filterRow().getByLabelText('Reference'), 'TXN-20260420');
    await user.type(filterRow().getByLabelText('Description'), 'uber');

    expect(
      await screen.findByText('No transaction records match the filters.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Reference: “TXN-20260420”')).toBeInTheDocument();
    expect(screen.getByText('Description: “uber”')).toBeInTheDocument();
    expect(screen.queryByText('TXN-20260420-0003')).not.toBeInTheDocument();

    const searchRegion = screen.getByRole('search', {
      name: 'Filter transaction records',
    });
    const noMatchClearAll = screen
      .getAllByRole('button', { name: 'Clear all filters' })
      .find((button) => !searchRegion.contains(button));
    expect(noMatchClearAll).toBeDefined();
    await user.click(noMatchClearAll as HTMLElement);

    const restoredTable = await screen.findByRole('table', {
      name: 'Transaction records',
    });
    await waitFor(() => {
      expect(referencesInOrder(restoredTable)).toEqual(
        MIXED_NEWEST_FIRST_REFERENCES,
      );
    });
    expect(filterRow().getByLabelText('Reference')).toHaveValue('');
    expect(filterRow().getByLabelText('Description')).toHaveValue('');
    unmount();

    answerTransactionsWith({ transactions: [] });
    renderTransactionRecordsScreen();

    expect(
      await screen.findByText('No transaction records yet.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Records appear here once a file is imported successfully.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('No transaction records match the filters.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Clear all filters' }),
    ).not.toBeInTheDocument();
  });
});
