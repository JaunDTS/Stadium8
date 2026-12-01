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
 * - props: `open: boolean`, `onStaySignedIn: () => void`, `onSignOut: () => void`
 * - built on the Shadcn AlertDialog (role="alertdialog", titled by its heading)
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// Import will fail until implemented (TDD red)
import { IdleWarningDialog } from '@/components/session/IdleWarningDialog';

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
});
