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

  // Always rendered, even when empty, as the polite live region: screen readers only
  // announce what is added to a region that already exists. Ordinary toasts carry no
  // role of their own (so nothing is announced twice); error toasts add role="alert",
  // which is announced assertively when inserted.
  return (
    <div
      className={cn(
        'pointer-events-none fixed z-50 flex w-90 max-w-[calc(100vw-3rem)] flex-col gap-2',
        POSITION_CLASSES[position],
      )}
      aria-live="polite"
    >
      {visibleToasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
}
