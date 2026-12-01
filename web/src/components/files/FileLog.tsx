'use client';

import { useId } from 'react';
import { CircleAlert, FileText } from 'lucide-react';

import { ListPager } from '@/components/list/ListPager';
import { SortableTableHead } from '@/components/list/SortableTableHead';
import { useListView } from '@/components/list/useListView';
import { StatusBadge } from '@/components/status/StatusBadge';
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
import { getFileLogs } from '@/lib/api/endpoints';
import { isAPIError } from '@/lib/api/error-messages';
import { fileStatusIntentOf } from '@/lib/files/file-status';
import { formatDateTime, parseBackendDateTime } from '@/lib/format/date-time';
import { countText, type CountNoun } from '@/lib/list/paging';
import {
  numericSortValue,
  type SortState,
  type SortValue,
} from '@/lib/list/sorting';
import type { FileLog as FileLogEntry } from '@/types/api-generated';

const FILE_NOUN: CountNoun = { singular: 'file', plural: 'files' };

/** The file log call asks for active files only (`IsActive` is a required string query value). */
const ACTIVE_FILES = 'Yes';

const NO_FILES: readonly FileLogEntry[] = [];

type FileLogColumn = 'fileName' | 'processDate' | 'records' | 'status';

const SORT_VALUE_OF: Record<FileLogColumn, (file: FileLogEntry) => SortValue> =
  {
    fileName: (file) => file.CurrentFileName,
    processDate: (file) => parseBackendDateTime(file.ProcessDate)?.getTime(),
    records: (file) => numericSortValue(file.RecordCount),
    status: (file) => file.CurrentStatus,
  };

/** BR10: newest process date first. */
const NEWEST_FIRST: SortState<FileLogColumn> = {
  column: 'processDate',
  direction: 'descending',
};

const COLUMNS: {
  key: FileLogColumn;
  label: string;
  align?: 'right';
}[] = [
  { key: 'fileName', label: 'File name' },
  { key: 'processDate', label: 'Process date' },
  { key: 'records', label: 'Records', align: 'right' },
  { key: 'status', label: 'Status' },
];

interface FileLogProps {
  /** The File Importer's log invites an upload when empty; the Approver's is read-only. */
  isFileImporter: boolean;
}

/**
 * The file log both roles see: every uploaded file with its name, process date, record
 * count and status, sortable on any column (default newest first) and paged.
 */
export function FileLog({ isFileImporter }: FileLogProps) {
  const headingId = useId();
  const { state, reload } = useApiData(() => getFileLogs(ACTIVE_FILES));
  const files =
    state.status === 'loaded' ? (state.data?.FileLog ?? NO_FILES) : NO_FILES;
  const listView = useListView({
    listId: 'file-log',
    rows: files,
    sortValueOf: SORT_VALUE_OF,
    defaultSort: NEWEST_FIRST,
  });

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3">
      <div className="flex items-baseline gap-2">
        <h2 id={headingId} className="text-xl">
          File log
        </h2>
        {state.status === 'loaded' && (
          <span className="text-muted-foreground">
            {countText(files.length, FILE_NOUN)}
          </span>
        )}
      </div>

      {state.status === 'loading' && (
        <p role="status" className="text-muted-foreground">
          Loading files…
        </p>
      )}

      {state.status === 'failed' && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>
            <p className="font-semibold">Couldn&apos;t load the file log.</p>
            {isAPIError(state.error) && <p>{state.error.message}</p>}
            <Button variant="secondary" size="sm" onClick={reload}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {state.status === 'loaded' && files.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center">
          <FileText
            aria-hidden="true"
            className="size-8 text-muted-foreground"
          />
          <p className="font-semibold">No files uploaded yet.</p>
          <p className="text-muted-foreground">
            {isFileImporter
              ? 'Upload a transactions file to start.'
              : 'Files appear here once a File Importer uploads them.'}
          </p>
        </div>
      )}

      {state.status === 'loaded' && files.length > 0 && (
        <div className="overflow-hidden rounded-md border">
          <Table aria-labelledby={headingId}>
            <TableHeader className="bg-muted">
              <TableRow className="hover:bg-transparent">
                {COLUMNS.map((column) => (
                  <SortableTableHead
                    key={column.key}
                    label={column.label}
                    align={column.align}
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
              {listView.visibleRows.map((file, rowIndex) => (
                <TableRow
                  key={file.Id ?? `row-${rowIndex}`}
                  className="even:bg-muted"
                >
                  <TableCell className="whitespace-normal break-all">
                    {file.CurrentFileName}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatDateTime(file.ProcessDate)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {file.RecordCount}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      intent={fileStatusIntentOf(file.CurrentStatus)}
                    >
                      {file.CurrentStatus}
                    </StatusBadge>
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
          noun={FILE_NOUN}
          onPageChange={listView.goToPage}
          onPageSizeChange={listView.changePageSize}
        />
      )}
    </section>
  );
}
