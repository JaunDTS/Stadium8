/**
 * The generated API types know `ValidationErrors.JsonArray` only as a string. These are
 * the shapes the app reads out of it and out of the column definitions.
 */

/** One value of a failed record as the back-end sent it (strings exactly as uploaded). */
export type FailedRecordValue = string | number | boolean | null;

/**
 * One failed record from `ValidationErrors.JsonArray` after parsing: its values keyed
 * by column `Name` (e.g. `Reference`, `Amount`, `InvalidReason`), plus `IsValid`.
 */
export interface FailedRecord {
  IsValid?: boolean;
  [columnName: string]: FailedRecordValue | undefined;
}

export type ColumnAlignment = 'left' | 'center' | 'right';

/** A column the validation table shows, from one visible `ColumnDefinition`. */
export interface ValidationColumn {
  /** The record field it shows (`ColumnDefinition.Name`). */
  name: string;
  /** Its heading (`ColumnDefinition.HeaderText`, or the name when the back-end sends none). */
  label: string;
  alignment: ColumnAlignment;
  /** Sorts as a number (a numeric or right-aligned column such as Amount). */
  isNumeric: boolean;
  /** The column holding why the record failed, shown bold in the error colour. */
  isInvalidReason: boolean;
}
