/**
 * CSV text in the RFC 4180 style that spreadsheets open: fields separated by commas,
 * records separated by CRLF.
 */

export const CSV_RECORD_SEPARATOR = '\r\n';

const CHARACTERS_NEEDING_QUOTES = /[",\r\n]/;

/**
 * One field as written in the file: wrapped in double quotes, with each `"` doubled,
 * when it holds a quote, a comma or a line break; otherwise as it is. A line break inside
 * a value is kept as it is, inside the quotes.
 */
export function csvFieldOf(value: string): string {
  return CHARACTERS_NEEDING_QUOTES.test(value)
    ? `"${value.replaceAll('"', '""')}"`
    : value;
}

/** The whole file: one line per record (the header row first), each ended by CRLF. */
export function csvTextOf(records: readonly (readonly string[])[]): string {
  return records
    .map((fields) => fields.map(csvFieldOf).join(',') + CSV_RECORD_SEPARATOR)
    .join('');
}
