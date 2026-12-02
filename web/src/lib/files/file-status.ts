import type { StatusIntent } from '@/components/status/StatusBadge';

/**
 * The colour intent of each file status the back-end returns. Any other value is
 * neutral and still shown as sent (BR7).
 */
const FILE_STATUS_INTENTS = new Map<string, StatusIntent>([
  ['finished', 'success'],
  ['faulted', 'error'],
  ['running', 'warning'],
  ['suspended', 'warning'],
  ['cancelled', 'neutral'],
]);

/** The status of a file the back-end is still processing. */
const STILL_PROCESSING_STATUS = 'running';

const normalisedStatus = (status: string | null | undefined) =>
  status?.trim().toLowerCase() ?? '';

/** Whether the back-end is still processing the file, so its steps and results can still change. */
export function isStillProcessingStatus(
  status: string | null | undefined,
): boolean {
  return normalisedStatus(status) === STILL_PROCESSING_STATUS;
}

export function fileStatusIntentOf(
  status: string | null | undefined,
): StatusIntent {
  return FILE_STATUS_INTENTS.get(normalisedStatus(status)) ?? 'neutral';
}
