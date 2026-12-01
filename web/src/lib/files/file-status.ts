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

export function fileStatusIntentOf(
  status: string | null | undefined,
): StatusIntent {
  return (
    FILE_STATUS_INTENTS.get(status?.trim().toLowerCase() ?? '') ?? 'neutral'
  );
}
