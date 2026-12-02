'use client';

import { useApiData } from '@/hooks/useApiData';
import { loadTransactions } from '@/lib/transactions/transaction-list';
import type { TransactionRead } from '@/types/api-generated';

const NO_TRANSACTIONS: readonly TransactionRead[] = [];

/**
 * Loads every transaction from every file in the browser (a 401 sends the user to
 * sign-in). `transactions` is empty until the load succeeds; `reload` starts over from
 * loading ("Try again") and `refresh` re-checks while the current list stays on screen.
 */
export function useTransactions() {
  const { state, reload, refresh } = useApiData(loadTransactions);
  const transactions = state.status === 'loaded' ? state.data : NO_TRANSACTIONS;
  return { state, transactions, reload, refresh };
}
