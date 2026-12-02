/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/transactions/page.tsx
 *
 * Tests for Epic transaction-approval, Story 2: Select transactions.
 *
 * Render scope: full page. The page's default export is rendered the way `AppFrame`
 * renders it — inside `SignedInUserProvider` (the Approver from the shared identity
 * source) and under the root layout's `ToastProvider`. The page must stay a plain
 * (non-async) component that renders the client-side Transactions screen.
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - The list comes from `get('/v1/transactions')` through `@/lib/api/client`; every
 *   other call stays pending so later stories' calls add nothing to these assertions.
 * - Each row has a `checkbox` named "Select {Reference}"; on an Approved / Rejected row
 *   it is disabled and named "{Reference} is {Status} and cannot be decided again".
 * - The header `checkbox` is named "Select all undecided transactions on this page".
 * - The selection bar text reads "Select transactions to approve or reject them." with
 *   nothing selected, otherwise "{N} transaction selected" / "{N} transactions selected".
 * - The bar's buttons are named "Approve" / "Reject" with nothing selected (both
 *   disabled) and "Approve {N}" / "Reject {N}" once N transactions are selected.
 * - The default page size is 20 rows, newest Date first.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import TransactionsPage from '@/app/(authenticated)/transactions/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { get } from '@/lib/api/client';
import type { TransactionRead } from '@/types/api-generated';
// Project-wide entity factories and identity source — never re-define mock data here.
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '@/mocks/data/role';
import {
  createApprovedTransaction,
  createImportedTransactions,
  createRejectedTransaction,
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
  usePathname: () => '/transactions',
  useSearchParams: () => new URLSearchParams(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;

const NOTHING_SELECTED_TEXT = 'Select transactions to approve or reject them.';
const SELECT_ALL_ON_PAGE_LABEL =
  'Select all undecided transactions on this page';

/** The mixed list's undecided (Imported) and decided references — see `createMixedTransactions`. */
const UNDECIDED_REFERENCES = [
  'TXN-20260420-0003',
  'TXN-20260420-0001',
  'TXN-20260419-0002',
  'TXN-20260415-0005',
  'TXN-20260415-0002',
];
const APPROVED_REFERENCE = 'TXN-20260419-0004';
const REJECTED_REFERENCE = 'TXN-20260419-0001';

/** Answers `GET /v1/transactions` with `transactions` (default: the mixed-status list). */
const answerTransactionsWith = (transactions?: TransactionRead[]) => {
  mockGet.mockImplementation((endpoint: string) =>
    endpoint === '/v1/transactions'
      ? Promise.resolve(createTransactionList(transactions))
      : new Promise(() => {}),
  );
};

const renderTransactionsScreen = () =>
  render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(APPROVER_ROLE_NAME)}>
        <TransactionsPage />
      </SignedInUserProvider>
    </ToastProvider>,
  );

const rowCheckboxFor = (reference: string) =>
  screen.getByRole('checkbox', { name: `Select ${reference}` });

const decidedRowCheckboxFor = (reference: string, status: string) =>
  screen.getByRole('checkbox', {
    name: `${reference} is ${status} and cannot be decided again`,
  });

describe('Epic transaction-approval, Story 2: Select transactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // AC-1
  it('lets only undecided transactions be ticked; Approved and Rejected rows have a disabled checkbox saying they cannot be decided again', async () => {
    answerTransactionsWith();
    const user = userEvent.setup();

    renderTransactionsScreen();

    await screen.findByRole('checkbox', {
      name: `Select ${UNDECIDED_REFERENCES[0]}`,
    });
    for (const reference of UNDECIDED_REFERENCES) {
      expect(rowCheckboxFor(reference)).toBeEnabled();
      expect(rowCheckboxFor(reference)).not.toBeChecked();
    }

    const approvedCheckbox = decidedRowCheckboxFor(
      APPROVED_REFERENCE,
      'Approved',
    );
    const rejectedCheckbox = decidedRowCheckboxFor(
      REJECTED_REFERENCE,
      'Rejected',
    );
    expect(approvedCheckbox).toBeDisabled();
    expect(rejectedCheckbox).toBeDisabled();
    expect(
      screen.queryByRole('checkbox', { name: `Select ${APPROVED_REFERENCE}` }),
    ).not.toBeInTheDocument();

    await user.click(approvedCheckbox);
    await user.click(rejectedCheckbox);
    expect(approvedCheckbox).not.toBeChecked();
    expect(rejectedCheckbox).not.toBeChecked();
    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();

    await user.click(rowCheckboxFor('TXN-20260419-0002'));
    expect(rowCheckboxFor('TXN-20260419-0002')).toBeChecked();
  });

  // AC-2
  it('header checkbox selects or clears every undecided transaction on the current page, and is disabled when the page has none', async () => {
    answerTransactionsWith();
    const user = userEvent.setup();

    const { unmount: unmountMixedList } = renderTransactionsScreen();

    await screen.findByRole('checkbox', {
      name: `Select ${UNDECIDED_REFERENCES[0]}`,
    });
    const selectAllOnPage = screen.getByRole('checkbox', {
      name: SELECT_ALL_ON_PAGE_LABEL,
    });
    expect(selectAllOnPage).toBeEnabled();

    await user.click(selectAllOnPage);
    for (const reference of UNDECIDED_REFERENCES) {
      expect(rowCheckboxFor(reference)).toBeChecked();
    }
    expect(
      decidedRowCheckboxFor(APPROVED_REFERENCE, 'Approved'),
    ).not.toBeChecked();
    expect(
      decidedRowCheckboxFor(REJECTED_REFERENCE, 'Rejected'),
    ).not.toBeChecked();
    expect(screen.getByText('5 transactions selected')).toBeInTheDocument();

    await user.click(selectAllOnPage);
    for (const reference of UNDECIDED_REFERENCES) {
      expect(rowCheckboxFor(reference)).not.toBeChecked();
    }
    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();
    unmountMixedList();

    // 25 undecided transactions fill page 1 (20 rows) and page 2 (5 rows).
    answerTransactionsWith(createImportedTransactions(25));
    const { unmount: unmountTwoPages } = renderTransactionsScreen();

    await screen.findByRole('checkbox', { name: 'Select TXN-20260416-0025' });
    await user.click(
      screen.getByRole('checkbox', { name: SELECT_ALL_ON_PAGE_LABEL }),
    );
    expect(rowCheckboxFor('TXN-20260416-0025')).toBeChecked();
    expect(rowCheckboxFor('TXN-20260416-0006')).toBeChecked();
    expect(screen.getByText('20 transactions selected')).toBeInTheDocument();
    unmountTwoPages();

    answerTransactionsWith([
      createApprovedTransaction({ Id: 2, Reference: 'TXN-20260415-0003' }),
      createRejectedTransaction({ Id: 1, Reference: 'TXN-20260415-0002' }),
    ]);
    renderTransactionsScreen();

    await screen.findByRole('checkbox', {
      name: 'TXN-20260415-0003 is Approved and cannot be decided again',
    });
    expect(
      screen.getByRole('checkbox', { name: SELECT_ALL_ON_PAGE_LABEL }),
    ).toBeDisabled();
  });

  // AC-3
  it('selection bar prompts with nothing selected, then counts the selection, and the Approve / Reject buttons name the count and are disabled until something is selected', async () => {
    answerTransactionsWith();
    const user = userEvent.setup();

    renderTransactionsScreen();

    await screen.findByRole('checkbox', {
      name: `Select ${UNDECIDED_REFERENCES[0]}`,
    });
    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();

    await user.click(rowCheckboxFor('TXN-20260420-0003'));

    expect(screen.getByText('1 transaction selected')).toBeInTheDocument();
    expect(screen.queryByText(NOTHING_SELECTED_TEXT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve 1' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Reject 1' })).toBeEnabled();

    await user.click(rowCheckboxFor('TXN-20260419-0002'));
    await user.click(rowCheckboxFor('TXN-20260415-0002'));

    expect(screen.getByText('3 transactions selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve 3' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Reject 3' })).toBeEnabled();

    await user.click(rowCheckboxFor('TXN-20260420-0003'));
    await user.click(rowCheckboxFor('TXN-20260419-0002'));
    await user.click(rowCheckboxFor('TXN-20260415-0002'));

    expect(screen.getByText(NOTHING_SELECTED_TEXT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
  });
});
