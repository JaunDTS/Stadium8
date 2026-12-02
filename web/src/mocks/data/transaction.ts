import type {
  TransactionRead,
  TransactionReadList,
} from '@/types/api-generated';

/**
 * Transaction lifecycle statuses (requirements §2.3): Imported → Approved / Rejected.
 * Only Imported transactions can be decided; a decision is final (BR1).
 */
export const TRANSACTION_STATUS_IMPORTED = 'Imported';
export const TRANSACTION_STATUS_APPROVED = 'Approved';
export const TRANSACTION_STATUS_REJECTED = 'Rejected';

/** The Approver's display name (FirstName + LastName from `userInfoFor('Approver')`). */
export const APPROVER_DISPLAY_NAME = 'Sarah Naidoo';
/** A second Approver, for decisions made by someone other than the signed-in user. */
export const OTHER_APPROVER_DISPLAY_NAME = 'Thabo Khumalo';
/** The File Importer's display name — the last change on a not-yet-decided transaction is its import. */
export const IMPORTER_DISPLAY_NAME = 'John Doe';

export const DEFAULT_REJECTION_REASON =
  'Amount does not match supporting document';

/**
 * One `GET /v1/transactions` entry, shaped like the API spec's `TransactionRead`.
 * Defaults to an undecided (Imported) debit from `documentation/transactions_2026-04-15.csv`
 * (file log Id 1). Dates use the API's `'YYYY-MM-DD HH:mm:ss'` form and are shown as returned.
 * `UserNote` is empty until a rejection records a reason.
 */
export const createTransaction = (
  overrides: Partial<TransactionRead> = {},
): TransactionRead => ({
  Id: 1,
  FileLogId: 1,
  FileName: 'transactions_2026-04-15.csv',
  Reference: 'TXN-20260415-0002',
  TransactionDate: '2026-04-15 08:34:00',
  AccountNumber: '1001-2034-5567',
  Description: 'Woolworths Sandton',
  Amount: 487.32,
  TransactionType: 'Debit',
  Currency: 'ZAR',
  Status: TRANSACTION_STATUS_IMPORTED,
  UserNote: '',
  LastChangedUser: IMPORTER_DISPLAY_NAME,
  LastChangedDate: '2026-04-15 17:52:00',
  ...overrides,
});

/** An Approved transaction: decided by `APPROVER_DISPLAY_NAME`, no reason recorded. */
export const createApprovedTransaction = (
  overrides: Partial<TransactionRead> = {},
): TransactionRead =>
  createTransaction({
    Status: TRANSACTION_STATUS_APPROVED,
    UserNote: '',
    LastChangedUser: APPROVER_DISPLAY_NAME,
    LastChangedDate: '2026-04-21 09:15:00',
    ...overrides,
  });

/** A Rejected transaction: decided by `APPROVER_DISPLAY_NAME` with `DEFAULT_REJECTION_REASON`. */
export const createRejectedTransaction = (
  overrides: Partial<TransactionRead> = {},
): TransactionRead =>
  createTransaction({
    Status: TRANSACTION_STATUS_REJECTED,
    UserNote: DEFAULT_REJECTION_REASON,
    LastChangedUser: APPROVER_DISPLAY_NAME,
    LastChangedDate: '2026-04-21 09:20:00',
    ...overrides,
  });

/**
 * Eight transactions from three files (file log Ids 6, 5 and 1 in `file-log.ts`), newest
 * TransactionDate first (the list's default sort). Every Reference, Description, Amount
 * and date is distinct so filtering or sorting on any column gives one checkable result.
 * Statuses: Imported ×5 (Ids 8, 7, 5, 3, 1), Approved ×2 (Ids 6, 2), Rejected ×1 (Id 4).
 * Approved Id 2 was decided by `OTHER_APPROVER_DISPLAY_NAME`. Includes a credit, an amount
 * over 1 000 (thousands separator) and a non-ZAR currency.
 */
export const createMixedTransactions = (): TransactionRead[] => [
  createTransaction({
    Id: 8,
    FileLogId: 6,
    FileName: 'transactions_2026-04-20.csv',
    Reference: 'TXN-20260420-0003',
    TransactionDate: '2026-04-20 09:48:00',
    AccountNumber: '1001-2034-5567',
    Description: 'Checkers Rosebank groceries',
    Amount: 912.45,
    LastChangedDate: '2026-04-20 10:31:00',
  }),
  createTransaction({
    Id: 7,
    FileLogId: 6,
    FileName: 'transactions_2026-04-20.csv',
    Reference: 'TXN-20260420-0001',
    TransactionDate: '2026-04-20 08:05:00',
    AccountNumber: '2002-8841-0093',
    Description: 'Consulting fee - Acme Ltd',
    Amount: 12500,
    TransactionType: 'Credit',
    Currency: 'USD',
    LastChangedDate: '2026-04-20 10:31:00',
  }),
  createApprovedTransaction({
    Id: 6,
    FileLogId: 5,
    FileName: 'transactions_2026-04-19.csv',
    Reference: 'TXN-20260419-0004',
    TransactionDate: '2026-04-19 14:22:00',
    AccountNumber: '1001-2034-5567',
    Description: 'City of Johannesburg rates',
    Amount: 1834.6,
  }),
  createTransaction({
    Id: 5,
    FileLogId: 5,
    FileName: 'transactions_2026-04-19.csv',
    Reference: 'TXN-20260419-0002',
    TransactionDate: '2026-04-19 07:58:00',
    AccountNumber: '1001-2034-5567',
    Description: 'Uber trip Sandton',
    Amount: 142.8,
    LastChangedDate: '2026-04-19 08:12:00',
  }),
  createRejectedTransaction({
    Id: 4,
    FileLogId: 5,
    FileName: 'transactions_2026-04-19.csv',
    Reference: 'TXN-20260419-0001',
    TransactionDate: '2026-04-19 07:30:00',
    AccountNumber: '1001-2034-5567',
    Description: 'Duplicate debit order - gym',
    Amount: 499,
  }),
  createTransaction({
    Id: 3,
    Reference: 'TXN-20260415-0005',
    TransactionDate: '2026-04-15 10:15:00',
    Description: 'Refund - Takealot order',
    Amount: 1299.99,
    TransactionType: 'Credit',
  }),
  createApprovedTransaction({
    Id: 2,
    Reference: 'TXN-20260415-0003',
    TransactionDate: '2026-04-15 09:05:00',
    Description: 'Engen Garage fuel',
    Amount: 650,
    LastChangedUser: OTHER_APPROVER_DISPLAY_NAME,
    LastChangedDate: '2026-04-16 11:40:00',
  }),
  createTransaction({ Id: 1 }),
];

/**
 * `count` undecided transactions from one file, newest first, each with a distinct
 * Reference, Description, Amount and date — for paging (default page size 20) and the
 * 50-row render budget. Ids run from `IMPORTED_TRANSACTIONS_FIRST_ID + count - 1` down to
 * `IMPORTED_TRANSACTIONS_FIRST_ID`, clear of `createMixedTransactions()` (Ids 1–8), so the two
 * sets combine into one list with unique Ids — as the real API always returns.
 */
export const IMPORTED_TRANSACTIONS_FIRST_ID = 101;

export const createImportedTransactions = (count: number): TransactionRead[] =>
  Array.from({ length: count }, (_unused, index) => {
    const sequence = count - index;
    const paddedSequence = String(sequence).padStart(4, '0');
    const minutesPastStart = sequence * 7;
    const hour = String(8 + Math.floor(minutesPastStart / 60)).padStart(2, '0');
    const minute = String(minutesPastStart % 60).padStart(2, '0');
    return createTransaction({
      Id: IMPORTED_TRANSACTIONS_FIRST_ID + sequence - 1,
      FileLogId: 2,
      FileName: 'transactions_2026-04-16.csv',
      Reference: `TXN-20260416-${paddedSequence}`,
      TransactionDate: `2026-04-16 ${hour}:${minute}:00`,
      Description: `Card purchase ${paddedSequence}`,
      Amount: 100 + sequence + sequence / 100,
      LastChangedDate: '2026-04-16 16:20:00',
    });
  });

/**
 * Records whose values need CSV escaping or show "—" on screen, with Ids starting at
 * `CSV_EDGE_CASE_TRANSACTIONS_FIRST_ID` — clear of `createMixedTransactions()` (1–8) and
 * `createImportedTransactions()` (101+), so all three sets combine with unique Ids.
 * Newest TransactionDate first, all dated 2026-04-21 (after every mixed record).
 * - Id 204: Description with a comma; Rejected with a reason containing a comma.
 * - Id 203: Description with double quotes; Approved; Amount over 1 000.
 * - Id 202: Description with accented letters (non-ASCII); Imported.
 * - Id 201: Description with a line break; Imported with empty UserNote,
 *   LastChangedUser and LastChangedDate (every decision cell shows "—").
 */
export const CSV_EDGE_CASE_TRANSACTIONS_FIRST_ID = 201;

export const DESCRIPTION_WITH_COMMA = 'Rent, April 2026 - Unit 4B';
export const DESCRIPTION_WITH_QUOTES = 'Invoice "INV-0042" settlement';
export const DESCRIPTION_WITH_ACCENTS = 'Café Société Crème brûlée';
export const DESCRIPTION_WITH_LINE_BREAK =
  'Transfer to savings\nmonthly top-up';
export const REJECTION_REASON_WITH_COMMA =
  'Duplicate payment, already settled on 2026-04-18';

export const createCsvEdgeCaseTransactions = (): TransactionRead[] => [
  createRejectedTransaction({
    Id: CSV_EDGE_CASE_TRANSACTIONS_FIRST_ID + 3,
    FileLogId: 7,
    FileName: 'transactions_2026-04-21.csv',
    Reference: 'TXN-20260421-0004',
    TransactionDate: '2026-04-21 15:40:00',
    AccountNumber: '3003-1120-7781',
    Description: DESCRIPTION_WITH_COMMA,
    Amount: 8750,
    UserNote: REJECTION_REASON_WITH_COMMA,
    LastChangedDate: '2026-04-22 09:05:00',
  }),
  createApprovedTransaction({
    Id: CSV_EDGE_CASE_TRANSACTIONS_FIRST_ID + 2,
    FileLogId: 7,
    FileName: 'transactions_2026-04-21.csv',
    Reference: 'TXN-20260421-0003',
    TransactionDate: '2026-04-21 13:10:00',
    AccountNumber: '3003-1120-7781',
    Description: DESCRIPTION_WITH_QUOTES,
    Amount: 2345.5,
    LastChangedDate: '2026-04-22 09:02:00',
  }),
  createTransaction({
    Id: CSV_EDGE_CASE_TRANSACTIONS_FIRST_ID + 1,
    FileLogId: 7,
    FileName: 'transactions_2026-04-21.csv',
    Reference: 'TXN-20260421-0002',
    TransactionDate: '2026-04-21 11:25:00',
    AccountNumber: '1001-2034-5567',
    Description: DESCRIPTION_WITH_ACCENTS,
    Amount: 86.4,
    TransactionType: 'Debit',
    Currency: 'EUR',
    LastChangedDate: '2026-04-21 16:00:00',
  }),
  createTransaction({
    Id: CSV_EDGE_CASE_TRANSACTIONS_FIRST_ID,
    FileLogId: 7,
    FileName: 'transactions_2026-04-21.csv',
    Reference: 'TXN-20260421-0001',
    TransactionDate: '2026-04-21 09:00:00',
    AccountNumber: '2002-8841-0093',
    Description: DESCRIPTION_WITH_LINE_BREAK,
    Amount: 3000,
    TransactionType: 'Credit',
    UserNote: '',
    LastChangedUser: '',
    LastChangedDate: '',
  }),
];

/**
 * Records whose text a spreadsheet would run as a formula (CSV formula injection), with
 * Ids starting at `FORMULA_LIKE_TRANSACTIONS_FIRST_ID` — clear of every other set, so they
 * combine with unique Ids. Newest TransactionDate first, all dated 2026-04-22.
 * - Id 303: Description starting with `=` that also holds quotes and commas; Imported.
 * - Id 302: Reference starting with `@`, Description starting with `+`; Rejected with a
 *   reason starting with `-`.
 * - Id 301: Description starting with a tab; a reversal with a negative Amount (a number,
 *   not text, so it is never treated as a formula).
 */
export const FORMULA_LIKE_TRANSACTIONS_FIRST_ID = 301;

export const DESCRIPTION_STARTING_WITH_EQUALS =
  '=HYPERLINK("http://example.test","Refund")';
export const REFERENCE_STARTING_WITH_AT = '@TXN-20260422-0002';
export const DESCRIPTION_STARTING_WITH_PLUS = '+27 11 555 0100 airtime';
export const REJECTION_REASON_STARTING_WITH_MINUS = '-1 day late';
export const DESCRIPTION_STARTING_WITH_TAB = '\tReversal memo';

export const createFormulaLikeTransactions = (): TransactionRead[] => [
  createTransaction({
    Id: FORMULA_LIKE_TRANSACTIONS_FIRST_ID + 2,
    FileLogId: 8,
    FileName: 'transactions_2026-04-22.csv',
    Reference: 'TXN-20260422-0003',
    TransactionDate: '2026-04-22 11:00:00',
    Description: DESCRIPTION_STARTING_WITH_EQUALS,
    Amount: 10,
    LastChangedDate: '2026-04-22 12:00:00',
  }),
  createRejectedTransaction({
    Id: FORMULA_LIKE_TRANSACTIONS_FIRST_ID + 1,
    FileLogId: 8,
    FileName: 'transactions_2026-04-22.csv',
    Reference: REFERENCE_STARTING_WITH_AT,
    TransactionDate: '2026-04-22 10:00:00',
    Description: DESCRIPTION_STARTING_WITH_PLUS,
    Amount: 25,
    UserNote: REJECTION_REASON_STARTING_WITH_MINUS,
    LastChangedDate: '2026-04-22 13:00:00',
  }),
  createTransaction({
    Id: FORMULA_LIKE_TRANSACTIONS_FIRST_ID,
    FileLogId: 8,
    FileName: 'transactions_2026-04-22.csv',
    Reference: 'TXN-20260422-0001',
    TransactionDate: '2026-04-22 09:00:00',
    Description: DESCRIPTION_STARTING_WITH_TAB,
    Amount: -45.5,
    TransactionType: 'Credit',
    LastChangedDate: '2026-04-22 12:00:00',
  }),
];

/** `GET /v1/transactions` body. Defaults to the mixed-status list; pass `[]` for the empty list. */
export const createTransactionList = (
  transactions: TransactionRead[] = createMixedTransactions(),
): TransactionReadList => ({
  Transactions: transactions,
});

/** Count of undecided transactions — what the "Transactions" nav badge shows. */
export const countImportedTransactions = (
  transactions: TransactionRead[],
): number =>
  transactions.filter(
    (transaction) => transaction.Status === TRANSACTION_STATUS_IMPORTED,
  ).length;
