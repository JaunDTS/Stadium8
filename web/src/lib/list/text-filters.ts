/**
 * Client-side text filters for a list (requirements UI-08): each filter is a
 * case-insensitive "contains" match on its trimmed value, and every active filter
 * applies together.
 */

/** One filter field: its key and the label shown on the field and its chip. */
export interface TextFilterField<FilterKey extends string> {
  key: FilterKey;
  label: string;
}

/** What the user has typed in each filter field, untrimmed. */
export type TextFilterValues<FilterKey extends string> = Record<
  FilterKey,
  string
>;

/** A filter that narrows the list: its field and the trimmed text it matches. */
export interface ActiveTextFilter<
  FilterKey extends string,
> extends TextFilterField<FilterKey> {
  value: string;
}

const comparableText = (text: string | null | undefined) =>
  (text ?? '').trim().toLocaleLowerCase();

/** Every field empty. */
export function emptyTextFilterValues<FilterKey extends string>(
  fields: readonly TextFilterField<FilterKey>[],
): TextFilterValues<FilterKey> {
  return Object.fromEntries(
    fields.map((field) => [field.key, '']),
  ) as TextFilterValues<FilterKey>;
}

/** The fields whose trimmed text isn't empty, in field order. */
export function activeTextFiltersOf<FilterKey extends string>(
  fields: readonly TextFilterField<FilterKey>[],
  values: TextFilterValues<FilterKey>,
): ActiveTextFilter<FilterKey>[] {
  return fields.flatMap((field) => {
    const value = (values[field.key] ?? '').trim();
    return value ? [{ ...field, value }] : [];
  });
}

/** The rows whose text contains every active filter's value, ignoring case. */
export function rowsMatchingTextFilters<Row, FilterKey extends string>(
  rows: readonly Row[],
  activeFilters: readonly ActiveTextFilter<FilterKey>[],
  textOf: Record<FilterKey, (row: Row) => string | null | undefined>,
): readonly Row[] {
  if (activeFilters.length === 0) return rows;
  const wantedTexts = activeFilters.map((filter) => ({
    textOfRow: textOf[filter.key],
    wantedText: comparableText(filter.value),
  }));
  return rows.filter((row) =>
    wantedTexts.every(({ textOfRow, wantedText }) =>
      comparableText(textOfRow(row)).includes(wantedText),
    ),
  );
}
