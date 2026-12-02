'use client';

import { useId, useState } from 'react';
import { CircleAlert, FileText } from 'lucide-react';

import { ListPager } from '@/components/list/ListPager';
import { SortableTableHead } from '@/components/list/SortableTableHead';
import { useListView } from '@/components/list/useListView';
import { StatusBadge } from '@/components/status/StatusBadge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ApiDataState } from '@/hooks/useApiData';
import { isAPIError } from '@/lib/api/error-messages';
import type { ListedFile } from '@/lib/files/file-log-list';
import { fileStatusIntentOf } from '@/lib/files/file-status';
import {
  formatUtcDateTime,
  parseBackendUtcDateTime,
} from '@/lib/format/date-time';
import { countText, type CountNoun } from '@/lib/list/paging';
import {
  numericSortValue,
  type SortState,
  type SortValue,
} from '@/lib/list/sorting';
import { cn } from '@/lib/utils';

const FILE_NOUN: CountNoun = { singular: 'file', plural: 'files' };

const NO_FILES: readonly ListedFile[] = [];

type FileLogColumn = 'fileName' | 'processDate' | 'records' | 'status';

const SORT_VALUE_OF: Record<FileLogColumn, (file: ListedFile) => SortValue> = {
  fileName: (file) => file.CurrentFileName,
  // `ProcessDate` is UTC, so files sort by the instant they were processed.
  processDate: (file) => parseBackendUtcDateTime(file.ProcessDate)?.getTime(),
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
  /** The active and inactive files, loaded by the screen (see `useFileLogs`). */
  state: ApiDataState<ListedFile[]>;
  /** "Try again" after a failed load. */
  onRetry: () => void;
  /** Changing it returns the log to its default sort on page 1 (e.g. after an upload). */
  reloadKey?: number;
  /** The file whose row is highlighted and marked selected. */
  selectedFileId?: number;
  /** Makes each file name a button that selects the file; omitted, names are plain text. */
  onSelectFile?: (fileId: number) => void;
  /** Opens the file picker from the empty log's "Choose a file to upload"; omitted, no button shows. */
  onChooseFile?: () => void;
  /** An upload is running, so "Choose a file to upload" is disabled like the card's "Choose file". */
  isUploading?: boolean;
}

/**
 * The file log both roles see: every uploaded file with its name, process date, record
 * count and status, sortable on any column (default newest first) and paged.
 */
export function FileLog({
  isFileImporter,
  state,
  onRetry,
  reloadKey = 0,
  selectedFileId,
  onSelectFile,
  onChooseFile,
  isUploading = false,
}: FileLogProps) {
  const headingId = useId();
  const files = state.status === 'loaded' ? state.data : NO_FILES;
  const listView = useListView({
    listId: 'file-log',
    rows: files,
    sortValueOf: SORT_VALUE_OF,
    defaultSort: NEWEST_FIRST,
  });

  const [listedReloadKey, setListedReloadKey] = useState(reloadKey);
  if (listedReloadKey !== reloadKey) {
    setListedReloadKey(reloadKey);
    // A new upload has the newest process date, so the default sort puts it on top.
    listView.resetSort();
  }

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
            <Button variant="secondary" size="sm" onClick={onRetry}>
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
          {onChooseFile && (
            <Button
              className="mt-2"
              disabled={isUploading}
              onClick={onChooseFile}
            >
              Choose a file to upload
            </Button>
          )}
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
              {listView.visibleRows.map((file, rowIndex) => {
                const isSelected =
                  selectedFileId !== undefined && file.Id === selectedFileId;
                const fileId = file.Id;
                return (
                  <TableRow
                    key={file.Id ?? `row-${rowIndex}`}
                    aria-selected={isSelected || undefined}
                    className={
                      isSelected
                        ? 'bg-primary/12 hover:bg-primary/12'
                        : 'even:bg-muted'
                    }
                  >
                    <TableCell
                      className={cn(
                        'whitespace-normal break-all',
                        isSelected && 'shadow-[inset_3px_0_0_0_var(--primary)]',
                      )}
                    >
                      {onSelectFile && fileId !== undefined ? (
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto justify-start p-0 text-left whitespace-normal break-all"
                          onClick={() => onSelectFile(fileId)}
                        >
                          {file.CurrentFileName}
                        </Button>
                      ) : (
                        file.CurrentFileName
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatUtcDateTime(file.ProcessDate)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {file.RecordCount}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          intent={fileStatusIntentOf(file.CurrentStatus)}
                        >
                          {file.CurrentStatus}
                        </StatusBadge>
                        {file.isInactive && (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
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
