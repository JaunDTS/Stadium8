import type { StatusIntent } from '@/components/status/StatusBadge';
import type { TransactionRead } from '@/types/api-generated';

/** The status of a transaction no one has decided yet; Approved and Rejected are final (BR1). */
const UNDECIDED_STATUS = 'imported';

/**
 * The colour intent of each transaction status. Any other value is neutral and still
 * shown as sent.
 */
const TRANSACTION_STATUS_INTENTS = new Map<string, StatusIntent>([
  [UNDECIDED_STATUS, 'info'],
  ['approved', 'success'],
  ['rejected', 'error'],
]);

const normalisedStatus = (status: string | null | undefined) =>
  status?.trim().toLowerCase() ?? '';

export function transactionStatusIntentOf(
  status: string | null | undefined,
): StatusIntent {
  return TRANSACTION_STATUS_INTENTS.get(normalisedStatus(status)) ?? 'neutral';
}

/** Whether the transaction still awaits a decision (status Imported). */
export function isUndecidedTransaction(transaction: TransactionRead): boolean {
  return normalisedStatus(transaction.Status) === UNDECIDED_STATUS;
}

/** Whether the transaction can be selected for a decision: undecided, with an Id to send (BR1, BR10). */
export function isSelectableTransaction(
  transaction: TransactionRead,
): transaction is TransactionRead & { Id: number } {
  return transaction.Id !== undefined && isUndecidedTransaction(transaction);
}
