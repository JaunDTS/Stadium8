import { AppFrame } from '@/components/app-shell/AppFrame';
import { SessionTimingGuard } from '@/components/session/SessionTimingGuard';
import { requireSession } from '@/lib/auth/require-session';
import { readSessionIdleSettings } from '@/lib/auth/session-idle-settings';

/**
 * Server gate for every signed-in screen. It only checks that the browser holds a
 * `session` cookie (never its value); AppFrame then confirms the session is live
 * through the same-origin userinfo call before showing the screen, and the timing
 * guard ends the session after the idle and 8-hour limits.
 */
export default async function AuthenticatedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireSession();
  // Read per request (the cookie check makes this render dynamic), so a restart
  // with new idle settings takes effect without a rebuild.
  const idleSettings = readSessionIdleSettings();

  return (
    <>
      <AppFrame>{children}</AppFrame>
      <SessionTimingGuard idleSettings={idleSettings} />
    </>
  );
}
