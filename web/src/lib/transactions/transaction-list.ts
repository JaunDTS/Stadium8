import { getTransactions } from '@/lib/api/endpoints';
import type { TransactionRead } from '@/types/api-generated';

/**
 * Every transaction from every imported file. `GET /v1/transactions` takes no filter,
 * sort or paging parameters, so screens filter, sort and page this list in the browser.
 */
export async function loadTransactions(): Promise<TransactionRead[]> {
  const transactionList = await getTransactions();
  return transactionList.Transactions ?? [];
}
