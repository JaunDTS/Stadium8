'use client';

import { useState } from 'react';

/** The header checkbox's state for the selectable rows on the current page. */
export type PageSelectionState = boolean | 'indeterminate';

/**
 * Row selection for one list, kept by row key so it survives filtering, sorting and
 * paging (rows that leave the page stay selected).
 */
export function useRowSelection<RowKey>() {
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<RowKey>>(
    () => new Set(),
  );

  const isSelected = (key: RowKey) => selectedKeys.has(key);

  const setSelected = (key: RowKey, selected: boolean) => {
    setSelectedKeys((previousKeys) => {
      const nextKeys = new Set(previousKeys);
      if (selected) nextKeys.add(key);
      else nextKeys.delete(key);
      return nextKeys;
    });
  };

  /** Checked when every selectable row on the page is selected, mixed when only some are. */
  const pageSelectionStateOf = (
    selectableKeysOnPage: readonly RowKey[],
  ): PageSelectionState => {
    const selectedOnPageCount = selectableKeysOnPage.filter((key) =>
      selectedKeys.has(key),
    ).length;
    if (selectedOnPageCount === 0) return false;
    return selectedOnPageCount === selectableKeysOnPage.length
      ? true
      : 'indeterminate';
  };

  /** Selects every selectable row on the page, or clears them all when all are already selected. */
  const togglePage = (selectableKeysOnPage: readonly RowKey[]) => {
    const everyRowSelected =
      pageSelectionStateOf(selectableKeysOnPage) === true;
    setSelectedKeys((previousKeys) => {
      const nextKeys = new Set(previousKeys);
      for (const key of selectableKeysOnPage) {
        if (everyRowSelected) nextKeys.delete(key);
        else nextKeys.add(key);
      }
      return nextKeys;
    });
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
  };

  return {
    selectedKeys,
    isSelected,
    setSelected,
    pageSelectionStateOf,
    togglePage,
    clearSelection,
  };
}
