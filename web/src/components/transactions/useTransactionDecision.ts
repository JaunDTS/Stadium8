'use client';

import { useCallback, useRef, useState } from 'react';

import { useAwaitingDecisionCount } from '@/components/app-shell/AwaitingDecisionCountContext';
import { useToast } from '@/contexts/ToastContext';
import { leaveAppBecauseSessionEnded } from '@/lib/auth/sign-out';
import {
  decideEachTransaction,
  decisionResultsTitle,
  type DecideOneTransaction,
  type DecisionFailure,
  type DecisionKind,
  type DecisionTarget,
} from '@/lib/transactions/transaction-decisions';

export interface DecisionResults {
  kind: DecisionKind;
  title: string;
  failures: DecisionFailure[];
}

interface UseTransactionDecisionOptions {
  /** Runs once every transaction has had its answer (not when the session ended). */
  onFinished: () => void;
}

/**
 * Runs an approve or reject decision over a set of transactions and reports it: the
 * results (for the inline alert) and a matching toast. A toast for a partly failed
 * decision stays until dismissed; a fully successful one auto-dismisses. The navigation's
 * awaiting-decision count is reloaded after every run. A 401 sends the user to sign-in.
 */
export function useTransactionDecision({
  onFinished,
}: UseTransactionDecisionOptions) {
  const { showToast } = useToast();
  const { refresh: refreshAwaitingDecisionCount } = useAwaitingDecisionCount();
  const [isApplying, setIsApplying] = useState(false);
  const [results, setResults] = useState<DecisionResults | null>(null);
  // Guards against a second run starting before React re-renders with `isApplying`.
  const isRunningRef = useRef(false);

  const applyDecision = useCallback(
    async (
      kind: DecisionKind,
      targets: readonly DecisionTarget[],
      decideOne: DecideOneTransaction,
    ) => {
      if (isRunningRef.current) return;
      isRunningRef.current = true;
      setIsApplying(true);
      setResults(null);

      const outcome = await decideEachTransaction(targets, decideOne);
      if (outcome.status === 'session-ended') {
        leaveAppBecauseSessionEnded();
        return;
      }

      const hasFailures = outcome.failures.length > 0;
      const title = decisionResultsTitle(
        kind,
        outcome.decidedCount,
        outcome.failures.length,
      );
      isRunningRef.current = false;
      setIsApplying(false);
      setResults({ kind, title, failures: outcome.failures });
      showToast({
        variant: hasFailures ? 'warning' : 'success',
        title,
        persistent: hasFailures,
      });
      refreshAwaitingDecisionCount();
      onFinished();
    },
    [onFinished, refreshAwaitingDecisionCount, showToast],
  );

  const dismissResults = useCallback(() => setResults(null), []);

  return { isApplying, results, applyDecision, dismissResults };
}
