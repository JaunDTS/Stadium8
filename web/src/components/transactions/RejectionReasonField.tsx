'use client';

import { useId, type Ref } from 'react';
import { CircleAlert } from 'lucide-react';

import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export const REJECTION_REASON_REQUIRED_MESSAGE = 'Enter a rejection reason.';

/** The reason's error text, or null when it has text once surrounding spaces are removed. */
export function rejectionReasonErrorOf(reason: string): string | null {
  return reason.trim() === '' ? REJECTION_REASON_REQUIRED_MESSAGE : null;
}

interface RejectionReasonFieldProps {
  value: string;
  /** How many transactions the reason is recorded on, for the hint. */
  transactionCount: number;
  error: string | null;
  disabled?: boolean;
  onValueChange: (value: string) => void;
  onBlur: () => void;
  ref?: Ref<HTMLTextAreaElement>;
}

/**
 * The required "Rejection reason" text area of the reject confirmation: a red required
 * marker, a hint saying where the reason is recorded, and an error slot announced as an
 * alert with the field marked invalid.
 */
export function RejectionReasonField({
  value,
  transactionCount,
  error,
  disabled = false,
  onValueChange,
  onBlur,
  ref,
}: RejectionReasonFieldProps) {
  const fieldId = useId();
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const hasError = error !== null;
  const hint =
    transactionCount === 1
      ? 'The reason is recorded with the transaction.'
      : `The same reason is recorded on all ${transactionCount} transactions.`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId} className="gap-1">
        Rejection reason
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      </Label>
      <Textarea
        ref={ref}
        id={fieldId}
        required
        rows={3}
        value={value}
        disabled={disabled}
        placeholder="Explain why these transactions are rejected"
        aria-invalid={hasError}
        aria-describedby={hasError ? `${hintId} ${errorId}` : hintId}
        className="bg-background min-h-20"
        onChange={(event) => onValueChange(event.target.value)}
        onBlur={onBlur}
      />
      <p id={hintId} className="text-muted-foreground">
        {hint}
      </p>
      {hasError && (
        <p
          id={errorId}
          role="alert"
          className="text-destructive flex items-center gap-1.5 font-medium"
        >
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
