'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

/** "Every few seconds": how often a file that is still validating is checked again. */
export const VALIDATION_RECHECK_INTERVAL_MS = 5_000;

interface RecheckOptions {
  /** Also run `recheck` once when `isActive` turns false, to pick up the final result. */
  recheckWhenDone?: boolean;
  intervalMs?: number;
}

/**
 * Runs `recheck` every few seconds while `isActive` is true and stops as soon as it
 * turns false or the component unmounts (e.g. the file is closed or another is chosen).
 */
export function useRecheckWhile(
  isActive: boolean,
  recheck: () => void,
  {
    recheckWhenDone = false,
    intervalMs = VALIDATION_RECHECK_INTERVAL_MS,
  }: RecheckOptions = {},
) {
  const runRecheck = useEffectEvent(recheck);
  const wasActive = useRef(isActive);

  useEffect(() => {
    const justFinished = wasActive.current && !isActive;
    wasActive.current = isActive;
    if (justFinished && recheckWhenDone) runRecheck();
    if (!isActive) return;

    const recheckTimer = setInterval(() => runRecheck(), intervalMs);
    return () => clearInterval(recheckTimer);
  }, [isActive, intervalMs, recheckWhenDone]);
}
