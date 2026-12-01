import type { ValidationErrors } from '@/types/api-generated';

/**
 * One failed record inside `ValidationErrors.JsonArray`, after `JSON.parse`.
 * The spec types `JsonArray` only as a string, so this element shape comes from
 * the brief's Data Model: every value is a string exactly as uploaded (so an
 * invalid amount or date survives), `IsValid` is always `false`.
 */
export interface ValidationErrorRecord {
  Reference: string;
  TransactionDate: string;
  AccountNumber: string;
  Description: string;
  Amount: string;
  TransactionType: string;
  Currency: string;
  IsValid: boolean;
  InvalidReason: string;
}

/** A failed record from `transactions_2026-04-15.csv`. Defaults to a bad transaction type. */
export const createValidationErrorRecord = (
  overrides: Partial<ValidationErrorRecord> = {},
): ValidationErrorRecord => ({
  Reference: 'TXN-20260415-0002',
  TransactionDate: '2026/04/15 08:34',
  AccountNumber: '1001-2034-5567',
  Description: 'Woolworths Sandton',
  Amount: '487.32',
  TransactionType: 'X',
  Currency: 'ZAR',
  IsValid: false,
  InvalidReason: 'TransactionType must be C or D.',
  ...overrides,
});

/**
 * Three distinct failed records — one with an empty `Amount`, which the panel
 * shows as "(empty)".
 */
export const createValidationErrorRecords = (): ValidationErrorRecord[] => [
  createValidationErrorRecord(),
  createValidationErrorRecord({
    Reference: 'TXN-20260415-0007',
    TransactionDate: '2026/04/15 11:03',
    Description: 'Bank charges',
    Amount: '',
    TransactionType: 'D',
    InvalidReason: 'Amount is required.',
  }),
  createValidationErrorRecord({
    Reference: 'TXN-20260415-0016',
    TransactionDate: '2026/04/15 15:47',
    Description: 'EFT received - Invoice 4521',
    Amount: '8750',
    TransactionType: 'C',
    Currency: 'US',
    InvalidReason: 'Currency must be a three-letter code.',
  }),
];

/**
 * `GET /v1/files/validation-errors?FileLogId=` body. The records arrive as ONE
 * JSON array string (`ValidationErrors.JsonArray`) that the app must parse.
 * Pass `[]` for a file whose records all passed.
 */
export const createValidationErrors = (
  records: ValidationErrorRecord[] = createValidationErrorRecords(),
): ValidationErrors => ({
  ValidationErrors: {
    JsonArray: JSON.stringify(records),
  },
});
