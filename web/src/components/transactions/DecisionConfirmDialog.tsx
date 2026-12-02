'use client';

import { useRef, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatAmount } from '@/lib/format/amount';
import type { TransactionRead } from '@/types/api-generated';

interface DecisionConfirmDialogProps {
  open: boolean;
  title: string;
  explanation: string;
  /** Every transaction the decision applies to, one line each. */
  transactions: readonly TransactionRead[];
  confirmLabel: string;
  /** The confirm button's text while the decision is being applied, e.g. "Approving…". */
  applyingLabel: string;
  confirmVariant?: 'default' | 'destructive';
  isApplying: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** Where focus goes once the dialog has closed; by default it returns to where it was. */
  onCloseAutoFocus?: (event: Event) => void;
  /** Extra content between the list and the actions (e.g. the rejection reason). */
  children?: ReactNode;
}

/**
 * The shared confirmation for an approve or reject decision: names every affected
 * transaction, opens with focus on Cancel, and closes on Cancel or Esc — except while
 * the decision is being applied, when both buttons are disabled.
 */
export function DecisionConfirmDialog({
  open,
  title,
  explanation,
  transactions,
  confirmLabel,
  applyingLabel,
  confirmVariant = 'default',
  isApplying,
  onCancel,
  onConfirm,
  onCloseAutoFocus,
  children,
}: DecisionConfirmDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isApplying) onCancel();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="bg-card border-muted-foreground sm:max-w-[480px]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelButtonRef.current?.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={(event) => {
          if (isApplying) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (isApplying) event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{explanation}</DialogDescription>
        </DialogHeader>

        <div
          role="region"
          aria-label="Selected transactions"
          tabIndex={0}
          className="bg-background max-h-60 overflow-y-auto rounded-md border"
        >
          <ul className="divide-y">
            {transactions.map((transaction) => (
              <li
                key={transaction.Id}
                className="flex items-baseline gap-3 px-3 py-2"
              >
                <span className="shrink-0 font-semibold tabular-nums">
                  {transaction.Reference}
                </span>
                <span className="text-muted-foreground min-w-0 flex-1 truncate">
                  {transaction.Description}
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums">
                  {formatAmount(transaction.Amount)} {transaction.Currency}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {children}

        <DialogFooter>
          <Button
            ref={cancelButtonRef}
            variant="outline"
            disabled={isApplying}
            // Keeps focus in the reason field on press, so its blur validation can't
            // insert an error above the footer and move Cancel out from under the click.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            disabled={isApplying}
            onClick={onConfirm}
          >
            {isApplying && (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            )}
            {isApplying ? applyingLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
