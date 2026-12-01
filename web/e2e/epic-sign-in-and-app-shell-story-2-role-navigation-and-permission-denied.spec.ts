/**
 * Story Metadata:
 * - Route: /transactions
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend
 *   (see testing-policy.md § "Playwright runs against mocks, never live").
 *   Intercept via: page.route() (data source is existing-api; no MSW runtime layer).
 *   - `GET **\/v1/auth/userinfo` → 200 with `userInfoFor(role)` from the shared
 *     identity source (`web/src/mocks/data/identity.ts`).
 *   - `**\/transactions-api/**` (the same-origin TransactionManagement proxy) → aborted.
 *     This story asserts navigation and access only, never screen data.
 * - Implementation pattern this assumes:
 *   - The signed-in user (userinfo) is read FROM THE BROWSER through the same-origin
 *     `/v1/auth/userinfo` route (a client-side fetch), because page.route() cannot
 *     intercept fetches made by the Next.js server (server components, route handlers,
 *     Server Actions). A server-side gate may check that the `session` cookie is
 *     present, but must not call the auth service from the server.
 *   - A signed-in session is faked by adding an HttpOnly `session` cookie to the
 *     browser context; app code never reads its value.
 *   - The side nav is the `navigation` landmark labelled "Main"; the current item
 *     carries `aria-current="page"`.
 *   - Screen addresses: Files /files, Transactions /transactions,
 *     Transaction records /transaction-records, File log /file-log.
 *   - A disallowed address keeps its URL and renders the Permission denied panel in
 *     the frame. Its action is a link: "Go to Files" (File Importer → /files) or
 *     "Go to Transactions" (Approver → /transactions).
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic sign-in-and-app-shell, Story 2: Role-specific navigation and
 * the permission-denied screen.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import type { Page } from '@playwright/test';

// Shared identity source — relative import, not @/.
import { userInfoFor } from '../src/mocks/data/identity';
import {
  APPROVER_ROLE_NAME,
  FILE_IMPORTER_ROLE_NAME,
} from '../src/mocks/data/role';

// NFR-base-1: WCAG 2.1 Level AA.
const WCAG_21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/**
 * Fake a signed-in session for `roleName`: a mock HttpOnly `session` cookie plus the
 * role's userinfo from the shared identity source. Re-callable to switch roles.
 */
async function signInAs(page: Page, roleName: string): Promise<void> {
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
  await page.unroute('**/v1/auth/userinfo');
  await page.route('**/v1/auth/userinfo', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(userInfoFor(roleName)),
    }),
  );
}

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_21_AA_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test.describe('Epic sign-in-and-app-shell, Story 2: Role-specific navigation and permission denied', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.route('**/transactions-api/**', (route) => route.abort());
  });

  // AC-3
  test('choosing a nav item opens that screen and moves the current-page marker to it', async ({
    page,
  }) => {
    await signInAs(page, APPROVER_ROLE_NAME);
    await page.goto('/transactions');

    const sideNav = page.getByRole('navigation', { name: 'Main' });
    const transactionsLink = sideNav.getByRole('link', {
      name: /^Transactions/,
    });
    const transactionRecordsLink = sideNav.getByRole('link', {
      name: 'Transaction records',
      exact: true,
    });

    await expect(transactionsLink).toHaveAttribute('aria-current', 'page');
    await expect(transactionRecordsLink).not.toHaveAttribute(
      'aria-current',
      'page',
    );
    await expectNoAccessibilityViolations(page);

    await transactionRecordsLink.click();

    await expect(page).toHaveURL(/\/transaction-records$/);
    await expect(transactionRecordsLink).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(transactionsLink).not.toHaveAttribute('aria-current', 'page');
  });

  // AC-5
  test("a disallowed screen address shows the Permission denied panel inside the frame, never the screen's content", async ({
    page,
  }) => {
    const sideNav = page.getByRole('navigation', { name: 'Main' });

    await signInAs(page, FILE_IMPORTER_ROLE_NAME);
    await page.goto('/transactions');

    await expect(page).toHaveURL(/\/transactions$/);
    await expect(
      page.getByRole('heading', {
        name: /^You don['’]t have access to Transactions$/,
      }),
    ).toBeVisible();
    await expect(
      sideNav.getByRole('link', { name: 'Files', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Transactions', exact: true }),
    ).toHaveCount(0);
    await expectNoAccessibilityViolations(page);

    await signInAs(page, APPROVER_ROLE_NAME);
    await page.goto('/files');

    await expect(page).toHaveURL(/\/files$/);
    await expect(
      page.getByRole('heading', {
        name: /^You don['’]t have access to Files$/,
      }),
    ).toBeVisible();
    await expect(
      sideNav.getByRole('link', { name: /^Transactions/ }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Files', exact: true }),
    ).toHaveCount(0);
  });

  // AC-6
  test('the Permission denied button takes the user to their own first screen', async ({
    page,
  }) => {
    const sideNav = page.getByRole('navigation', { name: 'Main' });

    await signInAs(page, FILE_IMPORTER_ROLE_NAME);
    await page.goto('/transactions');
    await page.getByRole('link', { name: 'Go to Files', exact: true }).click();

    await expect(page).toHaveURL(/\/files$/);
    await expect(
      sideNav.getByRole('link', { name: 'Files', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      page.getByRole('heading', { name: /You don['’]t have access/ }),
    ).toHaveCount(0);

    await signInAs(page, APPROVER_ROLE_NAME);
    await page.goto('/files');
    await page
      .getByRole('link', { name: 'Go to Transactions', exact: true })
      .click();

    await expect(page).toHaveURL(/\/transactions$/);
    await expect(
      sideNav.getByRole('link', { name: /^Transactions/ }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      page.getByRole('heading', { name: /You don['’]t have access/ }),
    ).toHaveCount(0);
  });
});
