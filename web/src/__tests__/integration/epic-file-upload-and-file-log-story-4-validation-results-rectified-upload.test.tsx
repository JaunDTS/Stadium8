/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *
 * Tests for Epic file-upload-and-file-log, Story 4: Validation results and
 * uploading a rectified file.
 *
 * Render scope: the full Files page (default export of the target file), signed in
 * as a File Importer through `SignedInUserProvider` and wrapped in the app-wide
 * `ToastProvider` (both normally supplied by the root layout / `AppFrame`). A file
 * is opened by clicking its file-name button in the file log (story 3).
 *
 * Contract this suite pins (will fail until implemented — TDD red):
 * - The validation results block has the heading "Validation results" and a
 *   "{N} record(s) failed" badge. Its table is a real `<table>` whose accessible
 *   name is "Validation results" (e.g. `aria-labelledby` the block's heading).
 * - Columns come from GET /v1/files/validation-errors/columns: one column header per
 *   `Visible` column, labelled with its `HeaderText`; hidden columns are omitted.
 * - Alignment comes from the back-end per column, so a `CellAlignment: 'right'` cell
 *   carries an inline `text-align: right` style (jsdom does not load Tailwind CSS,
 *   so the inline style is the only alignment it can observe).
 * - A load failure of the results or their column labels renders an error alert
 *   (`role="alert"`) holding a "Try again" button.
 * - File statuses are the back-end's Running / Finished / Suspended / Faulted /
 *   Cancelled. A "Running" file is still processing: the panel says "Validation is in
 *   progress." and re-checks it automatically every few seconds (well within 30 s)
 *   until it finishes. A "Finished" file with no failed records says "All records
 *   passed validation." plus the imported line. A "Suspended" file is not re-checked.
 * - The file log loads `GET /v1/file-logs` with `IsActive=Yes` and `IsActive=No`; this
 *   mock back-end answers each query with the matching files.
 *
 * Only `@/lib/api/client` is mocked — it answers each endpoint from a small mock
 * back-end built on the shared entity factories in `@/mocks/data/`.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import FilesPage from '@/app/(authenticated)/files/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { apiClient, get } from '@/lib/api/client';
// Project-wide entity factories — never re-define mock data here.
import {
  createFileLog,
  createFileLogListFor,
  createMixedFileLogEntries,
  FILE_STATUS_FAULTED,
  FILE_STATUS_SUSPENDED,
} from '@/mocks/data/file-log';
import { createFileProcessLogList } from '@/mocks/data/file-process-log';
import { createFileSettingReadList } from '@/mocks/data/file-setting';
import { userInfoFor } from '@/mocks/data/identity';
import { FILE_IMPORTER_ROLE_NAME } from '@/mocks/data/role';
import {
  createValidationErrorColumnList,
  createValidationErrorColumns,
} from '@/mocks/data/validation-error-column';
import {
  createValidationErrorRecords,
  createValidationErrors,
} from '@/mocks/data/validation-errors';
import type { ValidationErrorRecord } from '@/mocks/data/validation-errors';
import type { APIError, QueryParams } from '@/types/api';
import type { FileLog } from '@/types/api-generated';

vi.mock('@/lib/api/client', () => ({
  apiClient: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/files',
  useSearchParams: () => new URLSearchParams(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;
const mockApiClient = apiClient as ReturnType<typeof vi.fn>;

// Files from `createMixedFileLogEntries()`.
const FAILED_FILE_NAME = 'transactions_2026-04-18.csv'; // Id 4, "Faulted"
const FAILED_FILE_ID = 4;
const PASSED_FILE_NAME = 'transactions_2026-04-19.csv'; // Id 5, "Finished"
const FAILED_FILE_WITHOUT_RECORDS_NAME = 'transactions_2026-04-17.txt'; // Id 3, "Faulted", none listed
const VALIDATING_FILE_NAME = 'transactions_2026-04-20.csv'; // Id 6, "Running"
const VALIDATING_FILE_ID = 6;
// Added to the log by the Suspended-file test only.
const SUSPENDED_FILE_NAME = 'transactions_2026-04-21.csv';
const SUSPENDED_FILE_ID = 8;

// "Every few seconds" — comfortably more than one re-check interval.
const VALIDATION_RECHECK_WINDOW_MS = 30_000;

interface MockFilesBackend {
  fileLogs: FileLog[];
  failedRecordsByFileId: Map<number, ValidationErrorRecord[]>;
  columnLoadFailuresLeft: number;
}

const backend: MockFilesBackend = {
  fileLogs: [],
  failedRecordsByFileId: new Map(),
  columnLoadFailuresLeft: 0,
};

function resetBackend(): void {
  backend.fileLogs = createMixedFileLogEntries();
  backend.failedRecordsByFileId = new Map([
    [FAILED_FILE_ID, createValidationErrorRecords()],
  ]);
  backend.columnLoadFailuresLeft = 0;
}

/** The back-end finishes validating `fileId`: its status changes and its failed records appear. */
function finishValidation(
  fileId: number,
  failedRecords: ValidationErrorRecord[],
): void {
  backend.fileLogs = backend.fileLogs.map((fileLog) =>
    fileLog.Id === fileId
      ? {
          ...fileLog,
          CurrentStatus: FILE_STATUS_FAULTED,
          LastExecutedActivityName: 'Is Data\nValid?',
        }
      : fileLog,
  );
  backend.failedRecordsByFileId.set(fileId, failedRecords);
}

const serverError = (endpoint: string): APIError => ({
  message: 'Internal Server Error: Something went wrong on the server',
  statusCode: 500,
  details: [
    'Please try again later or contact support if the problem persists.',
  ],
  endpoint,
});

const notFound = (endpoint: string): APIError => ({
  message: 'Not Found: The requested resource does not exist',
  statusCode: 404,
  details: ['Resource not found.'],
  endpoint,
});

function answerGet(endpoint: string, params?: QueryParams): Promise<unknown> {
  const fileLogId = Number(params?.FileLogId);

  if (endpoint === '/v1/file-logs') {
    return Promise.resolve(
      createFileLogListFor(params?.IsActive, backend.fileLogs),
    );
  }
  if (endpoint.startsWith('/v1/file-process-logs/')) {
    return Promise.resolve(createFileProcessLogList());
  }
  if (endpoint === '/v1/files/validation-errors') {
    return Promise.resolve(
      createValidationErrors(
        backend.failedRecordsByFileId.get(fileLogId) ?? [],
      ),
    );
  }
  if (endpoint === '/v1/files/validation-errors/columns') {
    if (backend.columnLoadFailuresLeft > 0) {
      backend.columnLoadFailuresLeft -= 1;
      return Promise.reject(serverError(endpoint));
    }
    return Promise.resolve(createValidationErrorColumnList());
  }
  if (endpoint === '/v1/file-settings') {
    return Promise.resolve(createFileSettingReadList());
  }
  return Promise.reject(notFound(endpoint));
}

function renderFilesScreen() {
  return render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(FILE_IMPORTER_ROLE_NAME)}>
        <FilesPage />
      </SignedInUserProvider>
    </ToastProvider>,
  );
}

async function openFileDetails(
  user: ReturnType<typeof userEvent.setup>,
  fileName: string,
): Promise<void> {
  await user.click(await screen.findByRole('button', { name: fileName }));
}

/** Rows holding data cells — the header row only has column headers. */
const recordRowsIn = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('cell').length > 0);

describe('Epic file-upload-and-file-log, Story 4: Validation results and uploading a rectified file', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    resetBackend();
    mockGet.mockImplementation(answerGet);
    mockApiClient.mockImplementation((endpoint: string) =>
      Promise.reject(notFound(endpoint)),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC-1
  it("shows 'Validation results' with the failed-record count and every failed record with its invalid reason", async () => {
    const user = userEvent.setup();
    renderFilesScreen();

    await openFileDetails(user, FAILED_FILE_NAME);

    expect(
      await screen.findByRole('heading', { name: 'Validation results' }),
    ).toBeInTheDocument();
    expect(screen.getByText('3 records failed')).toBeInTheDocument();

    const validationTable = await screen.findByRole('table', {
      name: 'Validation results',
    });
    const failedRecords = createValidationErrorRecords();
    expect(recordRowsIn(validationTable)).toHaveLength(failedRecords.length);

    for (const record of failedRecords) {
      const recordRow = within(validationTable).getByRole('row', {
        name: new RegExp(record.Reference),
      });
      expect(
        within(recordRow).getByRole('cell', { name: record.InvalidReason }),
      ).toBeInTheDocument();
    }
  });

  // AC-2
  it("builds the table from the back-end's column definitions: hidden columns left out, right-aligned columns right-aligned, empty values shown as '(empty)'", async () => {
    const user = userEvent.setup();
    renderFilesScreen();

    await openFileDetails(user, FAILED_FILE_NAME);

    const validationTable = await screen.findByRole('table', {
      name: 'Validation results',
    });
    const columnDefinitions = createValidationErrorColumns();
    const visibleHeadings = columnDefinitions
      .filter((column) => column.Visible)
      .map((column) => column.HeaderText ?? '');

    expect(within(validationTable).getAllByRole('columnheader')).toHaveLength(
      visibleHeadings.length,
    );
    for (const heading of visibleHeadings) {
      expect(
        within(validationTable).getByRole('columnheader', {
          name: new RegExp(`^${heading}`),
        }),
      ).toBeInTheDocument();
    }
    expect(
      within(validationTable).queryByRole('columnheader', { name: /Is valid/ }),
    ).not.toBeInTheDocument();

    const typeErrorRow = within(validationTable).getByRole('row', {
      name: /TXN-20260415-0002/,
    });
    expect(
      within(typeErrorRow).getByRole('cell', { name: '487.32' }),
    ).toHaveStyle({ textAlign: 'right' });
    expect(
      within(typeErrorRow).getByRole('cell', { name: 'TXN-20260415-0002' }),
    ).not.toHaveStyle({ textAlign: 'right' });
    expect(
      within(typeErrorRow).queryByRole('cell', { name: 'false' }),
    ).not.toBeInTheDocument();

    const missingAmountRow = within(validationTable).getByRole('row', {
      name: /TXN-20260415-0007/,
    });
    expect(
      within(missingAmountRow).getByRole('cell', { name: '(empty)' }),
    ).toHaveStyle({ textAlign: 'right' });
  });

  // AC-3
  it("shows 'Validation is in progress.' for a validating file and 'All records passed validation.' for a file with no failed records", async () => {
    const user = userEvent.setup();
    renderFilesScreen();

    await openFileDetails(user, VALIDATING_FILE_NAME);

    expect(
      await screen.findByText('Validation is in progress.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('table', { name: 'Validation results' }),
    ).not.toBeInTheDocument();

    await openFileDetails(user, PASSED_FILE_NAME);

    expect(
      await screen.findByText('All records passed validation.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('12 transactions were imported and sent for approval.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Validation is in progress.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('table', { name: 'Validation results' }),
    ).not.toBeInTheDocument();
  });

  // AC-3
  it('says no failed records were reported, not that every record passed, for a failed file with no failed records listed', async () => {
    const user = userEvent.setup();
    renderFilesScreen();

    await openFileDetails(user, FAILED_FILE_WITHOUT_RECORDS_NAME);

    expect(
      await screen.findByText('No failed records were reported for this file.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('All records passed validation.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/imported and sent for approval/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('table', { name: 'Validation results' }),
    ).not.toBeInTheDocument();
  });

  // AC-4
  it("disables 'Upload rectified file' while an upload runs, and enables it again once the upload ends", async () => {
    let failUpload: () => void = () => undefined;
    mockApiClient.mockImplementation((endpoint: string) =>
      endpoint === '/v1/files/upload'
        ? new Promise((_resolve, reject) => {
            failUpload = () => reject(serverError(endpoint));
          })
        : Promise.reject(notFound(endpoint)),
    );
    const user = userEvent.setup();
    renderFilesScreen();

    await openFileDetails(user, FAILED_FILE_NAME);
    expect(
      await screen.findByRole('button', { name: 'Upload rectified file' }),
    ).toBeEnabled();

    await user.upload(
      screen.getByLabelText('Choose file'),
      new File(['Reference,Amount\n'], FAILED_FILE_NAME, { type: 'text/csv' }),
    );
    await user.click(screen.getByRole('button', { name: 'Upload' }));

    expect(
      await screen.findByRole('button', { name: 'Uploading…' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Upload rectified file' }),
    ).toBeDisabled();

    failUpload();

    expect(await screen.findByText('Upload failed')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Upload rectified file' }),
    ).toBeEnabled();
  });

  // AC-5
  it('shows an error with Try again when the column labels cannot be loaded, and Try again reloads the validation results', async () => {
    backend.columnLoadFailuresLeft = 1;
    const user = userEvent.setup();
    renderFilesScreen();

    await openFileDetails(user, FAILED_FILE_NAME);

    const tryAgainButton = await screen.findByRole('button', {
      name: 'Try again',
    });
    expect(tryAgainButton.closest('[role="alert"]')).not.toBeNull();
    expect(
      screen.queryByRole('table', { name: 'Validation results' }),
    ).not.toBeInTheDocument();

    await user.click(tryAgainButton);

    const validationTable = await screen.findByRole('table', {
      name: 'Validation results',
    });
    expect(recordRowsIn(validationTable)).toHaveLength(
      createValidationErrorRecords().length,
    );
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();
  });

  // AC-7
  it('re-checks a validating file by itself and shows its results once validation finishes', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'Date',
      ],
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderFilesScreen();

    await openFileDetails(user, VALIDATING_FILE_NAME);
    expect(
      await screen.findByText('Validation is in progress.'),
    ).toBeInTheDocument();

    finishValidation(VALIDATING_FILE_ID, createValidationErrorRecords());
    await vi.advanceTimersByTimeAsync(VALIDATION_RECHECK_WINDOW_MS);

    const validationTable = await screen.findByRole('table', {
      name: 'Validation results',
    });
    expect(recordRowsIn(validationTable)).toHaveLength(
      createValidationErrorRecords().length,
    );
    expect(screen.getByText('3 records failed')).toBeInTheDocument();
    expect(
      screen.queryByText('Validation is in progress.'),
    ).not.toBeInTheDocument();
  });

  // AC-7
  it('does not treat a Suspended file as still validating: no in-progress message and no automatic re-check', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'Date',
      ],
    });
    backend.fileLogs = [
      createFileLog({
        Id: SUSPENDED_FILE_ID,
        ProcessDate: '2026-04-21 09:15:00',
        CurrentFileName: SUSPENDED_FILE_NAME,
        RecordCount: '14',
        CurrentStatus: FILE_STATUS_SUSPENDED,
        LastExecutedActivityName: 'Validate',
      }),
      ...createMixedFileLogEntries(),
    ];
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderFilesScreen();

    await openFileDetails(user, SUSPENDED_FILE_NAME);
    expect(
      await screen.findByText('No failed records were reported for this file.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Validation is in progress.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('All records passed validation.'),
    ).not.toBeInTheDocument();

    backend.failedRecordsByFileId.set(
      SUSPENDED_FILE_ID,
      createValidationErrorRecords(),
    );
    await vi.advanceTimersByTimeAsync(VALIDATION_RECHECK_WINDOW_MS);

    expect(
      screen.getByText('No failed records were reported for this file.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('table', { name: 'Validation results' }),
    ).not.toBeInTheDocument();
  });
});
