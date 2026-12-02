import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';

/** The colour meaning of a status (requirements UI-19). */
export type StatusIntent = 'success' | 'error' | 'warning' | 'info' | 'neutral';

const BADGE_VARIANT_FOR_INTENT = {
  success: 'success',
  error: 'destructive',
  warning: 'warning',
  info: 'info',
  neutral: 'secondary',
} as const satisfies Record<StatusIntent, string>;

interface StatusBadgeProps {
  intent: StatusIntent;
  /** The status text, shown as given; colour is never the only signal. */
  children: ReactNode;
}

/** A status shown as a text badge in its intent colour; `data-intent` exposes the intent. */
export function StatusBadge({ intent, children }: StatusBadgeProps) {
  return (
    <Badge variant={BADGE_VARIANT_FOR_INTENT[intent]} data-intent={intent}>
      {children}
    </Badge>
  );
}
