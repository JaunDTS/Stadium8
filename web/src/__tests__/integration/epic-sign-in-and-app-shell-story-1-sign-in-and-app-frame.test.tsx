/**
 * Story Metadata:
 * - Route: /sign-in
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Tests for Epic sign-in-and-app-shell, Story 1: Sign in and land in the app frame.
 *
 * Render scope: component. jsdom cannot render the server-gated (authenticated)
 * layout itself, so these tests render the pieces it and the sign-in route compose;
 * the redirect and landing behaviour is covered by this story's Playwright spec.
 *
 * Components under test (will fail until implemented — TDD red):
 * - The sign-in route's page (`@/app/sign-in/page`, default export) — a synchronous
 *   component renderable in jsdom. Fields labelled "Username" and "Password" (masked),
 *   a "Sign in" button, no second-factor step. Submits `LoginRequest` through the API
 *   client (`loginUser` → `post('/v1/auth/login')`). Every failure shows in ONE inline
 *   `role="alert"` above the fields. The form shows "Username and password are
 *   required." itself — no native `required` tooltip blocking the submit.
 * - `TopBar` (`@/components/app-shell/TopBar`) — props `{ user: UserInfoRead }`. A
 *   `banner` landmark with "Transaction Management", the user's name (FirstName
 *   LastName, Email when both are empty), the role label (Roles[].Name) and the
 *   initials avatar.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom. API
 * failures are mocked in the shape the real client throws (`APIError`).
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
// Import based on Story Metadata — will fail until implemented (TDD red)
import SignInPage from '@/app/sign-in/page';
import { TopBar } from '@/components/app-shell/TopBar';
import { apiClient, post } from '@/lib/api/client';
import type { APIError } from '@/types/api';
// Project-wide identity source — never re-define mock data here.
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME, FILE_IMPORTER_ROLE_NAME } from '@/mocks/data/role';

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
  usePathname: () => '/sign-in',
  useSearchParams: () => new URLSearchParams(),
}));

const mockPost = post as ReturnType<typeof vi.fn>;
const mockApiClient = apiClient as ReturnType<typeof vi.fn>;

const ADMIN_HINT = /contact your system administrator if it keeps happening/i;
const FALLBACK_MESSAGE = 'Sign-in failed. Check your username and password.';
const SERVICE_MESSAGE = 'The sign-in details you entered are not valid.';

// 400 ErrorResponse body: the client does not read `Error` / `Message`, so it throws its generic 400.
const missingFieldsRejection: APIError = {
  message: 'HTTP 400: Bad Request',
  statusCode: 400,
  details: ['Request failed with status 400'],
  endpoint: '/v1/auth/login',
};

// 401 carrying the service's own message (DefaultResponse `Messages`).
const serviceMessageRejection: APIError = {
  message: 'Unauthorized: Please log in to continue',
  statusCode: 401,
  details: [SERVICE_MESSAGE],
  endpoint: '/v1/auth/login',
};

// 401 with no body: the client substitutes its own session-expiry wording.
const noMessageRejection: APIError = {
  message: 'Unauthorized: Please log in to continue',
  statusCode: 401,
  details: ['Your session may have expired. Please log in again.'],
  endpoint: '/v1/auth/login',
};

const rejectSignInWith = (rejection: APIError) => {
  mockPost.mockRejectedValue(rejection);
  mockApiClient.mockRejectedValue(rejection);
};

describe('Epic sign-in-and-app-shell, Story 1: Sign in and land in the app frame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // AC-2
  it('shows labelled Username and masked Password fields and a Sign in button, with no second-factor step', () => {
    render(<SignInPage />);

    expect(screen.getByLabelText('Username')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'type',
      'password',
    );
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    // Username is the only free-text field — no one-time-code or verification field.
    expect(screen.getAllByRole('textbox')).toEqual([
      screen.getByLabelText('Username'),
    ]);
  });

  // AC-4
  it("shows the service's message or the fallback, plus the administrator hint, and the missing-field message", async () => {
    const user = userEvent.setup();
    render(<SignInPage />);

    const usernameField = screen.getByLabelText('Username');
    const passwordField = screen.getByLabelText('Password');
    const signInButton = screen.getByRole('button', { name: 'Sign in' });

    rejectSignInWith(missingFieldsRejection);
    await user.type(usernameField, 'john.doe@example.com');
    await user.click(signInButton);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Username and password are required.',
    );

    rejectSignInWith(serviceMessageRejection);
    await user.type(passwordField, 'wrong-password');
    await user.click(signInButton);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(SERVICE_MESSAGE);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(ADMIN_HINT);

    rejectSignInWith(noMessageRejection);
    await user.clear(passwordField);
    await user.type(passwordField, 'another-wrong-password');
    await user.click(signInButton);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(FALLBACK_MESSAGE);
    });
    const fallbackAlert = screen.getByRole('alert');
    expect(fallbackAlert).toHaveTextContent(ADMIN_HINT);
    expect(fallbackAlert).not.toHaveTextContent(/session may have expired/i);
    expect(fallbackAlert).not.toHaveTextContent(
      /(username|password) (is|was) (wrong|incorrect|invalid)/i,
    );
  });

  // AC-5
  it("shows the app name, the user's name (email when no name), their role label and initials in the top bar", () => {
    const { unmount } = render(
      <TopBar user={userInfoFor(FILE_IMPORTER_ROLE_NAME)} />,
    );

    const importerBar = screen.getByRole('banner');
    expect(
      within(importerBar).getByText('Transaction Management'),
    ).toBeInTheDocument();
    expect(within(importerBar).getByText('John Doe')).toBeInTheDocument();
    expect(within(importerBar).getByText('File Importer')).toBeInTheDocument();
    expect(within(importerBar).getByText('JD')).toBeInTheDocument();
    unmount();

    render(
      <TopBar
        user={userInfoFor(APPROVER_ROLE_NAME, { FirstName: '', LastName: '' })}
      />,
    );

    const unnamedApproverBar = screen.getByRole('banner');
    expect(
      within(unnamedApproverBar).getByText('sarah.naidoo@example.com'),
    ).toBeInTheDocument();
    expect(
      within(unnamedApproverBar).getByText('Approver'),
    ).toBeInTheDocument();
  });
});
