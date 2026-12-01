/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (no MSW runtime layer — data source is existing-api).
 *   - GET  `**\/v1/auth/userinfo` → 200 with `userInfoFor('File Importer')` while the
 *     mocked session is active, 401 once sign-out has happened.
 *   - POST `**\/v1/auth/logout`  → 200 DefaultResponse plus a cookie-clearing
 *     `Set-Cookie: session=; Max-Age=0`, and marks the mocked session ended.
 * - Implementation pattern this assumes:
 *   - The signed-in state starts from a seeded `session` cookie (as the real login
 *     response would set it). The protected frame may gate on that cookie's presence
 *     server-side (e.g. proxy/middleware), but the userinfo session check and the
 *     logout call must be made from the browser to the same-origin auth path,
 *     because page.route() cannot intercept Node-side (server component / Server
 *     Action / route handler) fetches.
 *   - Sign-out waits for the logout response, then navigates to the sign-in screen
 *     (`/sign-in`), which shows "You have been signed out.".
 *   - Protected pages re-check the session on Back navigation (no bfcache / client
 *     router cache serving the signed-in frame after sign-out).
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic sign-in-and-app-shell, Story 3: Sign out.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
// Shared identity source — relative import, not @/.
import { userInfoFor } from '../src/mocks/data/identity';

import type { BrowserContext, Page } from '@playwright/test';

const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/**
 * Start a mocked signed-in File Importer session: seed the browser-managed session
 * cookie, answer userinfo while the session is active, and end the session (401 on
 * userinfo, cookie cleared) when the app calls logout. Install before navigating.
 */
async function mockSignedInSession(page: Page, context: BrowserContext) {
  const signedInUser = userInfoFor('File Importer');
  const mockSession = { active: true };

  await context.addCookies([
    {
      name: 'session',
      value: 'mock-session-token',
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Strict',
    },
  ]);

  await page.route('**/v1/auth/userinfo', (route) =>
    mockSession.active
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(signedInUser),
        })
      : route.fulfill({ status: 401 }),
  );

  await page.route('**/v1/auth/logout', (route) => {
    mockSession.active = false;
    return route.fulfill({
      status: 200,
      headers: {
        'set-cookie': 'session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0',
      },
      contentType: 'application/json',
      body: JSON.stringify({ Messages: ['Logout successful'] }),
    });
  });

  return signedInUser;
}

async function signOutFromTopBar(page: Page) {
  await page.getByRole('button', { name: /open user menu/i }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in/);
}

test.describe('Epic sign-in-and-app-shell, Story 3: Sign out', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-1
  test('choosing Sign out from the initials menu ends the session and shows the signed-out notice on sign-in', async ({
    page,
    context,
  }) => {
    const signedInUser = await mockSignedInSession(page, context);
    await page.goto('/files');

    await page.getByRole('button', { name: /open user menu/i }).click();
    const userMenu = page.getByRole('menu');
    await expect(userMenu).toContainText(String(signedInUser.Email));
    await expect(
      userMenu.getByRole('menuitem', { name: 'Sign out' }),
    ).toBeVisible();

    const openMenuScan = await new AxeBuilder({ page })
      .withTags(WCAG_21_AA_TAGS)
      .analyze();
    expect(openMenuScan.violations).toEqual([]);

    await userMenu.getByRole('menuitem', { name: 'Sign out' }).click();

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByText('You have been signed out.')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /open user menu/i }),
    ).toHaveCount(0);

    const signedOutNoticeScan = await new AxeBuilder({ page })
      .withTags(WCAG_21_AA_TAGS)
      .analyze();
    expect(signedOutNoticeScan.violations).toEqual([]);
  });

  // AC-3
  test('pressing Back after signing out returns to the sign-in screen, not the previously viewed screen', async ({
    page,
    context,
  }) => {
    await mockSignedInSession(page, context);
    // Two protected history entries, so Back lands on a protected screen whether
    // sign-out pushes or replaces the history entry.
    await page.goto('/transactions');
    await page.goto('/files');
    await expect(
      page.getByRole('button', { name: /open user menu/i }),
    ).toBeVisible();

    await signOutFromTopBar(page);

    await page.goBack();

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(
      page.getByRole('button', { name: /open user menu/i }),
    ).toHaveCount(0);
  });

  // AC-4
  test('after signing out, opening any screen address leads to the sign-in screen', async ({
    page,
    context,
  }) => {
    await mockSignedInSession(page, context);
    await page.goto('/files');

    await signOutFromTopBar(page);

    for (const protectedAddress of ['/files', '/transactions']) {
      await page.goto(protectedAddress);
      await expect(page).toHaveURL(/\/sign-in/);
      await expect(
        page.getByRole('button', { name: /open user menu/i }),
      ).toHaveCount(0);
    }
  });
});
