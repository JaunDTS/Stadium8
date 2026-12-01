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
  requestKey: string;
  state: ApiDataState<Data>;
}

/**
 * Loads data for a signed-in screen through the API client. A 401 means the session
 * ended elsewhere, so the user is sent to sign-in instead of seeing an error; any other
 * failure becomes the `failed` state for the screen's error-with-retry message.
 * `reload` (e.g. "Try again") starts over from `loading`. Changing `dependencyKey`
 * loads again for the new value.
 */
export function useApiData<Data>(
  load: () => Promise<Data>,
  dependencyKey: string | number = '',
) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${dependencyKey}#${attempt}`;
  const [settled, setSettled] = useState<SettledRequest<Data>>();
  const runLoad = useEffectEvent(load);

  useEffect(() => {
    let isCurrentRequest = true;
    runLoad().then(
      (data) => {
        if (!isCurrentRequest) return;
        setSettled({ requestKey, state: { status: 'loaded', data } });
      },
      (error: unknown) => {
        if (!isCurrentRequest) return;
        if (isSessionEndedError(error)) {
          leaveAppBecauseSessionEnded();
          return;
        }
        setSettled({ requestKey, state: { status: 'failed', error } });
      },
    );
    return () => {
      isCurrentRequest = false;
    };
  }, [requestKey]);

  const reload = useCallback(() => {
    setAttempt((previousAttempt) => previousAttempt + 1);
  }, []);

  const state: ApiDataState<Data> =
    settled?.requestKey === requestKey ? settled.state : { status: 'loading' };

  return { state, reload };
}
