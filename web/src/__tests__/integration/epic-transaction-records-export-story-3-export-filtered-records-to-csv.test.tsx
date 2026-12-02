/**
 * Story Metadata:
 * - Route: /transaction-records
 * - Target File: web/src/app/(authenticated)/transaction-records/page.tsx
 *
 * Tests for Epic transaction-records-export, Story 3: Export filtered records to CSV —
 * the selection bar's third export-button state ("Export {N} filtered to CSV") and the
 * outcome messages of a filtered export.
 *
 * Render scope: full page. The page's default export is rendered inside the providers
 * the real app supplies: `SignedInUserProvider` (what `AppFrame` provides) and
 * `ToastProvider` with its `ToastContainer` (what the root layout provides).
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - The list comes from `get('/v1/transactions')` through `@/lib/api/client`; every
 *   other call stays pending (the export itself makes no back-end call).
 * - The filter row is a `search` landmark named "Filter transaction records" with
 *   fields labelled "Reference" and "Description" and a "Clear all filters" button
 *   while either holds text. The default page size is 20 and the pager summary reads
 *   "{from}–{to} of {count} records".
 * - Row checkboxes are named "Select {Reference} for export".
 * - The export button is named "Export {N} to CSV" with N records ticked, "Export {N}
 *   filtered to CSV" with nothing ticked and a non-blank filter matching N > 0 records,
 *   and is a disabled "Export to CSV" otherwise (a filter matching nothing leaves it
 *   disabled; its label then is "Export to CSV" or "Export 0 filtered to CSV").
 * - The CSV is downloaded in the browser as a Blob via `URL.createObjectURL` and an
 *   anchor click. jsdom implements neither, so both are stubbed here as browser APIs;
 *   the failure test makes `URL.createObjectURL` throw.
 * - Outcome toasts: "{N} transaction(s) exported to transaction-records-YYYYMMDD-HHMM.csv."
 *   on success; "Export failed: {the error's message}" on failure.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import TransactionRecordsPage from '@/app/(authenticated)/transaction-records/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastContainer } from '@/components/toast/ToastContainer';
import { ToastProvider } from '@/contexts/ToastContext';
import { get } from '@/lib/api/client';
import type { TransactionRead } from '@/types/api-generated';
// Project-wide entity factories and identity source — never re-define mock data here.
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '@/mocks/data/role';
import {
  createImportedTransactions,
  createMixedTransactions,
  createTransactionList,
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

const FILTER_ROW_NAME = 'Filter transaction records';
const NO_MATCH_TEXT = 'No transaction records match the filters.';
const DOWNLOAD_FAILURE_REASON = 'The browser could not save the file';
const EXPORTED_FILE_NAME = String.raw`transaction-records-\d{8}-\d{4}\.csv`;

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

/**
 * 33 records: the eight mixed-status ones plus 25 Imported "TXN-20260416-…" ones, so a
 * "TXN-20260416" Reference filter matches 25 records spread over two pages of 20.
 */
const thirtyThreeRecords = (): TransactionRead[] => [
  ...createMixedTransactions(),
  ...createImportedTransactions(25),
];

/** Answers `GET /v1/transactions` with `transactions`; every other call stays pending. */
const answerTransactionsWith = (transactions: TransactionRead[]) => {
  mockGet.mockImplementation((endpoint: string) =>
    endpoint === '/v1/transactions'
      ? Promise.resolve(createTransactionList(transactions))
      : new Promise(() => {}),
  );
};

/** Stands in for the browser's Blob download: `createObjectURL` decides success or failure. */
const stubBrowserDownload = (createObjectURL: (blob: Blob) => string) => {
  URL.createObjectURL = vi.fn(createObjectURL);
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
};

const renderTransactionRecordsScreen = () =>
  render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(APPROVER_ROLE_NAME)}>
        <TransactionRecordsPage />
      </SignedInUserProvider>
      <ToastContainer />
    </ToastProvider>,
  );

const filterRow = () =>
  within(screen.getByRole('search', { name: FILTER_ROW_NAME }));

const exportButtonNamed = (name: string) =>
  screen.getByRole('button', { name });

const recordCheckboxFor = (reference: string) =>
  screen.getByRole('checkbox', { name: `Select ${reference} for export` });

/** Waits for the loaded list (its first-page newest record) before interacting. */
const waitForRecords = async () => {
  await screen.findByRole('checkbox', {
    name: 'Select TXN-20260420-0003 for export',
  });
};

describe('Epic transaction-records-export, Story 3: Export filtered records to CSV', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubBrowserDownload(() => 'blob:transaction-records-export');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  // AC-1
  it('with nothing ticked and a non-blank Reference or Description filter, offers "Export {N} filtered to CSV" counting every matching record across all pages', async () => {
    answerTransactionsWith(thirtyThreeRecords());
    const user = userEvent.setup();

    renderTransactionRecordsScreen();
    await waitForRecords();

    await user.type(filterRow().getByLabelText('Reference'), 'txn-20260416');

    // 25 records match, but only 20 are on the current page.
    expect(await screen.findByText('1–20 of 25 records')).toBeInTheDocument();
    expect(exportButtonNamed('Export 25 filtered to CSV')).toBeEnabled();

    await user.clear(filterRow().getByLabelText('Reference'));
    await user.type(filterRow().getByLabelText('Description'), '  UBER ');

    expect(
      await screen.findByRole('button', { name: 'Export 1 filtered to CSV' }),
    ).toBeEnabled();
  });

  // AC-2
  it('ticking records while a filter is active switches to "Export {N} to CSV" for the ticked records only, and clearing the ticks brings back the filtered export', async () => {
    answerTransactionsWith(thirtyThreeRecords());
    const user = userEvent.setup();

    renderTransactionRecordsScreen();
    await waitForRecords();

    await user.type(filterRow().getByLabelText('Reference'), 'txn-20260416');
    expect(
      await screen.findByRole('button', { name: 'Export 25 filtered to CSV' }),
    ).toBeEnabled();

    await user.click(recordCheckboxFor('TXN-20260416-0025'));
    await user.click(recordCheckboxFor('TXN-20260416-0024'));

    expect(exportButtonNamed('Export 2 to CSV')).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: 'Export 25 filtered to CSV' }),
    ).not.toBeInTheDocument();

    await user.click(recordCheckboxFor('TXN-20260416-0025'));
    await user.click(recordCheckboxFor('TXN-20260416-0024'));

    expect(exportButtonNamed('Export 25 filtered to CSV')).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: 'Export 2 to CSV' }),
    ).not.toBeInTheDocument();
  });

  // AC-3
  it('returns to a disabled "Export to CSV" when every filter is cleared or holds only spaces, and stays disabled when a filter matches no records', async () => {
    answerTransactionsWith(thirtyThreeRecords());
    const user = userEvent.setup();

    renderTransactionRecordsScreen();
    await waitForRecords();

    expect(exportButtonNamed('Export to CSV')).toBeDisabled();

    // Only spaces: no active filter.
    await user.type(filterRow().getByLabelText('Reference'), '   ');
    expect(exportButtonNamed('Export to CSV')).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /filtered to CSV$/ }),
    ).not.toBeInTheDocument();

    await user.type(filterRow().getByLabelText('Description'), 'uber');
    expect(
      await screen.findByRole('button', { name: 'Export 1 filtered to CSV' }),
    ).toBeEnabled();

    await user.click(
      filterRow().getByRole('button', { name: 'Clear all filters' }),
    );
    expect(exportButtonNamed('Export to CSV')).toBeDisabled();

    await user.type(
      filterRow().getByLabelText('Reference'),
      'no-such-reference',
    );
    expect(await screen.findByText(NO_MATCH_TEXT)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Export (0 filtered )?to CSV$/ }),
    ).toBeDisabled();
  });

  // AC-5
  it('after a successful filtered export, a message reads "{N} transactions exported to {filename}."', async () => {
    answerTransactionsWith(thirtyThreeRecords());
    const user = userEvent.setup();

    renderTransactionRecordsScreen();
    await waitForRecords();

    // The three 2026-04-19 records: Approved, Imported and Rejected.
    await user.type(filterRow().getByLabelText('Reference'), 'TXN-20260419');
    await user.click(
      await screen.findByRole('button', { name: 'Export 3 filtered to CSV' }),
    );

    expect(
      await screen.findByText(
        new RegExp(`^3 transactions exported to ${EXPORTED_FILE_NAME}\\.$`),
      ),
    ).toBeInTheDocument();
  });

  // AC-6
  it('when a filtered export fails, a message starting "Export failed: " gives the actual reason', async () => {
    stubBrowserDownload(() => {
      throw new Error(DOWNLOAD_FAILURE_REASON);
    });
    answerTransactionsWith(thirtyThreeRecords());
    const user = userEvent.setup();

    renderTransactionRecordsScreen();
    await waitForRecords();

    await user.type(filterRow().getByLabelText('Reference'), 'TXN-20260419');
    await user.click(
      await screen.findByRole('button', { name: 'Export 3 filtered to CSV' }),
    );

    expect(
      await screen.findByText(
        new RegExp(`^Export failed: .*${DOWNLOAD_FAILURE_REASON}`),
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(new RegExp(`exported to ${EXPORTED_FILE_NAME}`)),
    ).not.toBeInTheDocument();
  });
});
