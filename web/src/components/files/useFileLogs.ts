'use client';

import { useApiData } from '@/hooks/useApiData';
import { getFileLogs } from '@/lib/api/endpoints';
import type { FileLog as FileLogEntry } from '@/types/api-generated';

/** The file log call asks for active files only (`IsActive` is a required string query value). */
const ACTIVE_FILES = 'Yes';

const NO_FILES: readonly FileLogEntry[] = [];

/**
 * Loads the file log (`GET /v1/file-logs`) for the Files screen. Changing `reloadKey`
 * loads it again (e.g. after an upload); `refresh` re-checks it while the current list
 * stays on screen. `files` is empty until the load succeeds.
 */
export function useFileLogs(reloadKey: number) {
  const { state, reload, refresh } = useApiData(
    () => getFileLogs(ACTIVE_FILES),
    reloadKey,
  );
  const files =
    state.status === 'loaded' ? (state.data?.FileLog ?? NO_FILES) : NO_FILES;
  return { state, files, reload, refresh };
}
