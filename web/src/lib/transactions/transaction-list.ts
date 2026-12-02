import { getTransactions } from '@/lib/api/endpoints';
import { isUndecidedTransaction } from '@/lib/transactions/transaction-status';
import type { TransactionRead } from '@/types/api-generated';

/**
 * Every transaction from every imported file. `GET /v1/transactions` takes no filter,
 * sort or paging parameters, so screens filter, sort and page this list in the browser.
 */
export async function loadTransactions(): Promise<TransactionRead[]> {
  const transactionList = await getTransactions();
  return transactionList.Transactions ?? [];
}

/** Whether the transaction has the Id that identifies it (e.g. as a selection key). */
export function hasTransactionId(
  transaction: TransactionRead,
): transaction is TransactionRead & { Id: number } {
  return typeof transaction.Id === 'number';
}

/**
 * How many transactions still await a decision (status Imported). The back-end has no
 * count endpoint, so this counts them in the full transactions list.
 */
export async function loadAwaitingDecisionCount(): Promise<number> {
  const transactions = await loadTransactions();
  return transactions.filter(isUndecidedTransaction).length;
}
