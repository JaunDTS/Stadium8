/**
 * Per-epic baseline — Epic sign-in-and-app-shell (Sign-in and app frame).
 *
 * Cross-story invariants of the shared signed-in frame that every screen in this
 * epic (and every later epic) sits inside. Later stories do NOT re-assert these.
 *
 * Component under test (will fail until implemented — TDD red):
 * - `AppFrame` (`@/components/app-shell/AppFrame`) — props `{ children }`. The client
 *   frame the (authenticated) layout renders. It reads the signed-in user from the
 *   browser through the API client (`getUserInfo` → `get('/v1/auth/userinfo')`),
 *   shows nothing of the screen until that succeeds, then renders the top bar
 *   (`banner`) and the screen inside the `main` landmark. A rejected userinfo call
 *   (401 — no live session) replaces the location with the sign-in screen
 *   (`router.replace('/sign-in…')`). A user holding neither role sees the
 *   "You don't have access to Transaction Management" message instead of the screen.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
// Will fail until implemented (TDD red)
import { AppFrame } from '@/components/app-shell/AppFrame';
import { get } from '@/lib/api/client';
import type { APIError } from '@/types/api';
// Project-wide identity source — never re-define mock data here.
import { NO_ROLE, userInfoFor } from '@/mocks/data/identity';
import { FILE_IMPORTER_ROLE_NAME } from '@/mocks/data/role';

const navigation = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

vi.mock('@/lib/api/client', () => ({
  apiClient: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: navigation.push,
    replace: navigation.replace,
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/files',
  useSearchParams: () => new URLSearchParams(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;

const SCREEN_CONTENT = 'Files screen content';

const noSessionRejection: APIError = {
  message: 'Unauthorized: Please log in to continue',
  statusCode: 401,
  details: ['Your session may have expired. Please log in again.'],
  endpoint: '/v1/auth/userinfo',
};

const renderFrame = () =>
  render(
    <AppFrame>
      <p>{SCREEN_CONTENT}</p>
    </AppFrame>,
  );

describe('Epic sign-in-and-app-shell baseline: the signed-in frame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // AC-5 (Story 1) — every screen sits inside the frame's top bar and main region
  it('renders the screen inside the main region beneath the signed-in top bar', async () => {
    mockGet.mockResolvedValue(userInfoFor(FILE_IMPORTER_ROLE_NAME));

    renderFrame();

    const topBar = await screen.findByRole('banner');
    expect(await within(topBar).findByText('John Doe')).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByText(SCREEN_CONTENT),
    ).toBeInTheDocument();
  });

  // BR4 (Story 1) — session check on every load: no session never shows a partial screen
  it('sends the user to sign-in and never shows the screen when the session check fails', async () => {
    mockGet.mockRejectedValue(noSessionRejection);

    renderFrame();

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/sign-in/),
      );
    });
    expect(screen.queryByText(SCREEN_CONTENT)).not.toBeInTheDocument();
  });

  // BR1 (Story 1 resolved design choice) — a user with neither role gets no screen
  it('shows the no-access message instead of the screen for a user holding neither role', async () => {
    mockGet.mockResolvedValue(userInfoFor(NO_ROLE));

    renderFrame();

    expect(
      await screen.findByRole('heading', {
        name: /^You don['’]t have access to Transaction Management$/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ask your system administrator/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(SCREEN_CONTENT)).not.toBeInTheDocument();
  });
});
