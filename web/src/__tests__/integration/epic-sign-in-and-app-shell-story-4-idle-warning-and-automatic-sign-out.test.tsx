/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/layout.tsx
 *
 * Tests for the Idle sign-out warning dialog (Epic sign-in-and-app-shell, Story 4).
 *
 * The (authenticated) layout mounts a session-timing guard that opens this dialog after
 * 14 idle minutes. The timing flow itself (14-minute warning, 60-second sign-out, 8-hour
 * limit) is covered by the Playwright spec with page.clock; this file covers only the
 * dialog's rendered content and focus behaviour.
 *
 * Component contract this test assumes:
 * - `IdleWarningDialog` exported from `@/components/session/IdleWarningDialog`
 * - props: `open: boolean`, `onStaySignedIn: () => void`, `onSignOut: () => void`,
 *   optional `countdownSeconds: number` (default 60)
 * - built on the Shadcn AlertDialog (role="alertdialog", titled by its heading)
 *
 * The idle timeout and countdown are server settings (brief note 19). Their parsing and
 * the idle-vs-warning decision for non-default values are pure functions, tested here
 * with explicit inputs and no timers (testing-policy § Time-dependent behaviour).
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { IdleWarningDialog } from '@/components/session/IdleWarningDialog';
import { parseSessionIdleSettings } from '@/lib/auth/session-idle-settings';
import { sessionTimingStateAt } from '@/lib/auth/session-timing';

const WARNING_TITLE = "You'll be signed out in 60 seconds";
const WARNING_BODY =
  "You've been inactive for a while. Stay signed in to keep working.";

describe('Idle sign-out warning dialog', () => {
  // AC-1
  it('shows the warning copy and both actions, focuses "Stay signed in" and keeps focus inside the dialog', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Control behind the dialog</button>
        <IdleWarningDialog open onStaySignedIn={vi.fn()} onSignOut={vi.fn()} />
      </>,
    );

    const dialog = await screen.findByRole('alertdialog', {
      name: WARNING_TITLE,
    });
    expect(within(dialog).getByText(WARNING_BODY)).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Sign out' }),
    ).toBeInTheDocument();
    const staySignedInButton = within(dialog).getByRole('button', {
      name: 'Stay signed in',
    });

    await waitFor(() => {
      expect(staySignedInButton).toHaveFocus();
    });

    await user.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  // AC-1
  it.each([
    [30, "You'll be signed out in 30 seconds"],
    [90, "You'll be signed out in 1 minute 30 seconds"],
    [120, "You'll be signed out in 2 minutes"],
  ])(
    'with a %i-second countdown setting, the title reads "%s"',
    async (countdownSeconds, expectedTitle) => {
      render(
        <IdleWarningDialog
          open
          countdownSeconds={countdownSeconds}
          onStaySignedIn={vi.fn()}
          onSignOut={vi.fn()}
        />,
      );

      expect(
        await screen.findByRole('alertdialog', { name: expectedTitle }),
      ).toBeInTheDocument();
    },
  );
});

describe('Idle timing settings', () => {
  const MINUTE_MS = 60 * 1000;

  // AC-2, AC-5
  it('uses valid settings and falls back to 15 minutes / 60 seconds when a value is missing or invalid', () => {
    expect(parseSessionIdleSettings('5', '30')).toEqual({
      idleTimeoutMinutes: 5,
      inactivityCountdownSeconds: 30,
    });
    expect(parseSessionIdleSettings(undefined, undefined)).toEqual({
      idleTimeoutMinutes: 15,
      inactivityCountdownSeconds: 60,
    });
    expect(parseSessionIdleSettings('ten', '0')).toEqual({
      idleTimeoutMinutes: 15,
      inactivityCountdownSeconds: 60,
    });
    expect(parseSessionIdleSettings('-5', '45')).toEqual({
      idleTimeoutMinutes: 15,
      inactivityCountdownSeconds: 45,
    });
  });

  // AC-2, AC-5
  it('falls back to both defaults when the countdown is not shorter than the timeout', () => {
    expect(parseSessionIdleSettings('2', '120')).toEqual({
      idleTimeoutMinutes: 15,
      inactivityCountdownSeconds: 60,
    });
  });

  // AC-2, AC-5
  it('opens the warning one countdown before the configured timeout, then signs out at the timeout', () => {
    const idleSettings = {
      idleTimeoutMinutes: 5,
      inactivityCountdownSeconds: 30,
    };
    const signedInAt = 0;
    const lastActivityAt = 0;
    const stateAfter = (idleMs: number) =>
      sessionTimingStateAt(idleMs, signedInAt, lastActivityAt, idleSettings);

    expect(stateAfter(4 * MINUTE_MS + 29_000)).toEqual({ status: 'active' });
    expect(stateAfter(4 * MINUTE_MS + 30_000)).toEqual({
      status: 'idle-warning',
    });
    expect(stateAfter(5 * MINUTE_MS)).toEqual({
      status: 'expired',
      reason: 'inactive',
    });
  });
});
