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
 * - The list comes from `getFileLogs('Yes')` → `get('/v1/file-logs', { IsActive: 'Yes' })`.
 * - The file log is a real table whose accessible name is "File log"; each data row's
 *   first cell is the file name.
 * - Process date shows as "YYYY-MM-DD HH:mm" (shared date formatter).
 * - The count reads "{N} file(s)" pluralised as the prototype does: "1 file", "6 files".
 * - The status badge shows `CurrentStatus` as returned and carries its colour intent on
 *   a `data-intent` attribute (`success` | `error` | `warning` | `neutral`) — jsdom
 *   cannot see Tailwind colours, so this attribute is the observable intent contract.
 * - A failed load shows a `role="alert"` message ("couldn't load …") with a
 *   "Try again" button that refetches.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import FileLogPage from '@/app/(authenticated)/file-log/page';
import FilesPage from '@/app/(authenticated)/files/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { get } from '@/lib/api/client';
import type { APIError } from '@/types/api';
import type { FileLogList } from '@/types/api-generated';
// Project-wide entity factories and identity source — never re-define mock data here.
import {
  createFileLog,
  createFileLogList,
  createMixedFileLogEntries,
  FILE_STATUS_IMPORT_SUCCESSFUL,
  FILE_STATUS_VALIDATING,
  FILE_STATUS_VALIDATION_FAILED,
} from '@/mocks/data/file-log';
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME, FILE_IMPORTER_ROLE_NAME } from '@/mocks/data/role';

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

const fileLogLoadFailure: APIError = {
  message: 'Internal Server Error: Something went wrong on the server',
  statusCode: 500,
  details: [
    'Please try again later or contact support if the problem persists.',
  ],
  endpoint: '/transactions-api/v1/file-logs?IsActive=Yes',
};

type FileLogsAnswer = { list: FileLogList } | { failure: APIError };

/**
 * Answers `GET /v1/file-logs?IsActive=Yes` with each answer in turn (the last one
 * repeats). Any other call stays pending, so later stories' calls on these pages
 * never add their own error states to this story's assertions.
 */
const answerFileLogsWith = (...answers: FileLogsAnswer[]) => {
  const remainingAnswers = [...answers];
  mockGet.mockImplementation(
    (endpoint: string, params?: Record<string, unknown>) => {
      if (endpoint !== '/v1/file-logs' || params?.IsActive !== 'Yes') {
        return new Promise(() => {});
      }
      const answer = remainingAnswers[0];
      if (remainingAnswers.length > 1) remainingAnswers.shift();
      return 'failure' in answer
        ? Promise.reject(answer.failure)
        : Promise.resolve(answer.list);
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

  // AC-1
  it('lists every file newest first with name, process date, records and status under the role’s own title and a file count', async () => {
    // Served oldest first, so the newest-first order must come from the screen's default sort.
    answerFileLogsWith({
      list: createFileLogList(createMixedFileLogEntries().reverse()),
    });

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

    const newestRow = rowOfFile(importerTable, 'transactions_2026-04-20.csv');
    expect(within(newestRow).getByText('2026-04-20 10:31')).toBeInTheDocument();
    expect(
      within(newestRow).getByRole('cell', { name: '31' }),
    ).toBeInTheDocument();
    expect(
      within(newestRow).getByText(FILE_STATUS_VALIDATING),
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

    const oldestRow = rowOfFile(approverTable, 'transactions_2026-04-15.csv');
    expect(within(oldestRow).getByText('2026-04-15 17:52')).toBeInTheDocument();
    expect(
      within(oldestRow).getByRole('cell', { name: '20' }),
    ).toBeInTheDocument();
    expect(
      within(oldestRow).getByText(FILE_STATUS_IMPORT_SUCCESSFUL),
    ).toBeInTheDocument();
  });

  // AC-2
  it('shows each status as its back-end text with a success, error, warning or neutral intent', async () => {
    const unlistedStatus = 'Awaiting manual review';
    answerFileLogsWith({
      list: createFileLogList([
        createFileLog({
          Id: 14,
          CurrentFileName: 'imported.csv',
          ProcessDate: '2026-04-14 09:00:00',
          CurrentStatus: FILE_STATUS_IMPORT_SUCCESSFUL,
        }),
        createFileLog({
          Id: 13,
          CurrentFileName: 'rejected.csv',
          ProcessDate: '2026-04-13 09:00:00',
          CurrentStatus: FILE_STATUS_VALIDATION_FAILED,
        }),
        createFileLog({
          Id: 12,
          CurrentFileName: 'checking.csv',
          ProcessDate: '2026-04-12 09:00:00',
          CurrentStatus: FILE_STATUS_VALIDATING,
        }),
        createFileLog({
          Id: 11,
          CurrentFileName: 'unlisted.csv',
          ProcessDate: '2026-04-11 09:00:00',
          CurrentStatus: unlistedStatus,
        }),
      ]),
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
      await intentOfStatusIn('imported.csv', FILE_STATUS_IMPORT_SUCCESSFUL),
    ).toHaveAttribute('data-intent', 'success');
    expect(
      await intentOfStatusIn('rejected.csv', FILE_STATUS_VALIDATION_FAILED),
    ).toHaveAttribute('data-intent', 'error');
    expect(
      await intentOfStatusIn('checking.csv', FILE_STATUS_VALIDATING),
    ).toHaveAttribute('data-intent', 'warning');
    expect(
      await intentOfStatusIn('unlisted.csv', unlistedStatus),
    ).toHaveAttribute('data-intent', 'neutral');
  });

  // AC-5
  it('says no files are uploaded yet, with role-specific guidance and no action for the Approver', async () => {
    answerFileLogsWith({ list: createFileLogList([]) });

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

  // AC-6
  it('shows an error with Try again when the list cannot be loaded, and trying again reloads it', async () => {
    answerFileLogsWith(
      { failure: fileLogLoadFailure },
      { list: createFileLogList() },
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
