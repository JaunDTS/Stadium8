/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Tests for Epic sign-in-and-app-shell, Story 3: Sign out.
 *
 * Render scope: the top bar's user menu (`UserMenu`), a client component the
 * (authenticated) layout renders. It is opened by the initials avatar button
 * ("Open user menu"), shows the user's email and a "Sign out" menu item, and runs
 * the shared sign-out routine (POST /v1/auth/logout through `@/lib/api/client`).
 * When the logout call fails, `UserMenu` itself renders an inline `role="alert"`
 * error ("We couldn't sign you out. ...") with a "Try again" button, and the user
 * stays in the app.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import { UserMenu } from '@/components/app-shell/UserMenu';
import { apiClient, post } from '@/lib/api/client';
import type { APIError } from '@/types/api';
// Project-wide identity source — never re-define mock data here.
import { userInfoFor } from '@/mocks/data/identity';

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
  usePathname: () => '/files',
  useSearchParams: () => new URLSearchParams(),
}));

const mockPost = post as ReturnType<typeof vi.fn>;
const mockApiClient = apiClient as ReturnType<typeof vi.fn>;

const logoutFailure: APIError = {
  message: 'Internal Server Error: Something went wrong on the server',
  statusCode: 500,
  details: [
    'Please try again later or contact support if the problem persists.',
  ],
  endpoint: '/v1/auth/logout',
};

describe('Epic sign-in-and-app-shell, Story 3: Sign out', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // AC-2
  it('keeps the user in the app with an error and a way to try again when the sign-in service does not confirm the sign-out', async () => {
    mockPost.mockRejectedValue(logoutFailure);
    mockApiClient.mockRejectedValue(logoutFailure);
    const user = userEvent.setup();

    render(<UserMenu user={userInfoFor('File Importer')} />);

    await user.click(screen.getByRole('button', { name: /open user menu/i }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert).toHaveTextContent(/couldn.t sign you out/i);
    expect(screen.getByRole('button', { name: /try again/i })).toBeEnabled();
    expect(
      screen.getByRole('button', { name: /open user menu/i }),
    ).toBeInTheDocument();
  });
});
