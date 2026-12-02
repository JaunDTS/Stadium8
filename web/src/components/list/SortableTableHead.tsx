'use client';

import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableHead } from '@/components/ui/table';
import type { SortDirection } from '@/lib/list/sorting';
import { cn } from '@/lib/utils';

interface SortableTableHeadProps {
  label: string;
  /** The column's direction when it is the active sort; `undefined` when another column sorts the list. */
  activeDirection: SortDirection | undefined;
  onSort: () => void;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

/**
 * A sortable column header (design-system table standard): a real header cell exposing
 * `aria-sort`, holding a button with the column name and a ↕ / ↑ / ↓ indicator.
 */
export function SortableTableHead({
  label,
  activeDirection,
  onSort,
  align = 'left',
  className,
}: SortableTableHeadProps) {
  const DirectionIcon =
    activeDirection === 'ascending'
      ? ArrowUp
      : activeDirection === 'descending'
        ? ArrowDown
        : ArrowUpDown;

  return (
    <TableHead
      aria-sort={activeDirection ?? 'none'}
      className={cn(
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onSort}
        className={cn(
          '-mx-2 h-7 gap-1 px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground',
          align === 'right' && 'flex-row-reverse',
        )}
      >
        {label}
        <DirectionIcon
          aria-hidden="true"
          className={cn('size-3.5', activeDirection && 'text-link')}
        />
      </Button>
    </TableHead>
  );
}
