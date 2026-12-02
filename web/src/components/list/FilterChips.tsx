'use client';

import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { ActiveTextFilter } from '@/lib/list/text-filters';

interface FilterChipsProps<FilterKey extends string> {
  activeFilters: readonly ActiveTextFilter<FilterKey>[];
  onRemove: (key: FilterKey) => void;
  onClearAll: () => void;
}

/**
 * The no-match state's filters (requirements §6.4.5): a removable chip
 * "{label}: “{value}”" per active filter ("Remove {label} filter"), then a ghost
 * "Clear all filters".
 */
export function FilterChips<FilterKey extends string>({
  activeFilters,
  onRemove,
  onClearAll,
}: FilterChipsProps<FilterKey>) {
  return (
    <div className="flex flex-col items-center gap-3">
      <ul
        aria-label="Active filters"
        className="flex flex-wrap justify-center gap-2"
      >
        {activeFilters.map((filter) => (
          <li
            key={filter.key}
            className="flex items-center gap-1 rounded-full border bg-background py-0.5 pr-0.5 pl-3"
          >
            <span className="break-all">{`${filter.label}: “${filter.value}”`}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${filter.label} filter`}
              onClick={() => onRemove(filter.key)}
              className="size-6 rounded-full"
            >
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" onClick={onClearAll}>
        Clear all filters
      </Button>
    </div>
  );
}
