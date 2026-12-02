import { getFileLogs } from '@/lib/api/endpoints';
import { isSessionEndedError } from '@/lib/auth/sign-out';
import type { FileLog as FileLogEntry } from '@/types/api-generated';

/** A file in the log, marked when the back-end has set it aside as inactive (e.g. a duplicate). */
export type ListedFile = FileLogEntry & { isInactive: boolean };

/** `IsActive` is a required string query value: one call per value, listed together. */
const ACTIVE_FILES = 'Yes';
const INACTIVE_FILES = 'No';

/**
 * The active files followed by the inactive ones, each inactive file marked. A file the
 * back-end returns in both answers is listed once, as active.
 */
export function mergeFileLogs(
  activeFiles: readonly FileLogEntry[],
  inactiveFiles: readonly FileLogEntry[],
): ListedFile[] {
  const activeFileIds = new Set(
    activeFiles.flatMap((file) => (file.Id === undefined ? [] : [file.Id])),
  );
  return [
    ...activeFiles.map((file) => ({ ...file, isInactive: false })),
    ...inactiveFiles
      .filter((file) => file.Id === undefined || !activeFileIds.has(file.Id))
      .map((file) => ({ ...file, isInactive: true })),
  ];
}

/**
 * Loads every file in the log, active and inactive (`GET /v1/file-logs` once with each
 * `IsActive` value). If either call fails the whole load fails; a 401 from either wins,
 * so the screen sends the user to sign-in rather than showing an error.
 */
export async function loadAllFileLogs(): Promise<ListedFile[]> {
  const [activeAnswer, inactiveAnswer] = await Promise.allSettled([
    getFileLogs(ACTIVE_FILES),
    getFileLogs(INACTIVE_FILES),
  ]);
  if (
    activeAnswer.status === 'rejected' ||
    inactiveAnswer.status === 'rejected'
  ) {
    const failures: unknown[] = [activeAnswer, inactiveAnswer].flatMap(
      (answer) => (answer.status === 'rejected' ? [answer.reason] : []),
    );
    throw failures.find(isSessionEndedError) ?? failures[0];
  }
  return mergeFileLogs(
    activeAnswer.value?.FileLog ?? [],
    inactiveAnswer.value?.FileLog ?? [],
  );
}
