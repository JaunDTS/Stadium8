import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { AppFrame } from '@/components/app-shell/AppFrame';
import { SessionTimingGuard } from '@/components/session/SessionTimingGuard';
import { SCREEN_PATHS, SESSION_COOKIE_NAME } from '@/lib/auth/signed-in-user';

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
  const cookieStore = await cookies();
  if (!cookieStore.has(SESSION_COOKIE_NAME)) {
    redirect(SCREEN_PATHS.signIn);
  }

  return (
    <>
      <AppFrame>{children}</AppFrame>
      <SessionTimingGuard />
    </>
  );
}
