import type { FileLog, FileLogList } from '@/types/api-generated';

/**
 * The file statuses the real back-end returns (confirmed 2026-12-02, brief Notes #2).
 * Running = still processing (warning, re-checked automatically); Finished = success;
 * Suspended = warning (not re-checked); Faulted = error; Cancelled = neutral. Any other
 * value is still shown as returned, with a neutral badge (R9/BR7).
 */
export const FILE_STATUS_RUNNING = 'Running';
export const FILE_STATUS_FINISHED = 'Finished';
export const FILE_STATUS_SUSPENDED = 'Suspended';
export const FILE_STATUS_FAULTED = 'Faulted';
export const FILE_STATUS_CANCELLED = 'Cancelled';

/**
 * One `GET /v1/file-logs` entry, shaped like the live back-end's reply. Defaults to a
 * finished import of `documentation/transactions_2026-04-15.csv` (20 records).
 * - `ProcessDate` is UTC with NO zone marker ("2026-04-15 17:52:00" means 17:52 UTC);
 *   the app shows it in the viewer's local time.
 * - `RecordCount` is a string in the API, not a number.
 * - `IsActive` is a boolean; the back-end sets duplicate uploads aside as inactive.
 */
export const createFileLog = (overrides: Partial<FileLog> = {}): FileLog => ({
  Id: 1,
  ProcessDate: '2026-04-15 17:52:00',
  SettingId: 1,
  SettingName: 'Bank transactions import',
  ProcessInstanceId: '6c84da20439b4b49a085aecb62de78f3',
  CurrentFolder: 'C:\\DigiataFileProcessing\\Test\\Input\\Backup',
  CurrentFileName: 'transactions_2026-04-15.csv',
  FileHash: '[18,108,77,10,27,14,94,194,45,143,43,166,228,156,49,167]',
  RecordCount: '20',
  Direction: 'In',
  CurrentStatus: FILE_STATUS_FINISHED,
  LastExecutedActivityName: 'End',
  ProcessDefinitionId: '_rYM2QSptED6S9JIOwDh2ow',
  ProcessName: 'FileImport',
  IsActive: true,
  HasBulkErrorFile: 'No',
  ...overrides,
});

/**
 * Six ACTIVE files, newest first (the log's default sort is Process date descending).
 * Every name, date and count is distinct so sorting on any column gives a single,
 * checkable order. Statuses: Running ×2, Finished ×2, Faulted ×2 (Id 4 has failed
 * records; Id 3 faulted at Load with none listed, like the live back-end's file 7).
 */
export const createMixedFileLogEntries = (): FileLog[] => [
  createFileLog({
    Id: 6,
    ProcessDate: '2026-04-20 10:31:00',
    CurrentFileName: 'transactions_2026-04-20.csv',
    RecordCount: '31',
    CurrentStatus: FILE_STATUS_RUNNING,
    LastExecutedActivityName: 'Validate',
    CurrentFolder: 'C:\\DigiataFileProcessing\\Test\\Input',
  }),
  createFileLog({
    Id: 5,
    ProcessDate: '2026-04-19 08:12:00',
    CurrentFileName: 'transactions_2026-04-19.csv',
    RecordCount: '12',
    CurrentStatus: FILE_STATUS_FINISHED,
  }),
  createFileLog({
    Id: 4,
    ProcessDate: '2026-04-18 13:42:00',
    CurrentFileName: 'transactions_2026-04-18.csv',
    RecordCount: '27',
    CurrentStatus: FILE_STATUS_FAULTED,
    LastExecutedActivityName: 'Is Data\nValid?',
  }),
  createFileLog({
    Id: 3,
    ProcessDate: '2026-04-17 09:05:00',
    CurrentFileName: 'transactions_2026-04-17.txt',
    RecordCount: '8',
    CurrentStatus: FILE_STATUS_FAULTED,
    LastExecutedActivityName: 'Load',
  }),
  createFileLog({
    Id: 2,
    ProcessDate: '2026-04-16 16:20:00',
    CurrentFileName: 'transactions_2026-04-16.csv',
    RecordCount: '45',
    CurrentStatus: FILE_STATUS_RUNNING,
    LastExecutedActivityName: 'ValidateFileDuplicate',
    CurrentFolder: 'C:\\DigiataFileProcessing\\Test\\Input',
  }),
  createFileLog({ Id: 1 }),
];

/**
 * One INACTIVE file: a second upload of `transactions_2026-04-19.csv` that the back-end
 * detected as a duplicate during processing and set aside. Its Process date falls
 * between Id 6 and Id 5, so a merged newest-first log lists it second.
 */
export const createInactiveFileLogEntries = (): FileLog[] => [
  createFileLog({
    Id: 9,
    ProcessDate: '2026-04-19 11:00:00',
    CurrentFileName: 'transactions_2026-04-19_2.csv',
    RecordCount: '12',
    CurrentStatus: FILE_STATUS_FAULTED,
    LastExecutedActivityName: 'ValidateFileDuplicate',
    IsActive: false,
  }),
];

/** `GET /v1/file-logs` body. Defaults to the mixed-status active list; pass `[]` for the empty log. */
export const createFileLogList = (
  entries: FileLog[] = createMixedFileLogEntries(),
): FileLogList => ({
  FileLog: entries,
});

/**
 * `GET /v1/file-logs?IsActive=` body as the back-end filters it: `'No'` answers the
 * inactive entries of `entries`, any other value (the required `'Yes'`) the active ones.
 * The app asks with both values and lists the two answers together.
 */
export const createFileLogListFor = (
  isActiveQuery: unknown,
  entries: FileLog[] = createMixedFileLogEntries(),
): FileLogList => {
  const wantsInactive = isActiveQuery === 'No';
  return createFileLogList(
    entries.filter((entry) => (entry.IsActive === false) === wantsInactive),
  );
};
