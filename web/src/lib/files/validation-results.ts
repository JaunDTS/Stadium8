import { numericSortValue, type SortValue } from '@/lib/list/sorting';
import type { ColumnList, ValidationErrors } from '@/types/api-generated';
import type {
  ColumnAlignment,
  FailedRecord,
  FailedRecordValue,
  ValidationColumn,
} from '@/types/validation-results';

/** Shown for a value the uploaded record left empty (design). */
export const EMPTY_VALUE_TEXT = '(empty)';

const INVALID_REASON_COLUMN = 'invalidreason';

export const UNREADABLE_VALIDATION_RESULTS_MESSAGE =
  'The validation results the back-end sent could not be read.';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function failedRecordValueOf(value: unknown): FailedRecordValue | undefined {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value ?? undefined;
  }
  return JSON.stringify(value);
}

/**
 * The failed records inside `ValidationErrors.JsonArray`, a JSON array sent as a string.
 * No array (or an empty one) means no record failed. Throws when the text isn't a JSON
 * array, so the screen reports it rather than claiming every record passed.
 */
export function parseFailedRecords(
  validationErrors: ValidationErrors | undefined,
): FailedRecord[] {
  const jsonArray = validationErrors?.ValidationErrors?.JsonArray;
  if (!jsonArray?.trim()) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonArray);
  } catch {
    throw new Error(UNREADABLE_VALIDATION_RESULTS_MESSAGE);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(UNREADABLE_VALIDATION_RESULTS_MESSAGE);
  }

  return parsed.filter(isPlainObject).map((record) => {
    const failedRecord: FailedRecord = {};
    for (const [columnName, value] of Object.entries(record)) {
      failedRecord[columnName] = failedRecordValueOf(value);
    }
    return failedRecord;
  });
}

function alignmentOf(cellAlignment: string | undefined): ColumnAlignment {
  const alignment = cellAlignment?.trim().toLowerCase();
  return alignment === 'right' || alignment === 'center' ? alignment : 'left';
}

/**
 * The columns the validation table shows, in the back-end's order: hidden columns
 * (`Visible: false`) and columns without a field `Name` are left out.
 */
export function visibleValidationColumns(
  columnList: ColumnList | undefined,
): ValidationColumn[] {
  return (columnList?.ColumnList ?? []).flatMap((column) => {
    const name = column.Name?.trim();
    if (!name || column.Visible === false) return [];
    const alignment = alignmentOf(column.CellAlignment);
    return [
      {
        name,
        label: column.HeaderText?.trim() || name,
        alignment,
        isNumeric:
          alignment === 'right' ||
          column.CellDisplay?.trim().toLowerCase() === 'number',
        isInvalidReason: name.toLowerCase() === INVALID_REASON_COLUMN,
      },
    ];
  });
}

const RECORD_FLAG_FIELD = 'IsValid';

/**
 * Columns for failed records when the back-end defines no visible column: every field
 * the records carry (except the `IsValid` flag), in the order they first appear, so a
 * failed record is never shown as an empty row.
 */
export function columnsFromFailedRecords(
  failedRecords: readonly FailedRecord[],
): ValidationColumn[] {
  const fieldNames = new Set<string>();
  for (const record of failedRecords) {
    for (const fieldName of Object.keys(record)) {
      if (fieldName !== RECORD_FLAG_FIELD) fieldNames.add(fieldName);
    }
  }
  return [...fieldNames].map((name) => ({
    name,
    label: name,
    alignment: 'left',
    isNumeric: false,
    isInvalidReason: name.toLowerCase() === INVALID_REASON_COLUMN,
  }));
}

/** A record's value as shown in its cell; an empty value reads "(empty)". */
export function displayTextOf(value: FailedRecordValue | undefined): string {
  if (value === null || value === undefined) return EMPTY_VALUE_TEXT;
  const text = String(value);
  return text.trim() ? text : EMPTY_VALUE_TEXT;
}

/** What a column sorts on: numeric columns as numbers where the value is one, else text. */
export function sortValueOfCell(
  value: FailedRecordValue | undefined,
  isNumeric: boolean,
): SortValue {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  if (!text) return undefined;
  return isNumeric ? (numericSortValue(text) ?? text) : text;
}
