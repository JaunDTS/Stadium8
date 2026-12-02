/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/components/app-shell/SideNav.tsx
 *
 * Epic transaction-approval, Story 5: Awaiting-decision count in the navigation.
 *
 * Render scope: the signed-in frame (`AppFrame`), which renders `SideNav`. Rendering
 * the frame rather than `SideNav` alone keeps the test valid wherever the count is
 * loaded — inside `SideNav` itself or in a provider the frame sets up — so nothing
 * outside `AppFrame` may be required for the count to show.
 *
 * Contract under test (will fail until implemented — TDD red):
 * - The Approver's "Transactions" nav link carries a pill badge with the number of
 *   transactions whose Status is "Imported", counted from the browser-side
 *   `GET /v1/transactions` list (`getTransactions` → `get('/v1/transactions')`).
 * - The badge is announced as "{N} awaiting a decision", so the link's accessible
 *   name reads "Transactions" followed by "{N} awaiting a decision" (the bare number
 *   is not announced a second time).
 * - No badge when the count is 0, and none when the list can't be loaded — the
 *   navigation renders exactly as without the feature.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
// Will fail until implemented (TDD red)
import { AppFrame } from '@/components/app-shell/AppFrame';
import { get } from '@/lib/api/client';
import type { APIError } from '@/types/api';
import type { TransactionReadList, UserInfoRead } from '@/types/api-generated';
// Project-wide mock data — never re-define mock data here.
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME } from '@/mocks/data/role';
import {
  createApprovedTransaction,
  createMixedTransactions,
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

const USERINFO_PATH = '/v1/auth/userinfo';
const TRANSACTIONS_PATH = '/v1/transactions';

const transactionsUnavailable: APIError = {
  message: 'Internal Server Error',
  statusCode: 500,
  details: ['The transactions could not be loaded.'],
  endpoint: TRANSACTIONS_PATH,
};

/** Answer the frame's userinfo call and the badge's transactions-list call. */
function serveBackend(
  user: UserInfoRead,
  transactionsResponse: () => Promise<TransactionReadList>,
) {
  mockGet.mockImplementation((path: string) => {
    if (path === USERINFO_PATH) return Promise.resolve(user);
    if (path === TRANSACTIONS_PATH) return transactionsResponse();
    return Promise.reject(new Error(`Unexpected GET ${path}`));
  });
}

const renderFrame = () =>
  render(
    <AppFrame>
      <p>Transactions screen content</p>
    </AppFrame>,
  );

/** Wait until the transactions list has been requested and its answer applied. */
async function waitForTransactionsListToSettle() {
  await waitFor(() => {
    expect(mockGet).toHaveBeenCalledWith(TRANSACTIONS_PATH);
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe('Epic transaction-approval, Story 5: awaiting-decision count in the navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // AC-1
  it('shows the number of Imported transactions on the Approver\'s "Transactions" nav item, announced as "{N} awaiting a decision"', async () => {
    // createMixedTransactions(): Imported ×5, Approved ×2, Rejected ×1.
    serveBackend(userInfoFor(APPROVER_ROLE_NAME), () =>
      Promise.resolve(createTransactionList(createMixedTransactions())),
    );

    renderFrame();

    const sideNav = await screen.findByRole('navigation', { name: 'Main' });
    const transactionsLink = await within(sideNav).findByRole('link', {
      name: /^Transactions\s*5 awaiting a decision$/,
    });
    expect(transactionsLink).toHaveAttribute('href', '/transactions');
    expect(
      within(transactionsLink).getByText('5', { exact: true }),
    ).toBeInTheDocument();
  });

  // AC-2
  it('hides the count when nothing awaits a decision, and keeps the navigation working when the count cannot be loaded', async () => {
    serveBackend(userInfoFor(APPROVER_ROLE_NAME), () =>
      Promise.resolve(
        createTransactionList([
          createApprovedTransaction({ Id: 1, Reference: 'TXN-20260415-0002' }),
          createRejectedTransaction({ Id: 2, Reference: 'TXN-20260415-0003' }),
        ]),
      ),
    );

    const { unmount } = renderFrame();

    const allDecidedNav = await screen.findByRole('navigation', {
      name: 'Main',
    });
    await waitForTransactionsListToSettle();
    expect(
      within(allDecidedNav).getByRole('link', { name: 'Transactions' }),
    ).toHaveAttribute('href', '/transactions');
    expect(
      within(allDecidedNav).queryByText(/awaiting a decision/),
    ).not.toBeInTheDocument();
    unmount();

    mockGet.mockReset();
    serveBackend(userInfoFor(APPROVER_ROLE_NAME), () =>
      Promise.reject(transactionsUnavailable),
    );

    renderFrame();

    const unavailableCountNav = await screen.findByRole('navigation', {
      name: 'Main',
    });
    await waitForTransactionsListToSettle();
    expect(
      within(unavailableCountNav).getByRole('link', { name: 'Transactions' }),
    ).toHaveAttribute('href', '/transactions');
    expect(
      within(unavailableCountNav).getByRole('link', {
        name: 'Transaction records',
      }),
    ).toHaveAttribute('href', '/transaction-records');
    expect(
      within(unavailableCountNav).getByRole('link', { name: 'File log' }),
    ).toHaveAttribute('href', '/file-log');
    expect(
      within(unavailableCountNav).queryByText(/awaiting a decision/),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByText('Transactions screen content'),
    ).toBeInTheDocument();
  });
});
