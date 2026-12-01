/** List paging (requirements UI-17): 5, 10, 20 or 50 rows per page, 20 by default. */

export const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;
export const DEFAULT_PAGE_SIZE = 20;

/** How many pages `totalCount` rows fill; an empty list still has one page. */
export function pageCountFor(totalCount: number, pageSize: number): number {
  return Math.max(1, Math.ceil(totalCount / pageSize));
}

/** The rows shown on `page` (1-based). */
export function rowsOnPage<Row>(
  rows: readonly Row[],
  page: number,
  pageSize: number,
): Row[] {
  const firstIndex = (page - 1) * pageSize;
  return rows.slice(firstIndex, firstIndex + pageSize);
}

/** A noun in both forms, for counts such as "1 file" / "6 files". */
export interface CountNoun {
  singular: string;
  plural: string;
}

/** "1 file", "6 files", "0 files". */
export function countText(count: number, noun: CountNoun): string {
  return `${count} ${count === 1 ? noun.singular : noun.plural}`;
}

/** The pager summary: "{from}–{to} of {count} {noun}", or "0 {noun}" for an empty list. */
export function pageSummaryText(
  totalCount: number,
  page: number,
  pageSize: number,
  noun: CountNoun,
): string {
  if (totalCount === 0) return countText(0, noun);
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalCount);
  return `${from}–${to} of ${countText(totalCount, noun)}`;
}
