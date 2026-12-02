'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { useRecheckWhile } from '@/hooks/useRecheckWhile';
import type { FileLog as FileLogEntry } from '@/types/api-generated';

/** How often the file log is re-checked while a just-uploaded file isn't listed yet. */
export const UPLOADED_FILE_RECHECK_INTERVAL_MS = 2_000;

/** How long to keep re-checking for a just-uploaded file before giving up. */
export const UPLOADED_FILE_RECHECK_LIMIT_MS = 30_000;

interface AwaitedUpload {
  fileId: number | undefined;
}

interface FileLogReload {
  isLoaded: boolean;
  files: readonly FileLogEntry[];
  /** Re-checks the file log while the current list stays on screen. */
  refresh: () => void;
}

/**
 * The back-end can add a new file to the file log a moment after its upload reply. After
 * an upload, this re-checks the log quietly every couple of seconds until the uploaded
 * file is listed, giving up after half a minute; when the upload reply carried no Id to
 * look for, it re-checks once. Call the returned function with the upload's Id.
 */
export function useRecheckUntilUploadListed({
  isLoaded,
  files,
  refresh,
}: FileLogReload) {
  const [awaitedUpload, setAwaitedUpload] = useState<AwaitedUpload>();
  const awaitedFileId = awaitedUpload?.fileId;
  const isWaitingForListing =
    awaitedFileId !== undefined &&
    isLoaded &&
    !files.some((file) => file.Id === awaitedFileId);

  useRecheckWhile(isWaitingForListing, refresh, {
    intervalMs: UPLOADED_FILE_RECHECK_INTERVAL_MS,
  });

  const runRefresh = useEffectEvent(refresh);

  useEffect(() => {
    if (!awaitedUpload) return;
    if (awaitedUpload.fileId === undefined) {
      const singleRecheckTimer = setTimeout(() => {
        runRefresh();
        setAwaitedUpload(undefined);
      }, UPLOADED_FILE_RECHECK_INTERVAL_MS);
      return () => clearTimeout(singleRecheckTimer);
    }
    const giveUpTimer = setTimeout(
      () => setAwaitedUpload(undefined),
      UPLOADED_FILE_RECHECK_LIMIT_MS,
    );
    return () => clearTimeout(giveUpTimer);
  }, [awaitedUpload]);

  return (fileId: number | undefined) => setAwaitedUpload({ fileId });
}
