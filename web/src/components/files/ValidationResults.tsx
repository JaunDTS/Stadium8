'use client';

import { useId, useMemo } from 'react';
import { CircleAlert, CircleCheck, FileUp, Info } from 'lucide-react';

import { ListPager } from '@/components/list/ListPager';
import { SortableTableHead } from '@/components/list/SortableTableHead';
import { useListView } from '@/components/list/useListView';
import { StatusBadge } from '@/components/status/StatusBadge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import {
  getValidationErrorColumns,
  getValidationErrors,
} from '@/lib/api/endpoints';
import { isAPIError } from '@/lib/api/error-messages';
import { isSessionEndedError } from '@/lib/auth/sign-out';
import { fileStatusIntentOf } from '@/lib/files/file-status';
import {
  columnsFromFailedRecords,
  displayTextOf,
  EMPTY_VALUE_TEXT,
  parseFailedRecords,
  sortValueOfCell,
  visibleValidationColumns,
} from '@/lib/files/validation-results';
import { countText, type CountNoun } from '@/lib/list/paging';
import {
  numericSortValue,
  type SortState,
  type SortValue,
} from '@/lib/list/sorting';
import { cn } from '@/lib/utils';
import type {
  FailedRecord,
  ValidationColumn,
} from '@/types/validation-results';

const RECORD_NOUN: CountNoun = { singular: 'record', plural: 'records' };

interface ValidationResultsData {
  failedRecords: FailedRecord[];
  columns: ValidationColumn[];
}

async function loadValidationResults(
  fileId: number,
): Promise<ValidationResultsData> {
  const [errorsAnswer, columnsAnswer] = await Promise.allSettled([
    getValidationErrors(fileId),
    getValidationErrorColumns(fileId),
  ]);
  if (
    errorsAnswer.status === 'rejected' ||
    columnsAnswer.status === 'rejected'
  ) {
    // A 401 from either call wins, so the screen sends the user to sign-in.
    const failures: unknown[] = [errorsAnswer, columnsAnswer].flatMap(
      (answer) => (answer.status === 'rejected' ? [answer.reason] : []),
    );
    throw failures.find(isSessionEndedError) ?? failures[0];
  }
  const failedRecords = parseFailedRecords(errorsAnswer.value);
  const definedColumns = visibleValidationColumns(columnsAnswer.value);
  return {
    failedRecords,
    columns:
      definedColumns.length > 0
        ? definedColumns
        : columnsFromFailedRecords(failedRecords),
  };
}

function loadFailureMessageOf(error: unknown): string | undefined {
  if (isAPIError(error)) return error.message;
  if (error instanceof Error) return error.message;
  return undefined;
}

/** "{N} transactions were imported and sent for approval." for a file whose records all passed. */
function importedRecordsText(
  recordCount: string | undefined,
): string | undefined {
  const importedCount = numericSortValue(recordCount);
  if (importedCount === undefined) return undefined;
  return importedCount === 1
    ? '1 transaction was imported and sent for approval.'
    : `${importedCount} transactions were imported and sent for approval.`;
}

interface ValidationResultsProps {
  /** The file log entry's `Id`. */
  fileId: number;
  /** The back-end is still processing the file, so its results are re-checked every few seconds. */
  isStillProcessing: boolean;
  /** The file's `CurrentStatus`; only a finished file (success intent) says every record passed. */
  fileStatus: string | undefined;
  /** The file's `RecordCount`, for the all-passed message. */
  recordCount: string | undefined;
  /** Opens the upload card's file picker for the rectified file (a new upload, BR4). */
  onUploadRectifiedFile: () => void;
  /** An upload is running; the file picker can't open until it ends, so the button is disabled. */
  isUploading: boolean;
}

/**
 * The selected file's failed records with the reason each failed, in the columns the
 * back-end defines; or, with none failed, whether validation is still running, every
 * record passed (a successful import) or simply no failed records were reported.
 */
export function ValidationResults({
  fileId,
  isStillProcessing,
  fileStatus,
  recordCount,
  onUploadRectifiedFile,
  isUploading,
}: ValidationResultsProps) {
  const headingId = useId();
  const isImportSuccessful = fileStatusIntentOf(fileStatus) === 'success';
  const { state, reload, refresh } = useApiData(
    () => loadValidationResults(fileId),
    fileId,
  );
  useRecheckWhile(isStillProcessing, refresh, { recheckWhenDone: true });

  const loadFailureMessage =
    state.status === 'failed' ? loadFailureMessageOf(state.error) : undefined;

  if (state.status === 'loaded' && state.data.failedRecords.length === 0) {
    if (isStillProcessing) {
      return (
        <Alert variant="info" role="status">
          <Info aria-hidden="true" />
          <AlertTitle className="line-clamp-none font-semibold">
            Validation is in progress.
          </AlertTitle>
          <AlertDescription>
            Validation results appear here once the back-end finishes.
          </AlertDescription>
        </Alert>
      );
    }
    if (!isImportSuccessful) {
      return (
        <Alert variant="info" role="status">
          <Info aria-hidden="true" />
          <AlertTitle className="line-clamp-none font-semibold">
            No failed records were reported for this file.
          </AlertTitle>
        </Alert>
      );
    }
    const importedText = importedRecordsText(recordCount);
    return (
      <Alert variant="success" role="status">
        <CircleCheck aria-hidden="true" />
        <AlertTitle className="line-clamp-none font-semibold">
          All records passed validation.
        </AlertTitle>
        {importedText && <AlertDescription>{importedText}</AlertDescription>}
      </Alert>
    );
  }

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={headingId} className="text-base font-semibold">
          Validation results
        </h3>
        {state.status === 'loaded' && (
          <StatusBadge intent="error">
            {`${countText(state.data.failedRecords.length, RECORD_NOUN)} failed`}
          </StatusBadge>
        )}
      </div>

      {state.status === 'loading' && (
        <p role="status" className="text-muted-foreground">
          Loading validation results…
        </p>
      )}

      {state.status === 'failed' && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>
            <p className="font-semibold">
              Couldn&apos;t load the validation results.
            </p>
            {loadFailureMessage && <p>{loadFailureMessage}</p>}
            <Button variant="secondary" size="sm" onClick={reload}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {state.status === 'loaded' && (
        <>
          <p className="text-muted-foreground">
            Each record below failed validation. Rectify the file outside the
            app, then upload it again.
          </p>
          <FailedRecordsTable
            key={state.data.columns.map((column) => column.name).join('|')}
            headingId={headingId}
            columns={state.data.columns}
            failedRecords={state.data.failedRecords}
          />
          <Button disabled={isUploading} onClick={onUploadRectifiedFile}>
            <FileUp aria-hidden="true" />
            Upload rectified file
          </Button>
        </>
      )}
    </section>
  );
}

/** The sort used when the back-end defines no visible column: the order it sent. */
const IN_BACK_END_ORDER = 'backEndOrder';

interface FailedRecordRow {
  /** The record's place in the back-end's list, a stable key while sorting. */
  position: number;
  record: FailedRecord;
}

interface FailedRecordsTableProps {
  headingId: string;
  columns: ValidationColumn[];
  failedRecords: FailedRecord[];
}

/**
 * The failed records as a sortable, paged table, scrolling sideways inside the panel so
 * every column the back-end defines stays reachable (NFR-F3).
 */
function FailedRecordsTable({
  headingId,
  columns,
  failedRecords,
}: FailedRecordsTableProps) {
  const rows = useMemo<FailedRecordRow[]>(
    () => failedRecords.map((record, position) => ({ position, record })),
    [failedRecords],
  );
  const sortValueOf = useMemo(() => {
    const columnSortValues: [string, (row: FailedRecordRow) => SortValue][] =
      columns.map((column) => [
        column.name,
        (row) => sortValueOfCell(row.record[column.name], column.isNumeric),
      ]);
    return Object.fromEntries(
      columnSortValues.length > 0
        ? columnSortValues
        : [[IN_BACK_END_ORDER, (row: FailedRecordRow) => row.position]],
    );
  }, [columns]);
  const defaultSort: SortState<string> = {
    column: columns[0]?.name ?? IN_BACK_END_ORDER,
    direction: 'ascending',
  };
  const listView = useListView({
    listId: 'validation-results',
    rows,
    sortValueOf,
    defaultSort,
  });

  return (
    <>
      <div className="overflow-x-auto rounded-md border">
        <Table aria-labelledby={headingId}>
          <TableHeader className="bg-muted">
            <TableRow className="hover:bg-transparent">
              {columns.map((column) => (
                <SortableTableHead
                  key={column.name}
                  label={column.label}
                  align={column.alignment}
                  activeDirection={
                    listView.sort.column === column.name
                      ? listView.sort.direction
                      : undefined
                  }
                  onSort={() => listView.sortBy(column.name)}
                />
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {listView.visibleRows.map((row) => (
              <TableRow key={row.position} className="even:bg-muted">
                {columns.map((column) => {
                  const cellText = displayTextOf(row.record[column.name]);
                  return (
                    <TableCell
                      key={column.name}
                      style={
                        column.alignment === 'left'
                          ? undefined
                          : { textAlign: column.alignment }
                      }
                      className={cn(
                        column.isNumeric && 'tabular-nums',
                        column.isInvalidReason &&
                          'min-w-48 font-semibold whitespace-normal text-destructive',
                        cellText === EMPTY_VALUE_TEXT &&
                          !column.isInvalidReason &&
                          'text-muted-foreground',
                      )}
                    >
                      {cellText}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ListPager
        totalCount={listView.totalCount}
        page={listView.page}
        pageCount={listView.pageCount}
        pageSize={listView.pageSize}
        noun={RECORD_NOUN}
        onPageChange={listView.goToPage}
        onPageSizeChange={listView.changePageSize}
      />
    </>
  );
}
