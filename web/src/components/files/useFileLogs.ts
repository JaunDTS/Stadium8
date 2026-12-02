'use client';

import { useApiData } from '@/hooks/useApiData';
import { loadAllFileLogs, type ListedFile } from '@/lib/files/file-log-list';

const NO_FILES: readonly ListedFile[] = [];

/**
 * Loads the file log — active and inactive files together — for the Files screen.
 * Changing `reloadKey` loads it again (e.g. after an upload); `refresh` re-checks it
 * while the current list stays on screen. `files` is empty until the load succeeds.
 */
export function useFileLogs(reloadKey: number) {
  const { state, reload, refresh } = useApiData(loadAllFileLogs, reloadKey);
  const files = state.status === 'loaded' ? state.data : NO_FILES;
  return { state, files, reload, refresh };
}
