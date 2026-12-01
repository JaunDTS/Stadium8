import type { StatusIntent } from '@/components/status/StatusBadge';

/**
 * The colour intent of each known file status (design samples). The back-end doesn't
 * enumerate `CurrentStatus` (BR7), so any other value is neutral and still shown as sent.
 */
const FILE_STATUS_INTENTS = new Map<string, StatusIntent>([
  ['import successful', 'success'],
  ['validation failed', 'error'],
  ['validating', 'warning'],
]);

/** The status of a file the back-end is still validating (design sample "Validating"). */
const VALIDATING_STATUS = 'validating';

/** Whether the back-end is still validating the file, so its results can still change. */
export function isValidatingStatus(status: string | null | undefined): boolean {
  return status?.trim().toLowerCase() === VALIDATING_STATUS;
}

export function fileStatusIntentOf(
  status: string | null | undefined,
): StatusIntent {
  return (
    FILE_STATUS_INTENTS.get(status?.trim().toLowerCase() ?? '') ?? 'neutral'
  );
}
