'use client';

import type { Ref } from 'react';
import { CircleCheck, TriangleAlert, X } from 'lucide-react';

import type { DecisionResults } from '@/components/transactions/useTransactionDecision';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface DecisionResultsAlertProps {
  results: DecisionResults;
  onDismiss: () => void;
  ref?: Ref<HTMLDivElement>;
}

/**
 * The outcome of an approve or reject decision: success when every transaction was
 * decided, otherwise a warning listing each one that was not changed with the back-end's
 * message. Stays until dismissed. Focusable so focus can be moved to it after a decision.
 */
export function DecisionResultsAlert({
  results,
  onDismiss,
  ref,
}: DecisionResultsAlertProps) {
  const hasFailures = results.failures.length > 0;
  const Icon = hasFailures ? TriangleAlert : CircleCheck;

  return (
    <Alert
      ref={ref}
      tabIndex={-1}
      variant={hasFailures ? 'warning' : 'success'}
      className="outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Icon aria-hidden="true" />
      <AlertDescription className="justify-items-stretch">
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold">{results.title}</p>
          <Button
            variant="ghost"
            size="icon-sm"
            className="-mt-1 -mr-2 size-7"
            aria-label="Dismiss decision results"
            onClick={onDismiss}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        {hasFailures && (
          <>
            <p>These transactions were not changed:</p>
            <ul className="list-disc space-y-0.5 pl-5">
              {results.failures.map((failure) => (
                <li key={failure.transactionId}>
                  <strong>{failure.reference}</strong> — {failure.message}
                </li>
              ))}
            </ul>
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
