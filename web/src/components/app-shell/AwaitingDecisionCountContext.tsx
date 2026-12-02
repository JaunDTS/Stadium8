'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { loadAwaitingDecisionCount } from '@/lib/transactions/transaction-list';

interface AwaitingDecisionCount {
  /** Transactions still awaiting a decision; `undefined` while loading, when not loaded, or when it couldn't be loaded. */
  count: number | undefined;
  /** Loads the count again, e.g. after a decision; does nothing while a screen supplies it. */
  refresh: () => void;
}

/** What a screen holding the full transactions list knows about the count. */
interface ScreenCountReport {
  /** The list is still loading: the last known count stays shown. */
  isLoading: boolean;
  /** Imported transactions in the screen's list; `undefined` when the list couldn't be loaded. */
  count: number | undefined;
}

interface ScreenCountSource {
  /** Makes the calling screen the count's source; the returned function hands it back. */
  takeOverCount: () => () => void;
  setCountFromScreen: (count: number | undefined) => void;
}

const leaveCountAsIs = () => {};

const AwaitingDecisionCountContext = createContext<AwaitingDecisionCount>({
  count: undefined,
  refresh: leaveCountAsIs,
});

const ScreenCountSourceContext = createContext<ScreenCountSource>({
  takeOverCount: () => leaveCountAsIs,
  setCountFromScreen: leaveCountAsIs,
});

/**
 * Keeps the number of transactions awaiting a decision for the side navigation's
 * "Transactions" badge. It is only kept while `isEnabled` (the user can see the
 * Transactions screen). While a screen that loads the full transactions list is shown,
 * that screen's list drives the count (`useAwaitingDecisionCountFromScreen`), so the
 * badge always agrees with it and the list isn't requested twice; on every other screen
 * the provider loads the count itself. The badge is secondary information, so a failed
 * load of any kind — a 401 included — just leaves it off; the screen's own loads deal
 * with an ended session.
 */
export function AwaitingDecisionCountProvider({
  isEnabled,
  children,
}: {
  isEnabled: boolean;
  children: React.ReactNode;
}) {
  const [knownCount, setKnownCount] = useState<number>();
  const [refreshCount, setRefreshCount] = useState(0);
  const [isScreenSource, setIsScreenSource] = useState(false);
  // A screen takes over in its own effect, which runs before this provider's effect in
  // the same commit — before `isScreenSource` has re-rendered — so the provider's load
  // checks this as well.
  const screenSourceCount = useRef(0);

  useEffect(() => {
    if (!isEnabled || isScreenSource || screenSourceCount.current > 0) return;
    // Only the newest load's answer is shown; an older one arriving late is ignored.
    let isNewestLoad = true;
    loadAwaitingDecisionCount().then(
      (count) => {
        if (isNewestLoad) setKnownCount(count);
      },
      () => {
        if (isNewestLoad) setKnownCount(undefined);
      },
    );
    return () => {
      isNewestLoad = false;
    };
  }, [isEnabled, isScreenSource, refreshCount]);

  const refresh = useCallback(() => {
    setRefreshCount((previousCount) => previousCount + 1);
  }, []);

  const takeOverCount = useCallback(() => {
    screenSourceCount.current += 1;
    setIsScreenSource(true);
    return () => {
      screenSourceCount.current -= 1;
      if (screenSourceCount.current === 0) setIsScreenSource(false);
    };
  }, []);

  const awaitingDecisionCount = useMemo<AwaitingDecisionCount>(
    () => ({ count: isEnabled ? knownCount : undefined, refresh }),
    [isEnabled, knownCount, refresh],
  );

  const screenCountSource = useMemo<ScreenCountSource>(
    () => ({ takeOverCount, setCountFromScreen: setKnownCount }),
    [takeOverCount],
  );

  return (
    <ScreenCountSourceContext.Provider value={screenCountSource}>
      <AwaitingDecisionCountContext.Provider value={awaitingDecisionCount}>
        {children}
      </AwaitingDecisionCountContext.Provider>
    </ScreenCountSourceContext.Provider>
  );
}

/**
 * The awaiting-decision count and its `refresh`. Outside `AppFrame` the count is
 * `undefined` and `refresh` does nothing.
 */
export function useAwaitingDecisionCount(): AwaitingDecisionCount {
  return useContext(AwaitingDecisionCountContext);
}

/**
 * For a screen that loads the full transactions list: while it is mounted its list
 * drives the navigation's count instead of a separate request. While the list loads the
 * last known count stays shown; a list that couldn't be loaded leaves the badge off.
 * Outside `AppFrame` it does nothing.
 */
export function useAwaitingDecisionCountFromScreen({
  isLoading,
  count,
}: ScreenCountReport): void {
  const { takeOverCount, setCountFromScreen } = useContext(
    ScreenCountSourceContext,
  );

  useEffect(() => takeOverCount(), [takeOverCount]);

  useEffect(() => {
    if (!isLoading) setCountFromScreen(count);
  }, [isLoading, count, setCountFromScreen]);
}
