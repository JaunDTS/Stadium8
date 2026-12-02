'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { loadAwaitingDecisionCount } from '@/lib/transactions/transaction-list';

interface AwaitingDecisionCount {
  /** Transactions still awaiting a decision; `undefined` while loading, when not loaded, or when it couldn't be loaded. */
  count: number | undefined;
  /** Loads the count again, e.g. after a decision. */
  refresh: () => void;
}

const leaveCountAsIs = () => {};

const AwaitingDecisionCountContext = createContext<AwaitingDecisionCount>({
  count: undefined,
  refresh: leaveCountAsIs,
});

/**
 * Keeps the number of transactions awaiting a decision for the side navigation's
 * "Transactions" badge. It is only loaded while `isEnabled` (the user can see the
 * Transactions screen). The badge is secondary information, so a failed load of any
 * kind — a 401 included — just leaves it off; the screen's own loads deal with an
 * ended session.
 */
export function AwaitingDecisionCountProvider({
  isEnabled,
  children,
}: {
  isEnabled: boolean;
  children: React.ReactNode;
}) {
  const [loadedCount, setLoadedCount] = useState<number>();
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!isEnabled) return;
    // Only the newest load's answer is shown; an older one arriving late is ignored.
    let isNewestLoad = true;
    loadAwaitingDecisionCount().then(
      (count) => {
        if (isNewestLoad) setLoadedCount(count);
      },
      () => {
        if (isNewestLoad) setLoadedCount(undefined);
      },
    );
    return () => {
      isNewestLoad = false;
    };
  }, [isEnabled, refreshCount]);

  const refresh = useCallback(() => {
    setRefreshCount((previousCount) => previousCount + 1);
  }, []);

  const awaitingDecisionCount = useMemo<AwaitingDecisionCount>(
    () => ({ count: isEnabled ? loadedCount : undefined, refresh }),
    [isEnabled, loadedCount, refresh],
  );

  return (
    <AwaitingDecisionCountContext.Provider value={awaitingDecisionCount}>
      {children}
    </AwaitingDecisionCountContext.Provider>
  );
}

/**
 * The awaiting-decision count and its `refresh`. Outside `AppFrame` the count is
 * `undefined` and `refresh` does nothing.
 */
export function useAwaitingDecisionCount(): AwaitingDecisionCount {
  return useContext(AwaitingDecisionCountContext);
}
