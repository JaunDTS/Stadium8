'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { countText, type CountNoun } from '@/lib/list/paging';
import { cn } from '@/lib/utils';

interface SelectionBarProps {
  selectedCount: number;
  /** The noun counted in "{N} {noun} selected". */
  noun: CountNoun;
  /** The prompt shown while nothing is selected. */
  nothingSelectedText: string;
  onClearSelection: () => void;
  /** The screen's actions for the selection (e.g. Approve / Reject, Export to CSV). */
  children: ReactNode;
}

/**
 * The strip above a selectable list: a live status text (the prompt, or how many rows
 * are selected), "Clear selection" once anything is selected, and the screen's actions.
 */
export function SelectionBar({
  selectedCount,
  noun,
  nothingSelectedText,
  onClearSelection,
  children,
}: SelectionBarProps) {
  const hasSelection = selectedCount > 0;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-2.5',
        hasSelection ? 'border-primary/40 bg-primary/12' : 'bg-muted',
      )}
    >
      <p role="status" className={cn(hasSelection && 'font-semibold')}>
        {hasSelection
          ? `${countText(selectedCount, noun)} selected`
          : nothingSelectedText}
      </p>
      {hasSelection && (
        <Button
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={onClearSelection}
        >
          Clear selection
        </Button>
      )}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {children}
      </div>
    </div>
  );
}
