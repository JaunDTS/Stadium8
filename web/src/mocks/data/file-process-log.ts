import type { FileProcessLog, FileProcessLogList } from '@/types/api-generated';

import {
  FILE_STATUS_IMPORT_SUCCESSFUL,
  FILE_STATUS_VALIDATING,
  FILE_STATUS_VALIDATION_FAILED,
} from './file-log';

/** One processing step from `GET /v1/file-process-logs/{LogId}`. */
export const createFileProcessLog = (
  overrides: Partial<FileProcessLog> = {},
): FileProcessLog => ({
  FileName: 'transactions_2026-04-15.csv',
  ActivityName: 'Receive file',
  DecisionResult: 'Received',
  LastExecutedActivityName: 'Import transactions',
  StartDate: '2026-04-15 17:52:00',
  EndDate: '2026-04-15 17:52:00',
  ...overrides,
});

type FileStatusSample =
  | typeof FILE_STATUS_IMPORT_SUCCESSFUL
  | typeof FILE_STATUS_VALIDATION_FAILED
  | typeof FILE_STATUS_VALIDATING;

/**
 * The processing steps for a file in one of the sample statuses (prototype step
 * names). A validating file's last step is still running, so its `EndDate` is empty.
 */
export const createFileProcessSteps = (
  status: FileStatusSample = FILE_STATUS_IMPORT_SUCCESSFUL,
  fileName = 'transactions_2026-04-15.csv',
): FileProcessLog[] => {
  const lastActivity =
    status === FILE_STATUS_IMPORT_SUCCESSFUL
      ? 'Import transactions'
      : 'Validate records';
  const step = (overrides: Partial<FileProcessLog>) =>
    createFileProcessLog({
      FileName: fileName,
      LastExecutedActivityName: lastActivity,
      ...overrides,
    });

  const receivedSteps = [
    step({
      ActivityName: 'Receive file',
      DecisionResult: 'Received',
      StartDate: '2026-04-15 17:52:00',
      EndDate: '2026-04-15 17:52:00',
    }),
    step({
      ActivityName: 'Duplicate file check',
      DecisionResult: 'Not a duplicate',
      StartDate: '2026-04-15 17:52:00',
      EndDate: '2026-04-15 17:53:00',
    }),
  ];

  if (status === FILE_STATUS_VALIDATING) {
    return [
      ...receivedSteps,
      step({
        ActivityName: 'Validate records',
        DecisionResult: 'In progress',
        StartDate: '2026-04-15 17:53:00',
        EndDate: '',
      }),
    ];
  }

  if (status === FILE_STATUS_VALIDATION_FAILED) {
    return [
      ...receivedSteps,
      step({
        ActivityName: 'Validate records',
        DecisionResult: '3 records failed validation',
        StartDate: '2026-04-15 17:53:00',
        EndDate: '2026-04-15 17:54:00',
      }),
    ];
  }

  return [
    ...receivedSteps,
    step({
      ActivityName: 'Validate records',
      DecisionResult: 'All records valid',
      StartDate: '2026-04-15 17:53:00',
      EndDate: '2026-04-15 17:54:00',
    }),
    step({
      ActivityName: 'Import transactions',
      DecisionResult: '20 transactions imported',
      StartDate: '2026-04-15 17:54:00',
      EndDate: '2026-04-15 17:55:00',
    }),
  ];
};

/** `GET /v1/file-process-logs/{LogId}` body. Defaults to an imported file's steps. */
export const createFileProcessLogList = (
  steps: FileProcessLog[] = createFileProcessSteps(),
): FileProcessLogList => ({
  FileLog: steps,
});
