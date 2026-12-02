'use client';

import { useId, useMemo } from 'react';
import { CircleAlert } from 'lucide-react';

import { ListPager } from '@/components/list/ListPager';
import { SortableTableHead } from '@/components/list/SortableTableHead';
import { useListView } from '@/components/list/useListView';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useApiData } from '@/hooks/useApiData';
import { useRecheckWhile } from '@/hooks/useRecheckWhile';
import { getFileProcessLogs } from '@/lib/api/endpoints';
import { isAPIError } from '@/lib/api/error-messages';
import { formatDateTime, parseBackendDateTime } from '@/lib/format/date-time';
import { singleLineText } from '@/lib/format/text';
import type { CountNoun } from '@/lib/list/paging';
import type { SortState, SortValue } from '@/lib/list/sorting';
import type { FileProcessLog } from '@/types/api-generated';

const STEP_NOUN: CountNoun = { singular: 'step', plural: 'steps' };

const NO_STEPS: readonly FileProcessLog[] = [];

/** Shown for a value the back-end left empty, e.g. the End of a step still running. */
const NO_VALUE = '—';

type StepColumn = 'activity' | 'decisionResult' | 'start' | 'end';

/** An activity name with its line breaks ("Is Data\nValid?") read as spaces. */
const activityNameOf = (step: FileProcessLog) =>
  singleLineText(step.ActivityName ?? '');

// Start / End are the back-end's local wall-clock times, to the millisecond.
const SORT_VALUE_OF: Record<StepColumn, (step: FileProcessLog) => SortValue> = {
  activity: activityNameOf,
  decisionResult: (step) => step.DecisionResult,
  start: (step) => parseBackendDateTime(step.StartDate)?.getTime(),
  end: (step) => parseBackendDateTime(step.EndDate)?.getTime(),
};

/**
 * The order the steps ran in. The back-end sends them newest first, so they are listed
 * oldest first before sorting: steps that start in the same millisecond then keep run order.
 */
const IN_RUN_ORDER: SortState<StepColumn> = {
  column: 'start',
  direction: 'ascending',
};

const COLUMNS: { key: StepColumn; label: string }[] = [
  { key: 'activity', label: 'Activity' },
  { key: 'decisionResult', label: 'Decision result' },
  { key: 'start', label: 'Start' },
  { key: 'end', label: 'End' },
];

const textOrNoValue = (text: string | undefined) => text?.trim() || NO_VALUE;

const dateTimeOrNoValue = (value: string | undefined) =>
  textOrNoValue(formatDateTime(value));

interface ProcessingStepsProps {
  /** The file log entry's `Id`. */
  fileId: number;
  /** The back-end is still processing the file, so its steps are re-checked every few seconds. */
  isStillProcessing?: boolean;
}

/**
 * A file's processing steps (Activity, Decision result, Start, End), sortable on any
 * column and paged like every other list. Every file opens on its steps in run order;
 * a sort picked for one file isn't carried to the next.
 */
export function ProcessingSteps({
  fileId,
  isStillProcessing = false,
}: ProcessingStepsProps) {
  const headingId = useId();
  const { state, reload, refresh } = useApiData(
    () => getFileProcessLogs(fileId),
    fileId,
  );
  useRecheckWhile(isStillProcessing, refresh, { recheckWhenDone: true });
  const stepsNewestFirst =
    state.status === 'loaded' ? (state.data?.FileLog ?? NO_STEPS) : NO_STEPS;
  const steps = useMemo(
    () => [...stepsNewestFirst].reverse(),
    [stepsNewestFirst],
  );
  const listView = useListView({
    listId: 'processing-steps',
    rows: steps,
    sortValueOf: SORT_VALUE_OF,
    defaultSort: IN_RUN_ORDER,
    remembersSort: false,
  });

  return (
    <div className="space-y-3">
      <h3 id={headingId} className="text-base font-semibold">
        Processing steps
      </h3>

      {state.status === 'loading' && (
        <p role="status" className="text-muted-foreground">
          Loading processing steps…
        </p>
      )}

      {state.status === 'failed' && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>
            <p className="font-semibold">
              Couldn&apos;t load the processing steps.
            </p>
            {isAPIError(state.error) && <p>{state.error.message}</p>}
            <Button variant="secondary" size="sm" onClick={reload}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {state.status === 'loaded' && steps.length === 0 && (
        <p className="text-muted-foreground">
          No processing steps recorded yet.
        </p>
      )}

      {state.status === 'loaded' && steps.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <Table aria-labelledby={headingId}>
            <TableHeader className="bg-muted">
              <TableRow className="hover:bg-transparent">
                {COLUMNS.map((column) => (
                  <SortableTableHead
                    key={column.key}
                    label={column.label}
                    activeDirection={
                      listView.sort.column === column.key
                        ? listView.sort.direction
                        : undefined
                    }
                    onSort={() => listView.sortBy(column.key)}
                  />
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {listView.visibleRows.map((step, rowIndex) => (
                <TableRow
                  key={`${step.ActivityName}|${step.StartDate}|${rowIndex}`}
                  className="even:bg-muted"
                >
                  <TableCell className="whitespace-normal">
                    {textOrNoValue(activityNameOf(step))}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {textOrNoValue(step.DecisionResult)}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {dateTimeOrNoValue(step.StartDate)}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {dateTimeOrNoValue(step.EndDate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {state.status === 'loaded' && (
        <ListPager
          totalCount={listView.totalCount}
          page={listView.page}
          pageCount={listView.pageCount}
          pageSize={listView.pageSize}
          noun={STEP_NOUN}
          onPageChange={listView.goToPage}
          onPageSizeChange={listView.changePageSize}
        />
      )}
    </div>
  );
}
