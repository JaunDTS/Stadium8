import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { SCREEN_PATHS, SESSION_COOKIE_NAME } from '@/lib/auth/signed-in-user';

/**
 * Server-side session gate for signed-in screens. It checks only that the browser
 * holds the HttpOnly `session` cookie and never reads its value. Whether the session
 * is still live is confirmed in the browser through the same-origin userinfo call
 * (AppFrame), so end-to-end tests can stand in for the sign-in service.
 */
export async function requireSession(): Promise<void> {
  const cookieStore = await cookies();
  if (!cookieStore.has(SESSION_COOKIE_NAME)) {
    redirect(SCREEN_PATHS.signIn);
  }
}
