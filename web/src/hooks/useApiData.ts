'use client';

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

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
  const currentViewKey = useRef(viewKey);
  const requestCounter = useRef(0);
  const newestSettledRequest = useRef(0);

  useEffect(() => {
    currentViewKey.current = viewKey;
    requestCounter.current += 1;
    const requestNumber = requestCounter.current;
    // A slow refresh isn't dropped when the next one starts (that would starve a
    // re-check slower than its interval); only results for another view, or older
    // than one already shown, are ignored.
    const isStillWanted = () =>
      currentViewKey.current === viewKey &&
      requestNumber > newestSettledRequest.current;

    runLoad().then(
      (data) => {
        if (!isStillWanted()) return;
        newestSettledRequest.current = requestNumber;
        setSettled({ viewKey, state: { status: 'loaded', data } });
      },
      (error: unknown) => {
        if (!isStillWanted()) return;
        if (isSessionEndedError(error)) {
          leaveAppBecauseSessionEnded();
          return;
        }
        newestSettledRequest.current = requestNumber;
        // A failed quiet refresh keeps the last loaded result on screen; the next
        // re-check tries again.
        setSettled((previous) =>
          previous?.viewKey === viewKey && previous.state.status === 'loaded'
            ? previous
            : { viewKey, state: { status: 'failed', error } },
        );
      },
    );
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
