'use client';

import { useEffect, useState } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

/** R6: no indicator for a load shorter than this. */
export const LOADING_PLACEHOLDER_DELAY_MS = 300;
/** R6: a still-loading message joins the skeleton beyond this. */
export const STILL_LOADING_AFTER_MS = 3_000;

type LoadingStage = 'hidden' | 'placeholder' | 'still-loading';

interface TimedLoadingPlaceholderProps {
  /** Names the busy skeleton, e.g. "Loading transactions". */
  label: string;
  /** Shown beyond 3 seconds, e.g. "Still loading transactions…". */
  stillLoadingText: string;
  rowCount?: number;
}

/**
 * A list's loading state (requirements §6.4.5): nothing for the first 300 ms, then a
 * pulsing skeleton marked `aria-busy`, then also a still-loading message after 3 s.
 * Mount it while loading only, so every new load starts the timings again.
 */
export function TimedLoadingPlaceholder({
  label,
  stillLoadingText,
  rowCount = 8,
}: TimedLoadingPlaceholderProps) {
  const [stage, setStage] = useState<LoadingStage>('hidden');

  useEffect(() => {
    const placeholderTimer = setTimeout(
      () => setStage('placeholder'),
      LOADING_PLACEHOLDER_DELAY_MS,
    );
    const stillLoadingTimer = setTimeout(
      () => setStage('still-loading'),
      STILL_LOADING_AFTER_MS,
    );
    return () => {
      clearTimeout(placeholderTimer);
      clearTimeout(stillLoadingTimer);
    };
  }, []);

  return (
    <div className="space-y-3">
      {stage !== 'hidden' && (
        <div
          role="status"
          aria-label={label}
          aria-busy="true"
          className="space-y-2 rounded-md border p-3"
        >
          {Array.from({ length: rowCount }, (_unused, rowIndex) => (
            <Skeleton key={rowIndex} className="h-8 w-full" />
          ))}
        </div>
      )}
      {/* Present from the start so the message is announced when it arrives. */}
      <p aria-live="polite" className="text-muted-foreground">
        {stage === 'still-loading' ? stillLoadingText : ''}
      </p>
    </div>
  );
}
