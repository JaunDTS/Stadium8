const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/** Idle time after which the session ends (R10). */
export const IDLE_SIGN_OUT_AFTER_MS = 15 * MINUTE_MS;

/** How long before the idle sign-out the warning appears (R11). */
export const IDLE_WARNING_LEAD_MS = 60 * 1000;

/** Idle time after which the "You'll be signed out in 60 seconds" warning appears (BR8). */
export const IDLE_WARNING_AFTER_MS =
  IDLE_SIGN_OUT_AFTER_MS - IDLE_WARNING_LEAD_MS;

/** Time after sign-in at which the session ends whatever the user is doing (R12, BR9). */
export const ABSOLUTE_SIGN_OUT_AFTER_MS = 8 * HOUR_MS;

/** How often the browser re-checks the session clocks. */
export const SESSION_TIMING_CHECK_INTERVAL_MS = 1000;

/** The input that counts as the user being active (brief note 8). */
export const USER_ACTIVITY_EVENTS = [
  'pointerdown',
  'pointermove',
  'keydown',
  'wheel',
  'scroll',
  'touchstart',
] as const;

/**
 * Shared by every tab, so a tab opened later still ends at the same 8-hour mark.
 * It holds a time only, never anything from the session cookie.
 */
const SIGNED_IN_AT_STORAGE_KEY = 'transaction-management.signed-in-at';

function readStoredSignInTime(): number | undefined {
  try {
    const storedValue = window.localStorage.getItem(SIGNED_IN_AT_STORAGE_KEY);
    const signedInAt = Number(storedValue);
    return storedValue && Number.isFinite(signedInAt) ? signedInAt : undefined;
  } catch {
    // Storage can be unavailable (e.g. blocked by browser settings); fall back to in-memory timing.
    return undefined;
  }
}

function storeSignInTime(signedInAt: number): void {
  try {
    window.localStorage.setItem(SIGNED_IN_AT_STORAGE_KEY, String(signedInAt));
  } catch {
    // Storage unavailable: the absolute limit then counts from when this tab first saw the session.
  }
}

/** Remembers that the user has just signed in; the 8-hour limit counts from now. */
export function recordSignInTime(): void {
  storeSignInTime(Date.now());
}

/**
 * When the current session began. With no record (storage cleared or blocked), the
 * session is treated as starting now and that time is remembered for other tabs.
 */
export function signInTimeOrNow(): number {
  const storedSignInTime = readStoredSignInTime();
  if (storedSignInTime !== undefined) return storedSignInTime;
  const now = Date.now();
  storeSignInTime(now);
  return now;
}

/** Forgets the sign-in time once the session has ended. */
export function forgetSignInTime(): void {
  try {
    window.localStorage.removeItem(SIGNED_IN_AT_STORAGE_KEY);
  } catch {
    // Nothing stored that can be reached; nothing to forget.
  }
}

export type SessionTimingState =
  | { status: 'active' }
  | { status: 'idle-warning' }
  | { status: 'expired'; reason: 'inactive' | 'time-limit' };

/** Where the session stands, given when it began and when the user was last active. */
export function sessionTimingStateAt(
  now: number,
  signedInAt: number,
  lastActivityAt: number,
): SessionTimingState {
  if (now - signedInAt >= ABSOLUTE_SIGN_OUT_AFTER_MS) {
    return { status: 'expired', reason: 'time-limit' };
  }
  const idleFor = now - lastActivityAt;
  if (idleFor >= IDLE_SIGN_OUT_AFTER_MS) {
    return { status: 'expired', reason: 'inactive' };
  }
  if (idleFor >= IDLE_WARNING_AFTER_MS) return { status: 'idle-warning' };
  return { status: 'active' };
}
