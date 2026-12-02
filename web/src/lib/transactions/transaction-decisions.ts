import { isAPIError } from '@/lib/api/error-messages';
import { isSessionEndedError } from '@/lib/auth/sign-out';
import { countText, type CountNoun } from '@/lib/list/paging';
import { APIMessageType } from '@/types/api';
import type { DefaultResponse } from '@/types/api-generated';

export type DecisionKind = 'approve' | 'reject';

/** A transaction a decision is applied to: its Id for the call, its Reference to name it by. */
export interface DecisionTarget {
  id: number;
  reference: string;
}

export interface DecisionFailure {
  transactionId: number;
  reference: string;
  message: string;
}

export type DecisionRunOutcome =
  | {
      status: 'finished';
      /** The transactions the back-end accepted the decision for, in the order decided. */
      decidedIds: number[];
      failures: DecisionFailure[];
    }
  | { status: 'session-ended' };

/** Decides one transaction; resolves with the back-end's answer or rejects with its error. */
export type DecideOneTransaction = (
  transactionId: number,
) => Promise<DefaultResponse | undefined>;

const TRANSACTION_NOUN: CountNoun = {
  singular: 'transaction',
  plural: 'transactions',
};

const DECISION_PAST_TENSE: Record<DecisionKind, string> = {
  approve: 'approved',
  reject: 'rejected',
};

const UNEXPLAINED_FAILURE =
  'The decision could not be applied. Try again, or contact your system administrator if it keeps failing.';

/** A 200 answer can still be a refusal: the back-end marks it with an error `MessageType`. */
function isErrorResponse(response: DefaultResponse | undefined): boolean {
  return response?.MessageType?.trim().toUpperCase() === APIMessageType.ERROR;
}

function messageOfLines(lines: readonly string[] | undefined): string {
  const meaningfulLines = (lines ?? [])
    .map((line) => line.trim())
    .filter((line) => line !== '');
  return meaningfulLines.length > 0
    ? meaningfulLines.join(' ')
    : UNEXPLAINED_FAILURE;
}

/**
 * The back-end's own words for a failed call (the client carries its `Messages` as
 * `details`); an unreachable back-end (status 0) keeps the client's "unable to connect"
 * wording ahead of its advice.
 */
function messageOfError(error: unknown): string {
  if (!isAPIError(error)) return UNEXPLAINED_FAILURE;
  const details = error.details ?? [];
  if (error.statusCode === 0)
    return messageOfLines([error.message, ...details]);
  return messageOfLines(details.length > 0 ? details : [error.message]);
}

/**
 * Applies a decision to each transaction in turn, one call at a time (BR5). A refused
 * transaction (an error response, or a 200 whose `MessageType` is an error) is recorded
 * with the back-end's message and the rest still go through. A 401 stops the run: the
 * session is over, so nothing further can be decided.
 */
export async function decideEachTransaction(
  targets: readonly DecisionTarget[],
  decideOne: DecideOneTransaction,
): Promise<DecisionRunOutcome> {
  const decidedIds: number[] = [];
  const failures: DecisionFailure[] = [];

  for (const target of targets) {
    try {
      const response = await decideOne(target.id);
      if (isErrorResponse(response)) {
        failures.push({
          transactionId: target.id,
          reference: target.reference,
          message: messageOfLines(response?.Messages),
        });
      } else {
        decidedIds.push(target.id);
      }
    } catch (error) {
      if (isSessionEndedError(error)) return { status: 'session-ended' };
      failures.push({
        transactionId: target.id,
        reference: target.reference,
        message: messageOfError(error),
      });
    }
  }

  return { status: 'finished', decidedIds, failures };
}

/** "3 transactions approved." with " 1 transaction failed." appended when any failed. */
export function decisionResultsTitle(
  kind: DecisionKind,
  decidedCount: number,
  failedCount: number,
): string {
  const decidedText = `${countText(decidedCount, TRANSACTION_NOUN)} ${DECISION_PAST_TENSE[kind]}.`;
  return failedCount > 0
    ? `${decidedText} ${countText(failedCount, TRANSACTION_NOUN)} failed.`
    : decidedText;
}
