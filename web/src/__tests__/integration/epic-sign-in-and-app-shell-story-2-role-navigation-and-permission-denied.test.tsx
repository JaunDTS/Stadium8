/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Epic sign-in-and-app-shell, Story 2: Role-specific navigation and the
 * permission-denied screen.
 *
 * Render scope: component. The (authenticated) layout composes these two
 * components; jsdom cannot render the server-gated layout itself, so the
 * layout composition is exercised by the Playwright spec for this story.
 *
 * Components under test (will fail until implemented — TDD red):
 * - `SideNav` (`@/components/app-shell/SideNav`) — props `{ user: UserInfoRead }`.
 *   A `navigation` landmark labelled "Main", with the user's role label as an
 *   eyebrow and one link per screen the role can use. The current screen comes
 *   from `usePathname()`; its link carries `aria-current="page"`.
 * - `PermissionDenied` (`@/components/app-shell/PermissionDenied`) — props
 *   `{ screenName: 'Files' | 'File log' | 'Transactions' | 'Transaction records'; user: UserInfoRead }`.
 *   Works out the role the screen needs (BR2) and names it alongside the user's own role.
 *
 * Screen addresses: Files /files, Transactions /transactions,
 * Transaction records /transaction-records, File log /file-log.
 */
import { render, screen, within } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';

import { PermissionDenied } from '@/components/app-shell/PermissionDenied';
import { SideNav } from '@/components/app-shell/SideNav';
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME, FILE_IMPORTER_ROLE_NAME } from '@/mocks/data/role';

const navigationState = vi.hoisted(() => ({ pathname: '/transactions' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigationState.pathname,
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

const linkNamesIn = (navigation: HTMLElement) =>
  within(navigation)
    .getAllByRole('link')
    .map((link) => link.textContent?.trim());

describe('Epic sign-in-and-app-shell, Story 2: role navigation and permission denied', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigationState.pathname = '/transactions';
  });

  // AC-1
  it('lists only the screens each role can use, in the designed order, under the role label', () => {
    navigationState.pathname = '/files';
    const { unmount } = render(
      <SideNav user={userInfoFor(FILE_IMPORTER_ROLE_NAME)} />,
    );

    const importerNav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(importerNav).getByText('File Importer')).toBeInTheDocument();
    expect(linkNamesIn(importerNav)).toEqual(['Files']);
    expect(
      within(importerNav).getByRole('link', { name: 'Files' }),
    ).toHaveAttribute('href', '/files');
    unmount();

    navigationState.pathname = '/transactions';
    render(<SideNav user={userInfoFor(APPROVER_ROLE_NAME)} />);

    const approverNav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(approverNav).getByText('Approver')).toBeInTheDocument();
    expect(linkNamesIn(approverNav)).toEqual([
      'Transactions',
      'Transaction records',
      'File log',
    ]);
    expect(
      within(approverNav).getByRole('link', { name: /^Transactions/ }),
    ).toHaveAttribute('href', '/transactions');
    expect(
      within(approverNav).getByRole('link', { name: 'Transaction records' }),
    ).toHaveAttribute('href', '/transaction-records');
    expect(
      within(approverNav).getByRole('link', { name: 'File log' }),
    ).toHaveAttribute('href', '/file-log');
    expect(
      within(approverNav).queryByRole('link', { name: 'Files' }),
    ).not.toBeInTheDocument();
  });

  // AC-2
  it('marks the nav item for the screen being shown as the current page', () => {
    navigationState.pathname = '/transaction-records';
    render(<SideNav user={userInfoFor(APPROVER_ROLE_NAME)} />);

    const sideNav = screen.getByRole('navigation', { name: 'Main' });
    expect(
      within(sideNav).getByRole('link', { name: 'Transaction records' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(sideNav).getByRole('link', { name: /^Transactions/ }),
    ).not.toHaveAttribute('aria-current');
    expect(
      within(sideNav).getByRole('link', { name: 'File log' }),
    ).not.toHaveAttribute('aria-current');
  });

  // AC-4
  it("names the screen, the role it needs, the user's own role and the administrator contact", () => {
    const { container: importerPanel, unmount } = render(
      <PermissionDenied
        screenName="Transactions"
        user={userInfoFor(FILE_IMPORTER_ROLE_NAME)}
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: /^You don['’]t have access to Transactions$/,
      }),
    ).toBeInTheDocument();
    expect(importerPanel).toHaveTextContent(
      'This screen needs the Approver role.',
    );
    expect(importerPanel).toHaveTextContent(
      'You are signed in as a File Importer.',
    );
    expect(importerPanel).toHaveTextContent(
      'To request access, ask your system administrator to grant you the Approver role.',
    );
    unmount();

    const { container: approverPanel } = render(
      <PermissionDenied
        screenName="Files"
        user={userInfoFor(APPROVER_ROLE_NAME)}
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: /^You don['’]t have access to Files$/,
      }),
    ).toBeInTheDocument();
    expect(approverPanel).toHaveTextContent(
      'This screen needs the File Importer role.',
    );
    expect(approverPanel).toHaveTextContent(
      /You are signed in as an? Approver\./,
    );
    expect(approverPanel).toHaveTextContent(
      'To request access, ask your system administrator to grant you the File Importer role.',
    );
  });
});
