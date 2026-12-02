/**
 * Story Metadata:
 * - Route: /transaction-records
 * - Target File: web/src/app/(authenticated)/transaction-records/page.tsx
 *
 * Tests for Epic transaction-records-export, Story 2: Export selected records to CSV.
 *
 * Render scope: full page. The page's default export is rendered the way the real app
 * renders it — inside `SignedInUserProvider` (the Approver from the shared identity
 * source, what `AppFrame` provides) and under the root layout's `ToastProvider` +
 * `ToastContainer`. The page must stay a plain (non-async) component that renders the
 * client-side Transaction records screen.
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - The records come from `get('/v1/transactions')` through `@/lib/api/client`; every
 *   other call stays pending. Exporting makes no back-end call (NFR4).
 * - Every row, whatever its Status, has a `checkbox` named "Select {Reference} for
 *   export"; the header `checkbox` is named "Select all transaction records on this page".
 * - The selection bar text reads "Select transactions, or filter the list, to export them
 *   to CSV." with nothing selected, otherwise "{N} transaction(s) selected" plus a
 *   "Clear selection" button.
 * - The export button is named "Export to CSV" (disabled) with nothing selected and no
 *   filter, "Export {N} to CSV" once N records are selected (whatever the filters), and
 *   "Exporting…" (disabled) while an export runs.
 * - The filter row is a `search` landmark named "Filter transaction records" with a
 *   `textbox` named "Reference".
 * - The file is handed to the browser as a Blob download: `URL.createObjectURL(blob)` and
 *   an `<a download>` clicked. The busy state ("Exporting…", disabled) is already on
 *   screen when `URL.createObjectURL` is called — i.e. the screen renders it before
 *   building and saving the file. jsdom has neither a Blob URL store nor navigation, so
 *   these tests provide `URL.createObjectURL` / `URL.revokeObjectURL` and a no-op anchor
 *   `click()` (browser APIs, not code under test).
 * - Success → toast "{N} transaction(s) exported to transaction-records-YYYYMMDD-HHMM.csv."
 *   and the selection clears. Failure (e.g. `URL.createObjectURL` throws) → a toast whose
 *   text starts "Export failed: " followed by the error's message; the selection is kept.
 * - The saved file's text (read from the Blob given to `URL.createObjectURL`) starts every
 *   text value beginning with `=`, `+`, `-`, `@`, a tab or a carriage return with an
 *   apostrophe, before CSV quoting; Amount is never prefixed (brief § Data Model).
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
  createFormulaLikeTransactions,
  createImportedTransactions,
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

const NOTHING_SELECTED_TEXT =
  'Select transactions, or filter the list, to export them to CSV.';
const SELECT_ALL_ON_PAGE_LABEL = 'Select all transaction records on this page';
const EXPORT_FILE_NAME_PATTERN = 'transaction-records-\\d{8}-\\d{4}\\.csv';
/** An approve or reject action. Whole words, so the "Rejection reason" column's sort button is not one. */
const APPROVE_OR_REJECT_ACTION_NAME = /\b(approve|reject)\b/i;

/** Every reference in `createMixedTransactions()` — Imported ×5, Approved ×2, Rejected ×1. */
const MIXED_REFERENCES = [
  'TXN-20260420-0003',
  'TXN-20260420-0001',
  'TXN-20260419-0004',
  'TXN-20260419-0002',
  'TXN-20260419-0001',
  'TXN-20260415-0005',
  'TXN-20260415-0003',
  'TXN-20260415-0002',
];
const APPROVED_REFERENCE = 'TXN-20260419-0004';
const REJECTED_REFERENCE = 'TXN-20260419-0001';
const IMPORTED_REFERENCE = 'TXN-20260415-0002';

const originalCreateObjectUrl = URL.createObjectURL;
const originalRevokeObjectUrl = URL.revokeObjectURL;

/** Answers `GET /v1/transactions` with `transactions` (default: the mixed-status list). */
const answerTransactionsWith = (transactions?: TransactionRead[]) => {
  mockGet.mockImplementation((endpoint: string) =>
    endpoint === '/v1/transactions'
      ? Promise.resolve(createTransactionList(transactions))
      : new Promise(() => {}),
  );
};

/** Stands in for the browser's Blob URL store when the export hands the file over. */
const handOverFilesWith = (createObjectUrl: () => string) => {
  URL.createObjectURL = vi.fn(createObjectUrl);
};

/** The text of the one file handed to the browser, without its UTF-8 byte-order mark. */
const exportedFileText = async () => {
  const savedFiles = vi
    .mocked(URL.createObjectURL)
    .mock.calls.map(([handedOverFile]) => handedOverFile);
  expect(savedFiles).toHaveLength(1);
  const [exportedFile] = savedFiles;
  expect(exportedFile).toBeInstanceOf(Blob);
  // jsdom's Blob has no text(); FileReader is its way to read one.
  const fileText = await new Promise<string>((resolve, reject) => {
    const fileReader = new FileReader();
    fileReader.onload = () => resolve(String(fileReader.result));
    fileReader.onerror = () => reject(fileReader.error);
    fileReader.readAsText(exportedFile as Blob, 'utf-8');
  });
  return fileText.replace(/^﻿/, '');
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

const rowCheckboxFor = (reference: string) =>
  screen.getByRole('checkbox', { name: `Select ${reference} for export` });

const waitForRecords = (firstReference: string) =>
  screen.findByRole('checkbox', {
    name: `Select ${firstReference} for export`,
  });

const tickApprovedRejectedAndImportedRecords = async (
  user: ReturnType<typeof userEvent.setup>,
) => {
  await user.click(rowCheckboxFor(APPROVED_REFERENCE));
  await user.click(rowCheckboxFor(REJECTED_REFERENCE));
  await user.click(rowCheckboxFor(IMPORTED_REFERENCE));
};

describe('Epic transaction-records-export, Story 2: Export selected records to CSV', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    handOverFilesWith(() => 'blob:transaction-records-export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
  });

  // AC-1
  it('lets every record be ticked whatever its status, the header checkbox selects or clears the current page, and the selection bar counts the selection', async () => {
    answerTransactionsWith();
    const user = userEvent.setup();

    const { unmount: unmountMixedList } = renderTransactionRecordsScreen();

    await waitForRecords(MIXED_REFERENCES[0]);
    for (const reference of MIXED_REFERENCES) {
      expect(rowCheckboxFor(reference)).toBeEnabled();
      expect(rowCheckboxFor(reference)).not.toBeChecked();
    }
    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Clear selection' }),
    ).not.toBeInTheDocument();

    await tickApprovedRejectedAndImportedRecords(user);

    expect(rowCheckboxFor(APPROVED_REFERENCE)).toBeChecked();
    expect(rowCheckboxFor(REJECTED_REFERENCE)).toBeChecked();
    expect(rowCheckboxFor(IMPORTED_REFERENCE)).toBeChecked();
    expect(screen.getByText('3 transactions selected')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Clear selection' }),
    ).toBeInTheDocument();

    const selectAllOnPage = screen.getByRole('checkbox', {
      name: SELECT_ALL_ON_PAGE_LABEL,
    });
    await user.click(selectAllOnPage);
    for (const reference of MIXED_REFERENCES) {
      expect(rowCheckboxFor(reference)).toBeChecked();
    }
    expect(screen.getByText('8 transactions selected')).toBeInTheDocument();

    await user.click(selectAllOnPage);
    for (const reference of MIXED_REFERENCES) {
      expect(rowCheckboxFor(reference)).not.toBeChecked();
    }
    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();

    await user.click(rowCheckboxFor(APPROVED_REFERENCE));
    expect(screen.getByText('1 transaction selected')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(rowCheckboxFor(APPROVED_REFERENCE)).not.toBeChecked();
    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();
    unmountMixedList();

    // 25 records fill page 1 (TXN-20260416-0025…0006) and page 2 (0005…0001).
    answerTransactionsWith(createImportedTransactions(25));
    renderTransactionRecordsScreen();

    await waitForRecords('TXN-20260416-0025');
    await user.click(
      screen.getByRole('checkbox', { name: SELECT_ALL_ON_PAGE_LABEL }),
    );
    expect(rowCheckboxFor('TXN-20260416-0025')).toBeChecked();
    expect(rowCheckboxFor('TXN-20260416-0006')).toBeChecked();
    expect(screen.getByText('20 transactions selected')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(rowCheckboxFor('TXN-20260416-0005')).not.toBeChecked();
  });

  // AC-2
  it('export button is disabled with nothing selected and no filter, names the selected count whatever the filters, is disabled as "Exporting…" while running, and no approve or reject action appears', async () => {
    answerTransactionsWith();
    let exportButtonWhenFileHandedOver = 'file never handed over';
    handOverFilesWith(() => {
      const exportingButton = screen.queryByRole<HTMLButtonElement>('button', {
        name: 'Exporting…',
      });
      if (exportingButton === null) {
        exportButtonWhenFileHandedOver = 'no "Exporting…" button';
      } else {
        exportButtonWhenFileHandedOver = exportingButton.disabled
          ? 'Exporting… (disabled)'
          : 'Exporting… (enabled)';
      }
      return 'blob:transaction-records-export';
    });
    const user = userEvent.setup();

    renderTransactionRecordsScreen();

    await waitForRecords(MIXED_REFERENCES[0]);
    expect(
      screen.getByRole('button', { name: 'Export to CSV' }),
    ).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: APPROVE_OR_REJECT_ACTION_NAME }),
    ).not.toBeInTheDocument();

    await user.click(rowCheckboxFor(APPROVED_REFERENCE));
    await user.click(rowCheckboxFor(REJECTED_REFERENCE));

    expect(
      screen.getByRole('button', { name: 'Export 2 to CSV' }),
    ).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: APPROVE_OR_REJECT_ACTION_NAME }),
    ).not.toBeInTheDocument();

    // A filter matching three other records leaves the button counting the selection.
    const filterRow = screen.getByRole('search', {
      name: 'Filter transaction records',
    });
    await user.type(
      within(filterRow).getByRole('textbox', { name: 'Reference' }),
      'TXN-20260415',
    );
    expect(await waitForRecords('TXN-20260415-0005')).toBeInTheDocument();
    expect(
      screen.queryByRole('checkbox', {
        name: `Select ${APPROVED_REFERENCE} for export`,
      }),
    ).not.toBeInTheDocument();
    const exportSelectedButton = screen.getByRole('button', {
      name: 'Export 2 to CSV',
    });
    expect(exportSelectedButton).toBeEnabled();

    await user.click(exportSelectedButton);

    expect(
      await screen.findByText(
        new RegExp(
          `^2 transactions exported to ${EXPORT_FILE_NAME_PATTERN}\\.$`,
        ),
      ),
    ).toBeInTheDocument();
    expect(exportButtonWhenFileHandedOver).toBe('Exporting… (disabled)');
  });

  // Brief § Data Model — formula protection (decided at the epic-end review)
  it('writes text that a spreadsheet would run as a formula with a leading apostrophe, and leaves Amount as a plain number', async () => {
    answerTransactionsWith(createFormulaLikeTransactions());
    const user = userEvent.setup();

    renderTransactionRecordsScreen();

    await waitForRecords('TXN-20260422-0003');
    await user.click(
      screen.getByRole('checkbox', { name: SELECT_ALL_ON_PAGE_LABEL }),
    );
    await user.click(screen.getByRole('button', { name: 'Export 3 to CSV' }));

    expect(
      await screen.findByText(
        new RegExp(
          `^3 transactions exported to ${EXPORT_FILE_NAME_PATTERN}\\.$`,
        ),
      ),
    ).toBeInTheDocument();
    expect(await exportedFileText()).toBe(
      [
        'Reference,TransactionDate,FileName,AccountNumber,Description,TransactionType,Currency,Amount,Status,UserNote,LastChangedUser,LastChangedDate',
        `TXN-20260422-0003,2026-04-22 11:00:00,transactions_2026-04-22.csv,1001-2034-5567,"'=HYPERLINK(""http://example.test"",""Refund"")",Debit,ZAR,10.00,Imported,,John Doe,2026-04-22 12:00:00`,
        "'@TXN-20260422-0002,2026-04-22 10:00:00,transactions_2026-04-22.csv,1001-2034-5567,'+27 11 555 0100 airtime,Debit,ZAR,25.00,Rejected,'-1 day late,Sarah Naidoo,2026-04-22 13:00:00",
        "TXN-20260422-0001,2026-04-22 09:00:00,transactions_2026-04-22.csv,1001-2034-5567,'\tReversal memo,Credit,ZAR,-45.50,Imported,,John Doe,2026-04-22 12:00:00",
        '',
      ].join('\r\n'),
    );
  });

  // AC-5
  it('clears the selection and confirms how many records were exported to which file after a successful export', async () => {
    answerTransactionsWith();
    const user = userEvent.setup();

    renderTransactionRecordsScreen();

    await waitForRecords(MIXED_REFERENCES[0]);
    await tickApprovedRejectedAndImportedRecords(user);
    await user.click(screen.getByRole('button', { name: 'Export 3 to CSV' }));

    expect(
      await screen.findByText(
        new RegExp(
          `^3 transactions exported to ${EXPORT_FILE_NAME_PATTERN}\\.$`,
        ),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();
    expect(rowCheckboxFor(APPROVED_REFERENCE)).not.toBeChecked();
    expect(rowCheckboxFor(REJECTED_REFERENCE)).not.toBeChecked();
    expect(rowCheckboxFor(IMPORTED_REFERENCE)).not.toBeChecked();
    expect(
      screen.getByRole('button', { name: 'Export to CSV' }),
    ).toBeDisabled();
  });

  // AC-6
  it('explains why an export failed and keeps the selection', async () => {
    answerTransactionsWith();
    const failureReason = 'The browser could not save the file';
    handOverFilesWith(() => {
      throw new Error(failureReason);
    });
    const user = userEvent.setup();

    renderTransactionRecordsScreen();

    await waitForRecords(MIXED_REFERENCES[0]);
    await tickApprovedRejectedAndImportedRecords(user);
    await user.click(screen.getByRole('button', { name: 'Export 3 to CSV' }));

    expect(
      await screen.findByText(new RegExp(`^Export failed: .*${failureReason}`)),
    ).toBeInTheDocument();
    expect(screen.getByText('3 transactions selected')).toBeInTheDocument();
    expect(rowCheckboxFor(APPROVED_REFERENCE)).toBeChecked();
    expect(rowCheckboxFor(REJECTED_REFERENCE)).toBeChecked();
    expect(rowCheckboxFor(IMPORTED_REFERENCE)).toBeChecked();
    expect(
      await screen.findByRole('button', { name: 'Export 3 to CSV' }),
    ).toBeEnabled();
  });
});
