/**
 * CSV text in the RFC 4180 style that spreadsheets open: fields separated by commas,
 * records separated by CRLF.
 */

export const CSV_RECORD_SEPARATOR = '\r\n';

const CHARACTERS_NEEDING_QUOTES = /[",\r\n]/;

/** First characters that make a spreadsheet program treat a cell as a formula. */
const FORMULA_TRIGGER_START = /^[=+\-@\t\r]/;

/**
 * A text value made safe to open in a spreadsheet: when it starts with `=`, `+`, `-`,
 * `@`, a tab or a carriage return, a leading apostrophe makes the spreadsheet show it as
 * text instead of running it as a formula (CSV formula injection). Use it for text
 * values only — a number such as `-12.50` must stay a number.
 */
export function formulaSafeCsvText(value: string): string {
  return FORMULA_TRIGGER_START.test(value) ? `'${value}` : value;
}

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
