'use client';

import { useCallback, useRef, useState } from 'react';

import { signOut, type SignOutReason } from '@/lib/auth/sign-out';

/**
 * Runs the shared sign-out routine for a control. A second request while one is
 * running is ignored (after success the page is already leaving). When the service
 * doesn't confirm, `signOutFailed` turns true and stays true through a retry, so the
 * error and its "Try again" button don't flicker away while the retry runs.
 */
export function useSignOut() {
  const isSigningOutRef = useRef(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);

  const startSignOut = useCallback(async (reason: SignOutReason = 'user') => {
    if (isSigningOutRef.current) return;
    isSigningOutRef.current = true;
    setIsSigningOut(true);
    try {
      await signOut(reason);
    } catch {
      isSigningOutRef.current = false;
      setIsSigningOut(false);
      setSignOutFailed(true);
    }
  }, []);

  /** Hides the sign-out error once the user has chosen to stay in the app instead. */
  const dismissSignOutFailure = useCallback(() => {
    setSignOutFailed(false);
  }, []);

  return {
    signOut: startSignOut,
    isSigningOut,
    signOutFailed,
    dismissSignOutFailure,
  };
}
