/**
 * Story Metadata:
 * - Route: /sign-in
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - POST `**\/v1/auth/login`    → 200 DefaultResponse (`createDefaultResponse()`) plus
 *     a mock `session` cookie, and marks the mocked session active.
 *   - GET  `**\/v1/auth/userinfo` → 401 while no mocked session is active, then 200
 *     with `userInfoFor(role)` from the shared identity source.
 *   - `**\/transactions-api/**` (the same-origin TransactionManagement proxy) → aborted;
 *     this story asserts sign-in, redirects and the frame only, never screen data.
 * - Implementation pattern this assumes:
 *   - The sign-in form posts to the same-origin `/v1/auth/login` FROM THE BROWSER (a
 *     client-component fetch through the API client), then reads `/v1/auth/userinfo`
 *     from the browser to choose the landing screen — page.route() cannot intercept
 *     Server Action / route handler / server component fetches.
 *   - The (authenticated) layout gates server-side on the `session` cookie's PRESENCE
 *     only (no cookie → redirect to `/sign-in`, without calling the auth service from
 *     the server). The userinfo session check runs in the browser inside the frame.
 *   - The session cookie is browser-managed (set by the login response); app code never
 *     reads its value.
 *   - `/` and every protected address (Files `/files`, Transactions `/transactions`)
 *     lead a signed-out visitor to `/sign-in`. File Importer lands on `/files`,
 *     Approver on `/transactions`.
 *   - The top bar is the page's `banner` landmark and shows the user's name.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic sign-in-and-app-shell, Story 1: Sign in and land in the app frame.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page } from '@playwright/test';

// Mock identities for form-fill only — the sign-in service is mocked below.
import { approverUser, fileImporterUser } from './fixtures/credentials';
import type { MockCredentials } from './fixtures/credentials';
// Shared mock sources — relative imports, not @/.
import { createDefaultResponse } from '../src/mocks/data/default-response';
import { userInfoFor } from '../src/mocks/data/identity';
import {
  APPROVER_ROLE_NAME,
  FILE_IMPORTER_ROLE_NAME,
} from '../src/mocks/data/role';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

/**
 * Mock the sign-in service for `roleName`: userinfo answers 401 until the app calls
 * login, which sets the mock session cookie and activates the session. Re-callable to
 * switch roles. Install before navigating.
 */
async function mockSignInService(page: Page, roleName: string): Promise<void> {
  const mockSession = { active: false };

  await page.unroute('**/v1/auth/login');
  await page.unroute('**/v1/auth/userinfo');

  await page.route('**/v1/auth/login', async (route) => {
    mockSession.active = true;
    await page.context().addCookies([
      {
        name: 'session',
        value: 'mock-session-token',
        domain: 'localhost',
        path: '/',
        httpOnly: true,
        sameSite: 'Strict',
      },
    ]);
    await route.fulfill({
      status: 200,
      headers: {
        'set-cookie':
          'session=mock-session-token; Path=/; HttpOnly; SameSite=Strict',
      },
      contentType: 'application/json',
      body: JSON.stringify(createDefaultResponse()),
    });
  });

  await page.route('**/v1/auth/userinfo', (route) =>
    mockSession.active
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(userInfoFor(roleName)),
        })
      : route.fulfill({ status: 401 }),
  );
}

async function signInWith(
  page: Page,
  credentials: MockCredentials,
): Promise<void> {
  await page.getByLabel('Username', { exact: true }).fill(credentials.username);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

const displayNameOf = (roleName: string): string => {
  const signedInUser = userInfoFor(roleName);
  return `${signedInUser.FirstName} ${signedInUser.LastName}`;
};

test.describe('Epic sign-in-and-app-shell, Story 1: Sign in and land in the app frame', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-1
  test('a signed-out visitor opening the app root or a protected address lands on the sign-in screen', async ({
    page,
  }) => {
    await page.route('**/v1/auth/userinfo', (route) =>
      route.fulfill({ status: 401 }),
    );

    await page.goto('/');
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByLabel('Username', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Sign in', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Welcome', exact: true }),
    ).toHaveCount(0);

    await expectNoAccessibilityViolations(page);

    for (const protectedAddress of ['/transactions', '/files']) {
      await page.goto(protectedAddress);
      await expect(page).toHaveURL(/\/sign-in/);
      await expect(page.getByLabel('Username', { exact: true })).toBeVisible();
    }
  });

  // AC-3
  test('signing in lands a File Importer on Files and an Approver on Transactions', async ({
    page,
  }) => {
    await mockSignInService(page, FILE_IMPORTER_ROLE_NAME);
    await page.goto('/sign-in');
    await signInWith(page, fileImporterUser);

    await expect(page).toHaveURL(/\/files$/);
    await expect(page.getByRole('banner')).toContainText(
      displayNameOf(FILE_IMPORTER_ROLE_NAME),
    );

    await expectNoAccessibilityViolations(page);

    await page.context().clearCookies();
    await mockSignInService(page, APPROVER_ROLE_NAME);
    await page.goto('/sign-in');
    await signInWith(page, approverUser);

    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page.getByRole('banner')).toContainText(
      displayNameOf(APPROVER_ROLE_NAME),
    );
  });
});
