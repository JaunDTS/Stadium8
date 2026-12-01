const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * The idle limits (R10, R11, BR8; brief note 19). The server reads them from
 * `SESSION_IDLE_TIMEOUT_MINUTES` / `SESSION_INACTIVITY_COUNTDOWN_SECONDS` and hands
 * them to the browser; the warning opens `inactivityCountdownSeconds` before the timeout.
 */
export interface SessionIdleSettings {
  /** Minutes with no activity before automatic sign-out. */
  idleTimeoutMinutes: number;
  /** How long the warning counts down before the idle sign-out. */
  inactivityCountdownSeconds: number;
}

export const DEFAULT_SESSION_IDLE_SETTINGS: SessionIdleSettings = {
  idleTimeoutMinutes: 15,
  inactivityCountdownSeconds: 60,
};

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

/** The sign-in time shared by every tab, or `undefined` when none is stored or storage is unavailable. */
export function readStoredSignInTime(): number | undefined {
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
  idleSettings: SessionIdleSettings = DEFAULT_SESSION_IDLE_SETTINGS,
): SessionTimingState {
  if (now - signedInAt >= ABSOLUTE_SIGN_OUT_AFTER_MS) {
    return { status: 'expired', reason: 'time-limit' };
  }
  const idleSignOutAfterMs = idleSettings.idleTimeoutMinutes * MINUTE_MS;
  const idleWarningAfterMs =
    idleSignOutAfterMs - idleSettings.inactivityCountdownSeconds * SECOND_MS;
  const idleFor = now - lastActivityAt;
  if (idleFor >= idleSignOutAfterMs) {
    return { status: 'expired', reason: 'inactive' };
  }
  if (idleFor >= idleWarningAfterMs) return { status: 'idle-warning' };
  return { status: 'active' };
}
