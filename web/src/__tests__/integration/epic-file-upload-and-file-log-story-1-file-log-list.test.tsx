/**
 * Story Metadata:
 * - Route: /files (File Importer), /file-log (Approver)
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *   (+ web/src/app/(authenticated)/file-log/page.tsx)
 *
 * Tests for Epic file-upload-and-file-log, Story 1: File log with sorting, paging
 * and status badges.
 *
 * Render scope: full page. Each page's default export is rendered the way `AppFrame`
 * renders it — inside `SignedInUserProvider` (the signed-in user from the shared
 * identity source) and under the root layout's `ToastProvider`. The pages must stay
 * plain (non-async) components that render the role-aware file log screen, which
 * reads the role through `useSignedInUser` + `appRoleOf`.
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - The list comes from BOTH `get('/v1/file-logs', { IsActive: 'Yes' })` and
 *   `get('/v1/file-logs', { IsActive: 'No' })`, merged into one log (brief Notes #15).
 *   An inactive file shows an "Inactive" label next to its status badge, for both roles.
 * - The file log is a real table whose accessible name is "File log"; each data row's
 *   first cell is the file name.
 * - `ProcessDate` is UTC without a zone marker; it shows converted to the viewer's local
 *   time as "YYYY-MM-DD HH:mm". This file pins the time zone (Africa/Johannesburg,
 *   UTC+2, no daylight saving) so "10:31" UTC is always shown as "12:31".
 * - The count reads "{N} file(s)" pluralised as the prototype does: "1 file", "6 files";
 *   it counts active and inactive files together.
 * - The status badge shows `CurrentStatus` as returned and carries its colour intent on
 *   a `data-intent` attribute (`success` | `error` | `warning` | `neutral`) — jsdom
 *   cannot see Tailwind colours, so this attribute is the observable intent contract.
 *   Running / Suspended = warning, Finished = success, Faulted = error, Cancelled and
 *   anything else = neutral.
 * - A failed load shows a `role="alert"` message ("couldn't load …") with a
 *   "Try again" button that refetches.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import FileLogPage from '@/app/(authenticated)/file-log/page';
import FilesPage from '@/app/(authenticated)/files/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { get } from '@/lib/api/client';
import type { APIError } from '@/types/api';
import type { FileLog } from '@/types/api-generated';
// Project-wide entity factories and identity source — never re-define mock data here.
import {
  createFileLog,
  createFileLogList,
  createInactiveFileLogEntries,
  createMixedFileLogEntries,
  FILE_STATUS_CANCELLED,
  FILE_STATUS_FAULTED,
  FILE_STATUS_FINISHED,
  FILE_STATUS_RUNNING,
  FILE_STATUS_SUSPENDED,
} from '@/mocks/data/file-log';
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME, FILE_IMPORTER_ROLE_NAME } from '@/mocks/data/role';

// Process dates are UTC; pin the viewer's zone so the local-time display is deterministic.
process.env.TZ = 'Africa/Johannesburg';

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

/** "Every few seconds": one re-check of a still-processing file's log. */
const RECHECK_WINDOW_MS = 5_000;

const fileLogLoadFailure: APIError = {
  message: 'Internal Server Error: Something went wrong on the server',
  statusCode: 500,
  details: [
    'Please try again later or contact support if the problem persists.',
  ],
  endpoint: '/transactions-api/v1/file-logs?IsActive=Yes',
};

/** One load of the log: the active and inactive files the back-end holds, or a failure. */
type FileLogsAnswer =
  | { active: FileLog[]; inactive?: FileLog[] }
  | { failure: APIError };

/**
 * Answers `GET /v1/file-logs?IsActive=Yes` with each answer's active files and
 * `?IsActive=No` with its inactive files, each query taking the answers in turn (the
 * last one repeats). Any other call stays pending, so later stories' calls on these
 * pages never add their own error states to this story's assertions.
 */
const answerFileLogsWith = (...answers: FileLogsAnswer[]) => {
  const remainingActiveAnswers = [...answers];
  const remainingInactiveAnswers = [...answers];
  mockGet.mockImplementation(
    (endpoint: string, params?: Record<string, unknown>) => {
      const remainingAnswers =
        params?.IsActive === 'Yes'
          ? remainingActiveAnswers
          : params?.IsActive === 'No'
            ? remainingInactiveAnswers
            : undefined;
      if (endpoint !== '/v1/file-logs' || !remainingAnswers) {
        return new Promise(() => {});
      }
      const answer = remainingAnswers[0];
      if (remainingAnswers.length > 1) remainingAnswers.shift();
      if ('failure' in answer) return Promise.reject(answer.failure);
      return Promise.resolve(
        createFileLogList(
          remainingAnswers === remainingActiveAnswers
            ? answer.active
            : (answer.inactive ?? []),
        ),
      );
    },
  );
};

const renderScreenAs = (roleName: string, page: ReactElement) =>
  render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(roleName)}>
        {page}
      </SignedInUserProvider>
    </ToastProvider>,
  );

const dataRowsOf = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('cell').length > 0);

const fileNamesInOrder = (table: HTMLElement) =>
  dataRowsOf(table).map((row) =>
    within(row).getAllByRole('cell')[0].textContent?.trim(),
  );

const rowOfFile = (table: HTMLElement, fileName: string): HTMLElement => {
  const row = within(table).getByRole('cell', { name: fileName }).closest('tr');
  expect(row).not.toBeNull();
  return row as HTMLElement;
};

const NEWEST_FIRST_FILE_NAMES = [
  'transactions_2026-04-20.csv',
  'transactions_2026-04-19.csv',
  'transactions_2026-04-18.csv',
  'transactions_2026-04-17.txt',
  'transactions_2026-04-16.csv',
  'transactions_2026-04-15.csv',
];

describe('Epic file-upload-and-file-log, Story 1: File log list', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC-1
  it('lists every file newest first with name, local process date, records and status under the role’s own title and a file count', async () => {
    // Served oldest first, so the newest-first order must come from the screen's default sort.
    answerFileLogsWith({ active: createMixedFileLogEntries().reverse() });

    const { unmount } = renderScreenAs(FILE_IMPORTER_ROLE_NAME, <FilesPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Files' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Upload transactions files, review their validation results and track each file’s processing.',
      ),
    ).toBeInTheDocument();
    const importerTable = await screen.findByRole('table', {
      name: 'File log',
    });
    await waitFor(() => {
      expect(fileNamesInOrder(importerTable)).toEqual(NEWEST_FIRST_FILE_NAMES);
    });
    expect(screen.getByText('6 files')).toBeInTheDocument();

    // ProcessDate "2026-04-20 10:31:00" is UTC → 12:31 in Johannesburg (UTC+2).
    const newestRow = rowOfFile(importerTable, 'transactions_2026-04-20.csv');
    expect(within(newestRow).getByText('2026-04-20 12:31')).toBeInTheDocument();
    expect(
      within(newestRow).getByRole('cell', { name: '31' }),
    ).toBeInTheDocument();
    expect(
      within(newestRow).getByText(FILE_STATUS_RUNNING),
    ).toBeInTheDocument();
    unmount();

    renderScreenAs(APPROVER_ROLE_NAME, <FileLogPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'File log' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Every uploaded file with its current status.'),
    ).toBeInTheDocument();
    const approverTable = await screen.findByRole('table', {
      name: 'File log',
    });
    await waitFor(() => {
      expect(fileNamesInOrder(approverTable)).toEqual(NEWEST_FIRST_FILE_NAMES);
    });
    expect(screen.getByText('6 files')).toBeInTheDocument();

    // "2026-04-15 17:52:00" UTC → 19:52 local.
    const oldestRow = rowOfFile(approverTable, 'transactions_2026-04-15.csv');
    expect(within(oldestRow).getByText('2026-04-15 19:52')).toBeInTheDocument();
    expect(
      within(oldestRow).getByRole('cell', { name: '20' }),
    ).toBeInTheDocument();
    expect(
      within(oldestRow).getByText(FILE_STATUS_FINISHED),
    ).toBeInTheDocument();
  });

  // AC-1
  it('lists active and inactive files together, newest first, marking each inactive file "Inactive" for both roles and counting every file', async () => {
    const [inactiveFile] = createInactiveFileLogEntries();
    const inactiveFileName = inactiveFile.CurrentFileName ?? '';
    answerFileLogsWith({
      active: createMixedFileLogEntries(),
      inactive: createInactiveFileLogEntries(),
    });
    const mergedNewestFirst = [
      NEWEST_FIRST_FILE_NAMES[0],
      inactiveFileName,
      ...NEWEST_FIRST_FILE_NAMES.slice(1),
    ];

    const { unmount } = renderScreenAs(FILE_IMPORTER_ROLE_NAME, <FilesPage />);

    const importerTable = await screen.findByRole('table', {
      name: 'File log',
    });
    await waitFor(() => {
      expect(fileNamesInOrder(importerTable)).toEqual(mergedNewestFirst);
    });
    expect(screen.getByText('7 files')).toBeInTheDocument();
    const importerInactiveRow = rowOfFile(importerTable, inactiveFileName);
    expect(
      within(importerInactiveRow).getByText(FILE_STATUS_FAULTED),
    ).toBeInTheDocument();
    expect(
      within(importerInactiveRow).getByText('Inactive', { exact: true }),
    ).toBeInTheDocument();
    expect(
      within(
        rowOfFile(importerTable, 'transactions_2026-04-19.csv'),
      ).queryByText('Inactive', { exact: true }),
    ).not.toBeInTheDocument();
    unmount();

    renderScreenAs(APPROVER_ROLE_NAME, <FileLogPage />);

    const approverTable = await screen.findByRole('table', {
      name: 'File log',
    });
    await waitFor(() => {
      expect(fileNamesInOrder(approverTable)).toEqual(mergedNewestFirst);
    });
    expect(screen.getByText('7 files')).toBeInTheDocument();
    expect(
      within(rowOfFile(approverTable, inactiveFileName)).getByText('Inactive', {
        exact: true,
      }),
    ).toBeInTheDocument();
    expect(
      within(approverTable).getAllByText('Inactive', { exact: true }),
    ).toHaveLength(1);
  });

  // AC-2
  it('shows each status as its back-end text with a success, error, warning or neutral intent', async () => {
    const unlistedStatus = 'Awaiting manual review';
    const fileWithStatus = (
      id: number,
      fileName: string,
      status: string,
    ): FileLog =>
      createFileLog({
        Id: id,
        CurrentFileName: fileName,
        ProcessDate: `2026-04-${id} 09:00:00`,
        CurrentStatus: status,
      });
    answerFileLogsWith({
      active: [
        fileWithStatus(16, 'finished.csv', FILE_STATUS_FINISHED),
        fileWithStatus(15, 'faulted.csv', FILE_STATUS_FAULTED),
        fileWithStatus(14, 'running.csv', FILE_STATUS_RUNNING),
        fileWithStatus(13, 'suspended.csv', FILE_STATUS_SUSPENDED),
        fileWithStatus(12, 'cancelled.csv', FILE_STATUS_CANCELLED),
        fileWithStatus(11, 'unlisted.csv', unlistedStatus),
      ],
    });

    renderScreenAs(APPROVER_ROLE_NAME, <FileLogPage />);

    const table = await screen.findByRole('table', { name: 'File log' });
    const intentOfStatusIn = async (fileName: string, statusText: string) => {
      const row = await waitFor(() => rowOfFile(table, fileName));
      return within(row)
        .getByText(statusText, { exact: true })
        .closest('[data-intent]');
    };

    expect(
      await intentOfStatusIn('finished.csv', FILE_STATUS_FINISHED),
    ).toHaveAttribute('data-intent', 'success');
    expect(
      await intentOfStatusIn('faulted.csv', FILE_STATUS_FAULTED),
    ).toHaveAttribute('data-intent', 'error');
    expect(
      await intentOfStatusIn('running.csv', FILE_STATUS_RUNNING),
    ).toHaveAttribute('data-intent', 'warning');
    expect(
      await intentOfStatusIn('suspended.csv', FILE_STATUS_SUSPENDED),
    ).toHaveAttribute('data-intent', 'warning');
    expect(
      await intentOfStatusIn('cancelled.csv', FILE_STATUS_CANCELLED),
    ).toHaveAttribute('data-intent', 'neutral');
    expect(
      await intentOfStatusIn('unlisted.csv', unlistedStatus),
    ).toHaveAttribute('data-intent', 'neutral');
  });

  // AC-5
  it('says no files are uploaded yet, with role-specific guidance and no action for the Approver', async () => {
    answerFileLogsWith({ active: [], inactive: [] });

    const { unmount } = renderScreenAs(FILE_IMPORTER_ROLE_NAME, <FilesPage />);

    expect(
      await screen.findByText('No files uploaded yet.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Upload a transactions file to start.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Files appear here once a File Importer uploads them.',
      ),
    ).not.toBeInTheDocument();
    unmount();

    renderScreenAs(APPROVER_ROLE_NAME, <FileLogPage />);

    expect(
      await screen.findByText('No files uploaded yet.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Files appear here once a File Importer uploads them.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Upload a transactions file to start.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /choose a file to upload/i }),
    ).not.toBeInTheDocument();
  });

  // AC-4
  it('stays on the page it fell back to when a re-check shrinks the log, instead of jumping back once the log grows again', async () => {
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
    // 25 files fill two pages of 20; the 6 mixed files (newest one Running) fit on one.
    const olderFinishedFiles = Array.from({ length: 19 }, (_, index) => {
      const day = 10 + index;
      return createFileLog({
        Id: 100 + index,
        ProcessDate: `2026-03-${day} 09:00:00`,
        CurrentFileName: `transactions_2026-03-${day}.csv`,
      });
    });
    const twoPagesOfFiles = [
      ...createMixedFileLogEntries(),
      ...olderFinishedFiles,
    ];
    answerFileLogsWith(
      { active: twoPagesOfFiles },
      { active: createMixedFileLogEntries() },
      { active: twoPagesOfFiles },
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderScreenAs(FILE_IMPORTER_ROLE_NAME, <FilesPage />);

    const fileLog = within(
      await screen.findByRole('region', { name: 'File log' }),
    );
    // Opening the Running file makes the screen re-check the log every few seconds.
    await user.click(
      await fileLog.findByRole('button', {
        name: 'transactions_2026-04-20.csv',
      }),
    );
    await user.click(fileLog.getByRole('button', { name: 'Next' }));
    expect(fileLog.getByText('Page 2 of 2')).toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(RECHECK_WINDOW_MS);
    await waitFor(() => {
      expect(fileLog.getByText('Page 1 of 1')).toBeInTheDocument();
    });

    await vi.advanceTimersByTimeAsync(RECHECK_WINDOW_MS);
    await waitFor(() => {
      expect(fileLog.getByText('25 files')).toBeInTheDocument();
    });
    expect(fileLog.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(fileNamesInOrder(fileLog.getByRole('table'))[0]).toBe(
      'transactions_2026-04-20.csv',
    );
  });

  // AC-6
  it('shows an error with Try again when the list cannot be loaded, and trying again reloads it', async () => {
    answerFileLogsWith(
      { failure: fileLogLoadFailure },
      { active: createMixedFileLogEntries(), inactive: [] },
    );
    const user = userEvent.setup();

    renderScreenAs(FILE_IMPORTER_ROLE_NAME, <FilesPage />);

    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert).toHaveTextContent(/couldn.t load/i);
    expect(
      screen.queryByRole('table', { name: 'File log' }),
    ).not.toBeInTheDocument();

    await user.click(
      within(errorAlert).getByRole('button', { name: 'Try again' }),
    );

    const table = await screen.findByRole('table', { name: 'File log' });
    await waitFor(() => {
      expect(fileNamesInOrder(table)).toEqual(NEWEST_FIRST_FILE_NAMES);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
