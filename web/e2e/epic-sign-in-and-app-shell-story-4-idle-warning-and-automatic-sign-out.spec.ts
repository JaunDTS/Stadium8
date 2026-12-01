/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() on the same-origin auth paths
 *   (/v1/auth/login, /v1/auth/userinfo, /v1/auth/logout). No MSW runtime layer exists.
 * - Implementation pattern this assumes:
 *   - The sign-in form, the userinfo read and every sign-out (idle dialog "Sign out",
 *     60-second idle expiry, 8-hour limit) call the auth service from the browser
 *     through the same-origin /v1/auth/* rewrite, because page.route() cannot intercept
 *     Node-side fetches (Server Actions, server components, route handlers).
 *   - The (authenticated) layout's server-side gate passes on the presence of the
 *     `session` cookie set by the mocked login response (Set-Cookie on the login 200),
 *     and the logout 200 clears it (Set-Cookie with Max-Age=0). A server-side userinfo
 *     call from the layout would reach the real backend and is not interceptable here.
 *   - The session-timing guard reads time through the browser's Date / timers, so
 *     page.clock drives the real 14-minute warning, 60-second countdown and 8-hour
 *     limit — no shortened durations or test-only hooks in production code.
 *   - User activity is recorded from pointer and keyboard input on the page.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic sign-in-and-app-shell, Story 4: Idle warning and automatic sign-out.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
// Mock identity for form-fill only — the login call is intercepted below.
import { fileImporterUser } from './fixtures/credentials';
// Shared project-wide mock data — relative imports, not @/.
import { userInfoFor } from '../src/mocks/data/identity';
import { FILE_IMPORTER_ROLE_NAME } from '../src/mocks/data/role';
import { createDefaultResponse } from '../src/mocks/data/default-response';

import type { Locator, Page } from '@playwright/test';

const IDLE_WARNING_TITLE = "You'll be signed out in 60 seconds";
const INACTIVITY_NOTICE = 'You were signed out because you were inactive.';
const EIGHT_HOUR_LIMIT_NOTICE =
  'You were signed out because your session reached its 8-hour limit.';
const STILL_SIGNED_IN_TOAST = 'You are still signed in.';

const fileImporter = userInfoFor(FILE_IMPORTER_ROLE_NAME);

/**
 * Mock the auth service at the browser boundary. Stateful so a signed-out browser gets
 * the 401 the real service would return: login → 200 + session cookie, userinfo → the
 * File Importer's userinfo while signed in (401 after), logout → 200 + cookie clear.
 */
async function mockAuthService(page: Page): Promise<void> {
  let isSignedIn = false;

  await page.route('**/v1/auth/login', (route) => {
    isSignedIn = true;
    return route.fulfill({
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
    isSignedIn
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(fileImporter),
        })
      : route.fulfill({ status: 401 }),
  );
  await page.route('**/v1/auth/logout', (route) => {
    isSignedIn = false;
    return route.fulfill({
      status: 200,
      headers: {
        'set-cookie': 'session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0',
      },
      contentType: 'application/json',
      body: JSON.stringify(
        createDefaultResponse({ Messages: ['Logout successful'] }),
      ),
    });
  });
}

/** Sign in through the real sign-in screen and wait until the Files frame has settled. */
async function signInAsFileImporter(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Username').fill(fileImporterUser.username);
  await page
    .getByLabel('Password', { exact: true })
    .fill(fileImporterUser.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/files(\?.*)?$/);
  // The timing guard starts once the frame has hydrated; let it settle before moving the clock.
  await page.waitForLoadState('networkidle');
}

/** Pointer and keyboard input — the activity the idle clock listens for. */
async function simulateActivity(page: Page, step: number): Promise<void> {
  const offset = (step % 2) * 40;
  await page.mouse.move(400 + offset, 400 + offset);
  await page.keyboard.press('Shift');
}

function idleWarning(page: Page): Locator {
  return page.getByRole('alertdialog', { name: IDLE_WARNING_TITLE });
}

function signInScreenHeading(page: Page): Locator {
  return page.getByRole('heading', { name: 'Sign in', exact: true });
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic sign-in-and-app-shell, Story 4: Idle warning and automatic sign-out', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.clock.install();
    await mockAuthService(page);
    await signInAsFileImporter(page);
  });

  // AC-2
  test('the warning appears after 14 minutes without activity, and activity before then holds it off', async ({
    page,
  }) => {
    const warning = idleWarning(page);

    await page.clock.fastForward('13:00');
    await simulateActivity(page, 1);
    await page.clock.fastForward('13:00');
    await page.clock.runFor(2000);
    await expect(warning).toBeHidden();

    await page.clock.fastForward('01:05');
    await expect(warning).toBeVisible();
    await expect(
      warning.getByRole('button', { name: 'Stay signed in' }),
    ).toBeFocused();

    // Accessibility — the open-dialog state this story introduces.
    await expectNoAccessibilityViolations(page);
  });

  // AC-3
  test('"Stay signed in" closes the warning, confirms with a toast and restarts the idle clock', async ({
    page,
  }) => {
    const warning = idleWarning(page);

    await page.clock.fastForward('14:05');
    await expect(warning).toBeVisible();
    await warning.getByRole('button', { name: 'Stay signed in' }).click();

    await expect(warning).toBeHidden();
    await expect(
      page.getByText(STILL_SIGNED_IN_TOAST, { exact: true }),
    ).toBeVisible();

    await page.clock.fastForward('13:00');
    await page.clock.runFor(2000);
    await expect(warning).toBeHidden();
    await expect(page).toHaveURL(/\/files(\?.*)?$/);

    await page.clock.fastForward('01:05');
    await expect(warning).toBeVisible();
  });

  // AC-4
  test('"Sign out" in the warning signs the user out and lands them on the sign-in screen', async ({
    page,
  }) => {
    const warning = idleWarning(page);

    await page.clock.fastForward('14:05');
    await expect(warning).toBeVisible();

    const logoutRequest = page.waitForRequest(
      (request) =>
        request.method() === 'POST' &&
        new URL(request.url()).pathname === '/v1/auth/logout',
    );
    await warning.getByRole('button', { name: 'Sign out' }).click();
    await logoutRequest;

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(signInScreenHeading(page)).toBeVisible();
  });

  // AC-5
  test('no response for 60 seconds after the warning signs the user out for inactivity', async ({
    page,
  }) => {
    const warning = idleWarning(page);

    await page.clock.fastForward('14:05');
    await expect(warning).toBeVisible();

    // runFor ticks through every countdown interval for the full warning window.
    await page.clock.runFor('01:01');

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(signInScreenHeading(page)).toBeVisible();
    await expect(
      page.getByText(INACTIVITY_NOTICE, { exact: true }),
    ).toBeVisible();

    // Accessibility — the sign-in screen's inactivity-notice state this story introduces.
    await expectNoAccessibilityViolations(page);
  });

  // AC-6
  test('8 hours after sign-in the user is signed out despite activity and an earlier "Stay signed in"', async ({
    page,
  }) => {
    test.slow(); // ~46 simulated ten-minute activity steps across the 8-hour window
    const warning = idleWarning(page);

    await page.clock.fastForward('14:05');
    await expect(warning).toBeVisible();
    await warning.getByRole('button', { name: 'Stay signed in' }).click();
    await expect(warning).toBeHidden();

    // Stay active every 10 minutes (never reaching the 14-minute idle mark) up to 7h54m.
    const minutesJustBeforeLimit = 7 * 60 + 54;
    for (
      let minutesSinceSignIn = 14;
      minutesSinceSignIn < minutesJustBeforeLimit;
      minutesSinceSignIn += 10
    ) {
      await page.clock.fastForward('10:00');
      await simulateActivity(page, minutesSinceSignIn);
    }
    await expect(page).toHaveURL(/\/files(\?.*)?$/);
    await expect(warning).toBeHidden();

    // Cross the 8-hour mark while still active.
    await page.clock.fastForward('10:00');

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(
      page.getByText(EIGHT_HOUR_LIMIT_NOTICE, { exact: true }),
    ).toBeVisible();
  });
});
