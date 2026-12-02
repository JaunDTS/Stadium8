'use client';

import { useMemo, useState } from 'react';

import { DEFAULT_PAGE_SIZE, pageCountFor, rowsOnPage } from '@/lib/list/paging';
import {
  nextSortState,
  sortRows,
  type SortState,
  type SortValue,
} from '@/lib/list/sorting';

const SORT_STORAGE_PREFIX = 'list-sort:';

function storedSortFor<ColumnKey extends string>(
  listId: string,
  columns: readonly ColumnKey[],
): SortState<ColumnKey> | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const stored = window.sessionStorage.getItem(
      `${SORT_STORAGE_PREFIX}${listId}`,
    );
    if (!stored) return undefined;
    const parsed = JSON.parse(stored) as Partial<SortState<string>>;
    const column = columns.find((columnKey) => columnKey === parsed.column);
    const direction = parsed.direction;
    if (!column || (direction !== 'ascending' && direction !== 'descending')) {
      return undefined;
    }
    return { column, direction };
  } catch {
    // Storage unavailable or a value from an older build: fall back to the default sort.
    return undefined;
  }
}

function storeSort(listId: string, sort: SortState<string>): void {
  try {
    window.sessionStorage.setItem(
      `${SORT_STORAGE_PREFIX}${listId}`,
      JSON.stringify(sort),
    );
  } catch {
    // Storage unavailable: the sort still applies, it just isn't remembered.
  }
}

interface ListViewOptions<Row, ColumnKey extends string> {
  /** Names the list's remembered sort; unique per list. */
  listId: string;
  rows: readonly Row[];
  /** What each sortable column sorts on. */
  sortValueOf: Record<ColumnKey, (row: Row) => SortValue>;
  defaultSort: SortState<ColumnKey>;
  /**
   * `false` for a list that always opens on its default sort (e.g. one file's processing
   * steps, where a sort picked for one file must not carry to the next). Default `true`.
   */
  remembersSort?: boolean;
}

/**
 * Sort and page state for one list (requirements UI-17, UI-18). The sort is remembered
 * for the browser-tab session unless `remembersSort` is `false`; changing the sort or
 * the page size returns to page 1, and `resetSort` returns to the default sort on page 1
 * (keeping the page size).
 */
export function useListView<Row, ColumnKey extends string>({
  listId,
  rows,
  sortValueOf,
  defaultSort,
  remembersSort = true,
}: ListViewOptions<Row, ColumnKey>) {
  const [sort, setSort] = useState<SortState<ColumnKey>>(
    () =>
      (remembersSort
        ? storedSortFor(listId, Object.keys(sortValueOf) as ColumnKey[])
        : undefined) ?? defaultSort,
  );
  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const sortedRows = useMemo(
    () => sortRows(rows, sortValueOf[sort.column], sort.direction),
    [rows, sortValueOf, sort],
  );
  const totalCount = sortedRows.length;
  const pageCount = pageCountFor(totalCount, pageSize);
  // The list can shrink under the requested page (e.g. after a reload); show its last page.
  const page = Math.min(requestedPage, pageCount);

  const sortBy = (column: ColumnKey) => {
    const nextSort = nextSortState(sort, column);
    setSort(nextSort);
    if (remembersSort) storeSort(listId, nextSort);
    setRequestedPage(1);
  };

  const resetSort = () => {
    setSort(defaultSort);
    if (remembersSort) storeSort(listId, defaultSort);
    setRequestedPage(1);
  };

  const changePageSize = (nextPageSize: number) => {
    setPageSize(nextPageSize);
    setRequestedPage(1);
  };

  const goToPage = (nextPage: number) => {
    setRequestedPage(Math.min(Math.max(1, nextPage), pageCount));
  };

  return {
    sort,
    sortBy,
    resetSort,
    page,
    pageCount,
    pageSize,
    changePageSize,
    goToPage,
    totalCount,
    visibleRows: rowsOnPage(sortedRows, page, pageSize),
  };
}
