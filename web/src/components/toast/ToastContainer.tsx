'use client';

import { useToast } from '@/contexts/ToastContext';
import { cn } from '@/lib/utils';
import { TOAST_DEFAULTS, type ToastContainerProps } from '@/types/toast';

import { Toast } from './Toast';

const POSITION_CLASSES: Record<
  NonNullable<ToastContainerProps['position']>,
  string
> = {
  'top-right': 'top-6 right-6',
  'top-left': 'top-6 left-6',
  'top-center': 'top-6 left-1/2 -translate-x-1/2',
  'bottom-right': 'bottom-6 right-6',
  'bottom-left': 'bottom-6 left-6',
  'bottom-center': 'bottom-6 left-1/2 -translate-x-1/2',
};

/** Shows the active toasts, newest last, in a fixed corner of the viewport (bottom-right by default). */
export function ToastContainer({
  position = TOAST_DEFAULTS.POSITION,
  maxToasts = TOAST_DEFAULTS.MAX_TOASTS,
}: ToastContainerProps = {}) {
  const { toasts, dismissToast } = useToast();
  const visibleToasts = toasts.slice(-maxToasts);

  // No live region here: each Toast carries its own role (alert for errors, status
  // otherwise), so a second region around it would announce toasts twice and would
  // soften errors to polite.
  return (
    <div
      className={cn(
        'pointer-events-none fixed z-50 flex w-90 max-w-[calc(100vw-3rem)] flex-col gap-2',
        POSITION_CLASSES[position],
      )}
    >
      {visibleToasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
}
