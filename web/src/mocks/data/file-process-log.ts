import type { FileProcessLog, FileProcessLogList } from '@/types/api-generated';

import {
  FILE_STATUS_FAULTED,
  FILE_STATUS_FINISHED,
  FILE_STATUS_RUNNING,
} from './file-log';

/**
 * One processing step from `GET /v1/file-process-logs/{LogId}`, shaped like the live
 * back-end's reply: `StartDate` / `EndDate` are LOCAL wall-clock times with
 * milliseconds (shown as-is, "YYYY-MM-DD HH:mm"), and `ActivityName` /
 * `LastExecutedActivityName` may contain a line break ("Is Data\nValid?").
 */
export const createFileProcessLog = (
  overrides: Partial<FileProcessLog> = {},
): FileProcessLog => ({
  FileName: 'transactions_2026-04-15.csv',
  ActivityName: 'Start',
  DecisionResult: '',
  LastExecutedActivityName: 'End',
  StartDate: '2026-04-15 19:52:58.443',
  EndDate: '2026-04-15 19:52:58.450',
  ...overrides,
});

interface StepTiming {
  ActivityName: string;
  DecisionResult: string;
  StartDate: string;
  EndDate: string;
}

/**
 * The live back-end's FileImport process, in the order the steps RUN (oldest first).
 * Most steps start within the same second, so only the milliseconds tell them apart.
 */
const STEPS_IN_RUN_ORDER: readonly StepTiming[] = [
  {
    ActivityName: 'Start',
    DecisionResult: '',
    StartDate: '2026-04-15 19:52:58.443',
    EndDate: '2026-04-15 19:52:58.450',
  },
  {
    ActivityName: 'RegisterFile',
    DecisionResult: '',
    StartDate: '2026-04-15 19:52:58.452',
    EndDate: '2026-04-15 19:52:58.470',
  },
  {
    ActivityName: 'ValidateFileDuplicate',
    DecisionResult: '',
    StartDate: '2026-04-15 19:52:58.472',
    EndDate: '2026-04-15 19:52:58.520',
  },
  {
    ActivityName: 'Validation\nPassed?',
    DecisionResult: 'Yes',
    StartDate: '2026-04-15 19:52:58.522',
    EndDate: '2026-04-15 19:52:58.525',
  },
  {
    ActivityName: 'Import',
    DecisionResult: '',
    StartDate: '2026-04-15 19:52:58.527',
    EndDate: '2026-04-15 19:52:58.610',
  },
  {
    ActivityName: 'Transform',
    DecisionResult: '',
    StartDate: '2026-04-15 19:52:58.612',
    EndDate: '2026-04-15 19:52:58.700',
  },
  {
    ActivityName: 'Validate',
    DecisionResult: '',
    StartDate: '2026-04-15 19:52:58.702',
    EndDate: '2026-04-15 19:52:59.790',
  },
  {
    ActivityName: 'Is Data\nValid?',
    DecisionResult: 'Yes',
    StartDate: '2026-04-15 19:52:59.797',
    EndDate: '2026-04-15 19:52:59.800',
  },
  {
    ActivityName: 'Load',
    DecisionResult: '',
    StartDate: '2026-04-15 19:52:59.817',
    EndDate: '2026-04-15 19:53:00.013',
  },
  {
    ActivityName: 'End',
    DecisionResult: '',
    StartDate: '2026-04-15 19:53:00.015',
    EndDate: '2026-04-15 19:53:00.020',
  },
];

const stepsUpTo = (activityName: string): StepTiming[] =>
  STEPS_IN_RUN_ORDER.slice(
    0,
    STEPS_IN_RUN_ORDER.findIndex((step) => step.ActivityName === activityName) +
      1,
  );

/** The steps a file in `status` has run, oldest first. */
function stepsInRunOrderFor(status: string): StepTiming[] {
  if (status === FILE_STATUS_RUNNING) {
    // Still validating: the Validate step has started but not ended.
    return stepsUpTo('Validate').map((step) =>
      step.ActivityName === 'Validate' ? { ...step, EndDate: '' } : step,
    );
  }
  if (status === FILE_STATUS_FAULTED) {
    // Records failed validation, so the data check said No and the process stopped.
    return stepsUpTo('Is Data\nValid?').map((step) =>
      step.ActivityName === 'Is Data\nValid?'
        ? { ...step, DecisionResult: 'No' }
        : step,
    );
  }
  return [...STEPS_IN_RUN_ORDER];
}

/**
 * The processing steps for a file in `status` (a `FILE_STATUS_*` value; any other
 * status gets the full finished run), returned NEWEST FIRST as the live back-end
 * sends them. Every step carries the file's last executed activity.
 */
export const createFileProcessSteps = (
  status: string = FILE_STATUS_FINISHED,
  fileName = 'transactions_2026-04-15.csv',
): FileProcessLog[] => {
  const stepsInRunOrder = stepsInRunOrderFor(status);
  const lastActivity =
    stepsInRunOrder[stepsInRunOrder.length - 1]?.ActivityName ?? '';
  return stepsInRunOrder
    .map((step) =>
      createFileProcessLog({
        ...step,
        FileName: fileName,
        LastExecutedActivityName: lastActivity,
      }),
    )
    .reverse();
};

/** `GET /v1/file-process-logs/{LogId}` body. Defaults to a finished file's steps, newest first. */
export const createFileProcessLogList = (
  steps: FileProcessLog[] = createFileProcessSteps(),
): FileProcessLogList => ({
  FileLog: steps,
});
