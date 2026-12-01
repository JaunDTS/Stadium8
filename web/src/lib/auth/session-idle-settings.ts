import {
  DEFAULT_SESSION_IDLE_SETTINGS,
  type SessionIdleSettings,
} from '@/lib/auth/session-timing';

const WHOLE_NUMBER_PATTERN = /^\d+$/;

/** A positive whole number from a setting, or `undefined` when missing or invalid. */
function positiveWholeNumberFrom(
  rawValue: string | undefined,
): number | undefined {
  const trimmedValue = rawValue?.trim();
  if (!trimmedValue || !WHOLE_NUMBER_PATTERN.test(trimmedValue))
    return undefined;
  const parsedValue = Number(trimmedValue);
  return Number.isSafeInteger(parsedValue) && parsedValue > 0
    ? parsedValue
    : undefined;
}

/**
 * Turns the raw idle settings into usable values (brief note 19). Each missing or
 * invalid value (not a whole number, or zero or less) falls back to its default; if the
 * countdown would then not be shorter than the timeout, both fall back to the defaults.
 */
export function parseSessionIdleSettings(
  rawIdleTimeoutMinutes: string | undefined,
  rawInactivityCountdownSeconds: string | undefined,
): SessionIdleSettings {
  const idleTimeoutMinutes =
    positiveWholeNumberFrom(rawIdleTimeoutMinutes) ??
    DEFAULT_SESSION_IDLE_SETTINGS.idleTimeoutMinutes;
  const inactivityCountdownSeconds =
    positiveWholeNumberFrom(rawInactivityCountdownSeconds) ??
    DEFAULT_SESSION_IDLE_SETTINGS.inactivityCountdownSeconds;

  if (inactivityCountdownSeconds >= idleTimeoutMinutes * 60) {
    return DEFAULT_SESSION_IDLE_SETTINGS;
  }
  return { idleTimeoutMinutes, inactivityCountdownSeconds };
}

/**
 * Reads the idle settings from the server's environment. Call it during a dynamic
 * render (the `(authenticated)` layout is one, through its cookie check) so a restart
 * picks up new values without a rebuild. Server-side only: never `NEXT_PUBLIC_*`.
 */
export function readSessionIdleSettings(): SessionIdleSettings {
  return parseSessionIdleSettings(
    process.env.SESSION_IDLE_TIMEOUT_MINUTES,
    process.env.SESSION_INACTIVITY_COUNTDOWN_SECONDS,
  );
}
