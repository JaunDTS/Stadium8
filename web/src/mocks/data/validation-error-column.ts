import type { ColumnDefinition, ColumnList } from '@/types/api-generated';

/**
 * One column definition from `GET /v1/files/validation-errors/columns`.
 * Field names are the API's (`HeaderText`, `CellAlignment`), not the prototype's
 * (`Label`, `Alignment`); `CellAlignment` values follow the spec example (`left` / `right`).
 */
export const createValidationErrorColumn = (
  overrides: Partial<ColumnDefinition> = {},
): ColumnDefinition => ({
  Name: 'Reference',
  HeaderText: 'Reference',
  Visible: true,
  CellAlignment: 'left',
  CellDisplay: 'text',
  Classes: 'col-reference',
  ...overrides,
});

/**
 * The validation table's column set (prototype sample, matching the upload file's
 * fields): `Amount` is right-aligned and `IsValid` is hidden.
 */
export const createValidationErrorColumns = (): ColumnDefinition[] => [
  createValidationErrorColumn(),
  createValidationErrorColumn({
    Name: 'TransactionDate',
    HeaderText: 'Transaction date',
    Classes: 'col-transaction-date',
  }),
  createValidationErrorColumn({
    Name: 'AccountNumber',
    HeaderText: 'Account number',
    Classes: 'col-account-number',
  }),
  createValidationErrorColumn({
    Name: 'Description',
    HeaderText: 'Description',
    Classes: 'col-description',
  }),
  createValidationErrorColumn({
    Name: 'Amount',
    HeaderText: 'Amount',
    CellAlignment: 'right',
    CellDisplay: 'number',
    Classes: 'col-amount',
  }),
  createValidationErrorColumn({
    Name: 'TransactionType',
    HeaderText: 'Type',
    Classes: 'col-transaction-type',
  }),
  createValidationErrorColumn({
    Name: 'Currency',
    HeaderText: 'Currency',
    Classes: 'col-currency',
  }),
  createValidationErrorColumn({
    Name: 'IsValid',
    HeaderText: 'Is valid',
    Visible: false,
    CellDisplay: 'boolean',
    Classes: 'col-is-valid',
  }),
  createValidationErrorColumn({
    Name: 'InvalidReason',
    HeaderText: 'Invalid reason',
    Classes: 'col-invalid-reason',
  }),
];

/** `GET /v1/files/validation-errors/columns?FileLogId=` body. */
export const createValidationErrorColumnList = (
  columns: ColumnDefinition[] = createValidationErrorColumns(),
): ColumnList => ({
  ColumnList: columns,
});
