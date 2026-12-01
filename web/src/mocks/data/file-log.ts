import type { FileLog, FileLogList } from '@/types/api-generated';

/**
 * File status samples from the prototype. The back-end does not enumerate
 * `CurrentStatus` (brief R9/BR7) — the app must show any value as returned and
 * give an unknown value a neutral badge.
 */
export const FILE_STATUS_IMPORT_SUCCESSFUL = 'Import successful';
export const FILE_STATUS_VALIDATION_FAILED = 'Validation failed';
export const FILE_STATUS_VALIDATING = 'Validating';

/**
 * One `GET /v1/file-logs` entry. Defaults to an imported copy of
 * `documentation/transactions_2026-04-15.csv` (20 records).
 * `RecordCount` is a string in the API, not a number.
 */
export const createFileLog = (overrides: Partial<FileLog> = {}): FileLog => ({
  Id: 1,
  ProcessDate: '2026-04-15 17:52:00',
  SettingId: 1,
  SettingName: 'Bank transactions import',
  ProcessInstanceId: '8f2c4e1a-3b7d-4c9e-a6f0-1d2e3f4a5b6c',
  CurrentFolder: '/imports/transactions/processed',
  CurrentFileName: 'transactions_2026-04-15.csv',
  FileHash: '9b74c9897bac770ffc029102a200c5de',
  RecordCount: '20',
  Direction: 'Inbound',
  CurrentStatus: FILE_STATUS_IMPORT_SUCCESSFUL,
  LastExecutedActivityName: 'Import transactions',
  ProcessDefinitionId: 'TransactionImport:1:4',
  ProcessName: 'Transaction import',
  IsActive: true,
  BulkErrorFile: '',
  HasBulkErrorFile: 'No',
  ...overrides,
});

/**
 * A file log with two files per sample status, newest first (the log's default
 * sort is Process date descending). Every name, date and count is distinct so
 * sorting on any column gives a single, checkable order.
 */
export const createMixedFileLogEntries = (): FileLog[] => [
  createFileLog({
    Id: 6,
    ProcessDate: '2026-04-20 10:31:00',
    CurrentFileName: 'transactions_2026-04-20.csv',
    RecordCount: '31',
    CurrentStatus: FILE_STATUS_VALIDATING,
    LastExecutedActivityName: 'Validate records',
    CurrentFolder: '/imports/transactions/incoming',
  }),
  createFileLog({
    Id: 5,
    ProcessDate: '2026-04-19 08:12:00',
    CurrentFileName: 'transactions_2026-04-19.csv',
    RecordCount: '12',
    CurrentStatus: FILE_STATUS_IMPORT_SUCCESSFUL,
  }),
  createFileLog({
    Id: 4,
    ProcessDate: '2026-04-18 13:42:00',
    CurrentFileName: 'transactions_2026-04-18.csv',
    RecordCount: '27',
    CurrentStatus: FILE_STATUS_VALIDATION_FAILED,
    LastExecutedActivityName: 'Validate records',
    CurrentFolder: '/imports/transactions/failed',
  }),
  createFileLog({
    Id: 3,
    ProcessDate: '2026-04-17 09:05:00',
    CurrentFileName: 'transactions_2026-04-17.txt',
    RecordCount: '8',
    CurrentStatus: FILE_STATUS_VALIDATION_FAILED,
    LastExecutedActivityName: 'Validate records',
    CurrentFolder: '/imports/transactions/failed',
  }),
  createFileLog({
    Id: 2,
    ProcessDate: '2026-04-16 16:20:00',
    CurrentFileName: 'transactions_2026-04-16.csv',
    RecordCount: '45',
    CurrentStatus: FILE_STATUS_VALIDATING,
    LastExecutedActivityName: 'Duplicate file check',
    CurrentFolder: '/imports/transactions/incoming',
  }),
  createFileLog({ Id: 1 }),
];

/** `GET /v1/file-logs` body. Defaults to the mixed-status list; pass `[]` for the empty log. */
export const createFileLogList = (
  entries: FileLog[] = createMixedFileLogEntries(),
): FileLogList => ({
  FileLog: entries,
});
