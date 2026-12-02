/** Single-column list sorting (requirements UI-18): one column at a time, ascending then descending. */

export type SortDirection = 'ascending' | 'descending';

export interface SortState<ColumnKey extends string> {
  column: ColumnKey;
  direction: SortDirection;
}

/** What a column sorts on: text, a number, or nothing (an empty or unreadable value). */
export type SortValue = string | number | undefined;

/** A click on `column`: the active column flips direction, any other column starts ascending. */
export function nextSortState<ColumnKey extends string>(
  current: SortState<ColumnKey>,
  column: ColumnKey,
): SortState<ColumnKey> {
  if (current.column !== column) return { column, direction: 'ascending' };
  return {
    column,
    direction: current.direction === 'ascending' ? 'descending' : 'ascending',
  };
}

/** A number for text the back-end sends as digits (e.g. `RecordCount: "12"`), so "8" sorts before "12". */
export function numericSortValue(
  text: string | null | undefined,
): number | undefined {
  const trimmed = text?.trim();
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
}

const textCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

function compareValues(first: SortValue, second: SortValue): number {
  if (typeof first === 'number' && typeof second === 'number') {
    return first - second;
  }
  return textCollator.compare(String(first), String(second));
}

/**
 * The rows in `direction` order of `sortValueOf`. Rows without a value always go last,
 * and rows with equal values keep their original order.
 */
export function sortRows<Row>(
  rows: readonly Row[],
  sortValueOf: (row: Row) => SortValue,
  direction: SortDirection,
): Row[] {
  const directionFactor = direction === 'ascending' ? 1 : -1;
  return rows
    .map((row, originalIndex) => ({
      row,
      originalIndex,
      value: sortValueOf(row),
    }))
    .sort((first, second) => {
      const firstIsEmpty = first.value === undefined || first.value === '';
      const secondIsEmpty = second.value === undefined || second.value === '';
      if (firstIsEmpty !== secondIsEmpty) return firstIsEmpty ? 1 : -1;
      const order = firstIsEmpty
        ? 0
        : compareValues(first.value, second.value) * directionFactor;
      return order !== 0 ? order : first.originalIndex - second.originalIndex;
    })
    .map(({ row }) => row);
}
