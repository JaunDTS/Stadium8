import { logoutUser } from '@/lib/api/endpoints';
import { statusCodeOf } from '@/lib/api/error-messages';
import { forgetSignInTime } from '@/lib/auth/session-timing';
import { SCREEN_PATHS } from '@/lib/auth/signed-in-user';

/** The sign-in screen's query parameter that says why the user was signed out. */
export const SIGN_OUT_REASON_PARAM = 'signedOut';

/** The notice the sign-in screen shows for each way of being signed out. */
const SIGN_OUT_NOTICES = {
  user: 'You have been signed out.',
  inactive: 'You were signed out because you were inactive.',
  'time-limit':
    'You were signed out because your session reached its 8-hour limit.',
  'session-ended': 'Your session has ended. Please sign in again.',
} as const;

export type SignOutReason = keyof typeof SIGN_OUT_NOTICES;

const isSignOutReason = (value: string): value is SignOutReason =>
  Object.hasOwn(SIGN_OUT_NOTICES, value);

/** The sign-in screen's notice for a `signedOut` parameter value, or `undefined` when there is none. */
export function signOutNoticeFor(
  reasonParam: string | null,
): string | undefined {
  return reasonParam && isSignOutReason(reasonParam)
    ? SIGN_OUT_NOTICES[reasonParam]
    : undefined;
}

/** The sign-in screen's address, carrying why the user was signed out. */
export function signedOutPathFor(reason: SignOutReason): string {
  const query = new URLSearchParams({ [SIGN_OUT_REASON_PARAM]: reason });
  return `${SCREEN_PATHS.signIn}?${query.toString()}`;
}

/**
 * Asks the sign-in service to end the session and waits for its answer (BR7).
 * Resolves once the session is over; a 401 means the service holds no live session,
 * so the user is already signed out. Any other failure rejects, and the caller keeps
 * the user in the app.
 */
export async function endSession(): Promise<void> {
  try {
    await logoutUser();
  } catch (error) {
    if (statusCodeOf(error) === 401) return;
    throw error;
  }
}

/**
 * Leaves the app for the sign-in screen with a full page load, replacing the current
 * history entry. No signed-in page or in-memory data survives, and a later Back
 * re-requests the protected page, so the session is checked again.
 */
export function leaveAppForSignIn(reason: SignOutReason): void {
  window.location.replace(signedOutPathFor(reason));
}

/** The one sign-out routine: end the session, then leave for sign-in. Rejects, without leaving, when the session couldn't be ended. */
export async function signOut(reason: SignOutReason): Promise<void> {
  await endSession();
  forgetSignInTime();
  leaveAppForSignIn(reason);
}

/** Whether a failed data call means the session is already over (the back-end answered 401). */
export function isSessionEndedError(error: unknown): boolean {
  return statusCodeOf(error) === 401;
}

/**
 * Leaves for sign-in after a data call answered 401. The session is already over, so
 * there is nothing to end: forget the sign-in time and go.
 */
export function leaveAppBecauseSessionEnded(): void {
  forgetSignInTime();
  leaveAppForSignIn('session-ended');
}
