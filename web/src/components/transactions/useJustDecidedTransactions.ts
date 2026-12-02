'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { DecisionKind } from '@/lib/transactions/transaction-decisions';
import { DECIDED_STATUS_OF } from '@/lib/transactions/transaction-status';
import type { TransactionRead } from '@/types/api-generated';

/** Transactions the back-end has just accepted a decision for. */
export interface JustDecided {
  kind: DecisionKind;
  transactionIds: readonly number[];
  /** Who made the decision (sent as `LastChangedUser`). */
  decidedBy: string;
  /** The rejection reason sent with a reject decision. */
  userNote?: string;
}

type DecidedDetails = Pick<
  TransactionRead,
  'Status' | 'LastChangedUser' | 'LastChangedDate' | 'UserNote'
>;

interface JustDecidedOverlay {
  /** The loaded list the overlay was made for; any newer list replaces it. */
  madeFor: readonly TransactionRead[];
  detailsById: ReadonlyMap<number, DecidedDetails>;
}

/**
 * Shows transactions the back-end has just decided as decided — their new status, who
 * decided and when, and the rejection reason — until the next loaded list arrives and
 * replaces them. Without it a just-decided row would still read Imported and stay
 * selectable until the quiet refresh returns, or for good if that refresh fails.
 */
export function useJustDecidedTransactions(
  loadedTransactions: readonly TransactionRead[],
) {
  const [overlay, setOverlay] = useState<JustDecidedOverlay | null>(null);
  // A decision finishes asynchronously, so it reads the newest list from here.
  const newestLoadedTransactions = useRef(loadedTransactions);
  useEffect(() => {
    newestLoadedTransactions.current = loadedTransactions;
  }, [loadedTransactions]);

  const markDecided = useCallback((justDecided: JustDecided) => {
    const details: DecidedDetails = {
      Status: DECIDED_STATUS_OF[justDecided.kind],
      LastChangedUser: justDecided.decidedBy,
      LastChangedDate: new Date().toISOString(),
      UserNote: justDecided.userNote,
    };
    const currentList = newestLoadedTransactions.current;
    setOverlay((previous) => {
      const detailsById = new Map(
        previous?.madeFor === currentList ? previous.detailsById : [],
      );
      for (const transactionId of justDecided.transactionIds) {
        detailsById.set(transactionId, details);
      }
      return { madeFor: currentList, detailsById };
    });
  }, []);

  const transactions = useMemo(() => {
    if (overlay?.madeFor !== loadedTransactions) return loadedTransactions;
    return loadedTransactions.map((transaction) => {
      const details =
        transaction.Id === undefined
          ? undefined
          : overlay.detailsById.get(transaction.Id);
      return details ? { ...transaction, ...details } : transaction;
    });
  }, [loadedTransactions, overlay]);

  return { transactions, markDecided };
}
