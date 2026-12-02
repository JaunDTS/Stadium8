'use client';

import { useMemo, useState } from 'react';

import {
  activeTextFiltersOf,
  emptyTextFilterValues,
  type TextFilterField,
} from '@/lib/list/text-filters';

/**
 * The text typed in a list's filter fields and the filters that are active (non-empty
 * once trimmed).
 * `fields` must keep the same identity between renders (define it outside the component).
 */
export function useTextFilters<FilterKey extends string>(
  fields: readonly TextFilterField<FilterKey>[],
) {
  const [values, setValues] = useState(() => emptyTextFilterValues(fields));
  const activeFilters = useMemo(
    () => activeTextFiltersOf(fields, values),
    [fields, values],
  );
  const setValue = (key: FilterKey, value: string) => {
    setValues((previousValues) => ({ ...previousValues, [key]: value }));
  };

  const clearAll = () => {
    setValues(emptyTextFilterValues(fields));
  };

  return { values, activeFilters, setValue, clearAll };
}
