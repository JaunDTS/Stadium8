'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { SignOutFailedAlert } from '@/components/app-shell/SignOutFailedAlert';
import { useSignOut } from '@/components/app-shell/useSignOut';
import { IdleWarningDialog } from '@/components/session/IdleWarningDialog';
import { useToast } from '@/contexts/ToastContext';
import {
  DEFAULT_SESSION_IDLE_SETTINGS,
  SESSION_TIMING_CHECK_INTERVAL_MS,
  type SessionIdleSettings,
  readStoredSignInTime,
  sessionTimingStateAt,
  signInTimeOrNow,
  USER_ACTIVITY_EVENTS,
} from '@/lib/auth/session-timing';
import type { SignOutReason } from '@/lib/auth/sign-out';

/** After an automatic sign-out the service didn't confirm, wait this long before asking again. */
const AUTOMATIC_SIGN_OUT_RETRY_MS = 10 * 1000;

const STILL_SIGNED_IN_MESSAGE = 'You are still signed in.';

interface SessionTimingGuardProps {
  /** The idle timeout and warning countdown; defaults to 15 minutes and 60 seconds. */
  idleSettings?: SessionIdleSettings;
}

/**
 * Enforces the session time limits in the browser (BR8, BR9). This tab's idle clock
 * restarts on pointer, keyboard, scroll and touch input; the warning opens one countdown
 * before the idle timeout, and while it is open only its own buttons count. At the idle
 * timeout, or 8 hours after sign-in whatever the user is doing, the shared sign-out
 * routine runs.
 */
export function SessionTimingGuard({
  idleSettings = DEFAULT_SESSION_IDLE_SETTINGS,
}: SessionTimingGuardProps) {
  const { showToast } = useToast();
  const { signOut, isSigningOut, signOutFailed, dismissSignOutFailure } =
    useSignOut();
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [signOutReason, setSignOutReason] = useState<SignOutReason>('user');
  const isWarningOpenRef = useRef(false);
  const lastActivityAtRef = useRef<number | null>(null);
  const lastAutomaticSignOutAtRef = useRef<number | null>(null);
  const tabSignedInAtRef = useRef<number | null>(null);

  const showWarning = (shouldShow: boolean) => {
    isWarningOpenRef.current = shouldShow;
    setIsWarningOpen(shouldShow);
  };

  const signOutFor = (reason: SignOutReason) => {
    setSignOutReason(reason);
    void signOut(reason);
  };

  const checkSessionTiming = useEffectEvent(() => {
    const now = Date.now();

    // Read on every check: signing in again in another tab starts a new 8-hour window.
    // With nothing stored (storage blocked, or another tab signed out and forgot it),
    // keep this tab's last known sign-in time rather than starting a fresh window.
    const storedSignedInAt = readStoredSignInTime();
    if (storedSignedInAt !== undefined) {
      tabSignedInAtRef.current = storedSignedInAt;
    }
    const timingState = sessionTimingStateAt(
      now,
      tabSignedInAtRef.current ?? now,
      lastActivityAtRef.current ?? now,
      idleSettings,
    );

    if (timingState.status === 'expired') {
      const lastAttemptAt = lastAutomaticSignOutAtRef.current;
      if (
        lastAttemptAt !== null &&
        now - lastAttemptAt < AUTOMATIC_SIGN_OUT_RETRY_MS
      ) {
        return;
      }
      lastAutomaticSignOutAtRef.current = now;
      signOutFor(timingState.reason);
      return;
    }

    if (timingState.status === 'idle-warning' && !isWarningOpenRef.current) {
      showWarning(true);
    }
  });

  useEffect(() => {
    // Opening a signed-in screen is itself activity.
    lastActivityAtRef.current = Date.now();
    tabSignedInAtRef.current = signInTimeOrNow();
    const recordActivity = () => {
      if (isWarningOpenRef.current) return;
      lastActivityAtRef.current = Date.now();
    };
    const listenerOptions = { capture: true, passive: true };
    for (const eventType of USER_ACTIVITY_EVENTS) {
      document.addEventListener(eventType, recordActivity, listenerOptions);
    }

    const intervalId = window.setInterval(
      checkSessionTiming,
      SESSION_TIMING_CHECK_INTERVAL_MS,
    );

    return () => {
      window.clearInterval(intervalId);
      for (const eventType of USER_ACTIVITY_EVENTS) {
        document.removeEventListener(
          eventType,
          recordActivity,
          listenerOptions,
        );
      }
    };
  }, []);

  const staySignedIn = () => {
    lastActivityAtRef.current = Date.now();
    showWarning(false);
    // A sign-out that failed while the warning was open no longer applies: the user
    // chose to stay, so don't leave a "couldn't sign you out" error offering to retry it.
    dismissSignOutFailure();
    showToast({ variant: 'success', title: STILL_SIGNED_IN_MESSAGE });
  };

  return (
    <>
      <IdleWarningDialog
        open={isWarningOpen}
        countdownSeconds={idleSettings.inactivityCountdownSeconds}
        onStaySignedIn={staySignedIn}
        onSignOut={() => signOutFor('user')}
        onRetrySignOut={() => signOutFor(signOutReason)}
        isSigningOut={isSigningOut}
        signOutFailed={signOutFailed}
      />
      {signOutFailed && !isWarningOpen && (
        <SignOutFailedAlert
          onRetry={() => signOutFor(signOutReason)}
          className="bg-background fixed bottom-6 left-1/2 z-50 w-80 -translate-x-1/2 shadow-lg"
        />
      )}
    </>
  );
}
