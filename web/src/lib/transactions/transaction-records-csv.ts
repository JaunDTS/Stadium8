import { csvTextOf, formulaSafeCsvText } from '@/lib/csv/csv-text';
import type { TransactionRead } from '@/types/api-generated';

/** The exported columns, in the file's order (brief § Data Model, CSV export row). */
const CSV_COLUMNS = [
  'Reference',
  'TransactionDate',
  'FileName',
  'AccountNumber',
  'Description',
  'TransactionType',
  'Currency',
  'Amount',
  'Status',
  'UserNote',
  'LastChangedUser',
  'LastChangedDate',
] as const satisfies readonly (keyof TransactionRead)[];

type CsvColumn = (typeof CSV_COLUMNS)[number];

/**
 * Amount with two decimals and no thousands separator; every other value as returned,
 * except that text a spreadsheet would run as a formula gets a leading apostrophe.
 */
function csvValueOf(record: TransactionRead, column: CsvColumn): string {
  if (column === 'Amount') {
    return typeof record.Amount === 'number' ? record.Amount.toFixed(2) : '';
  }
  return formulaSafeCsvText(record[column] ?? '');
}

/**
 * The CSV text for exported transaction records: the header row, then one row per
 * record in the order given (the list's current sort order).
 */
export function transactionRecordsCsvText(
  records: readonly TransactionRead[],
): string {
  return csvTextOf([
    CSV_COLUMNS,
    ...records.map((record) =>
      CSV_COLUMNS.map((column) => csvValueOf(record, column)),
    ),
  ]);
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** `transaction-records-YYYYMMDD-HHMM.csv`, in the browser's local time at `exportedAt`. */
export function transactionRecordsExportFileName(exportedAt: Date): string {
  const date = `${exportedAt.getFullYear()}${twoDigits(exportedAt.getMonth() + 1)}${twoDigits(exportedAt.getDate())}`;
  const time = `${twoDigits(exportedAt.getHours())}${twoDigits(exportedAt.getMinutes())}`;
  return `transaction-records-${date}-${time}.csv`;
}
