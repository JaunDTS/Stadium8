'use client';

import { useId, useRef } from 'react';
import { Search, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type {
  TextFilterField,
  TextFilterValues,
} from '@/lib/list/text-filters';

interface FilterRowProps<FilterKey extends string> {
  /** Names the `search` landmark, e.g. "Filter transactions". */
  label: string;
  fields: readonly TextFilterField<FilterKey>[];
  values: TextFilterValues<FilterKey>;
  onValueChange: (key: FilterKey, value: string) => void;
  onClearAll: () => void;
}

interface FilterFieldProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
}

function FilterField({ label, value, onValueChange }: FilterFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const clear = () => {
    onValueChange('');
    // The clear button disappears with the text, so focus returns to the field.
    inputRef.current?.focus();
  };

  return (
    <div className="flex w-full max-w-[340px] min-w-60 flex-1 flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={inputRef}
          id={inputId}
          type="text"
          autoComplete="off"
          placeholder={`Filter by ${label}`}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          className="bg-background pr-9 pl-8"
        />
        {value !== '' && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Clear ${label} filter`}
            onClick={clear}
            className="absolute top-1/2 right-0.5 size-7 -translate-y-1/2"
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * A list's filter row (design: Transactions filter row): a `search` landmark with one
 * text field per filter — magnifier icon, "Filter by {label}" placeholder and a
 * "Clear {label} filter" button while it holds text — plus a ghost "Clear all filters"
 * while any field holds text. Filters apply as the user types; there is no submit.
 */
export function FilterRow<FilterKey extends string>({
  label,
  fields,
  values,
  onValueChange,
  onClearAll,
}: FilterRowProps<FilterKey>) {
  const hasAnyText = fields.some((field) => values[field.key] !== '');

  return (
    <div
      role="search"
      aria-label={label}
      className="flex flex-wrap items-end gap-3"
    >
      {fields.map((field) => (
        <FilterField
          key={field.key}
          label={field.label}
          value={values[field.key]}
          onValueChange={(value) => onValueChange(field.key, value)}
        />
      ))}
      {hasAnyText && (
        <Button type="button" variant="ghost" onClick={onClearAll}>
          Clear all filters
        </Button>
      )}
    </div>
  );
}
