'use client';

import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ToastProps, ToastVariant } from '@/types/toast';

/** The design's toast: surface fill, muted border, a 4px left stripe and icon in the severity colour. */
const VARIANT_STYLES: Record<
  ToastVariant,
  { stripeClassName: string; iconClassName: string; Icon: typeof Info }
> = {
  success: {
    stripeClassName: 'border-l-success',
    iconClassName: 'text-success',
    Icon: CircleCheck,
  },
  error: {
    stripeClassName: 'border-l-destructive',
    iconClassName: 'text-destructive',
    Icon: CircleX,
  },
  warning: {
    stripeClassName: 'border-l-warning',
    iconClassName: 'text-warning',
    Icon: TriangleAlert,
  },
  info: {
    stripeClassName: 'border-l-info',
    iconClassName: 'text-info',
    Icon: Info,
  },
};

/** One toast message. Its auto-dismiss timer is owned by the toast context. */
export function Toast({ toast, onDismiss }: ToastProps) {
  const { stripeClassName, iconClassName, Icon } =
    VARIANT_STYLES[toast.variant];
  const isError = toast.variant === 'error';

  const handleToastClick = () => {
    if (toast.onClick) {
      toast.onClick();
      onDismiss(toast.id);
    }
  };

  return (
    <div
      className={cn(
        'bg-card text-card-foreground border-muted-foreground pointer-events-auto flex items-start gap-3 rounded-lg border border-l-4 p-4 shadow-lg',
        'animate-in slide-in-from-right fade-in duration-300',
        stripeClassName,
        toast.onClick && 'cursor-pointer',
      )}
      role={isError ? 'alert' : undefined}
      onClick={toast.onClick ? handleToastClick : undefined}
    >
      <Icon
        aria-hidden="true"
        className={cn('mt-0.5 size-4 shrink-0', iconClassName)}
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{toast.title}</p>
        {toast.message && (
          <p className="text-muted-foreground mt-1">{toast.message}</p>
        )}
      </div>
      {toast.dismissible !== false && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mt-1.5 -mr-1.5 size-7"
          aria-label="Dismiss message"
          onClick={(event) => {
            event.stopPropagation();
            onDismiss(toast.id);
          }}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
