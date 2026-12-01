'use client';

import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import {
  isSessionEndedError,
  leaveAppBecauseSessionEnded,
} from '@/lib/auth/sign-out';

export type ApiDataState<Data> =
  | { status: 'loading' }
  | { status: 'loaded'; data: Data }
  | { status: 'failed'; error: unknown };

interface SettledRequest<Data> {
  /** The load the result belongs to; a quiet `refresh` keeps showing it until its own result arrives. */
  viewKey: string;
  state: ApiDataState<Data>;
}

/**
 * Loads data for a signed-in screen through the API client. A 401 means the session
 * ended elsewhere, so the user is sent to sign-in instead of seeing an error; any other
 * failure becomes the `failed` state for the screen's error-with-retry message.
 * `reload` (e.g. "Try again") starts over from `loading`. `refresh` (e.g. a background
 * re-check) loads again while the last result stays on screen. Changing `dependencyKey`
 * loads again for the new value.
 */
export function useApiData<Data>(
  load: () => Promise<Data>,
  dependencyKey: string | number = '',
) {
  const [attempt, setAttempt] = useState(0);
  const [refreshCount, setRefreshCount] = useState(0);
  const viewKey = `${dependencyKey}#${attempt}`;
  const requestKey = `${viewKey}#${refreshCount}`;
  const [settled, setSettled] = useState<SettledRequest<Data>>();
  const runLoad = useEffectEvent(load);

  useEffect(() => {
    let isCurrentRequest = true;
    runLoad().then(
      (data) => {
        if (!isCurrentRequest) return;
        setSettled({ viewKey, state: { status: 'loaded', data } });
      },
      (error: unknown) => {
        if (!isCurrentRequest) return;
        if (isSessionEndedError(error)) {
          leaveAppBecauseSessionEnded();
          return;
        }
        setSettled({ viewKey, state: { status: 'failed', error } });
      },
    );
    return () => {
      isCurrentRequest = false;
    };
  }, [viewKey, requestKey]);

  const reload = useCallback(() => {
    setAttempt((previousAttempt) => previousAttempt + 1);
  }, []);

  const refresh = useCallback(() => {
    setRefreshCount((previousCount) => previousCount + 1);
  }, []);

  const state: ApiDataState<Data> =
    settled?.viewKey === viewKey ? settled.state : { status: 'loading' };

  return { state, reload, refresh };
}
