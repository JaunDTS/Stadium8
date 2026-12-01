/**
 * Story Metadata:
 * - Route: /files (File Importer); /file-log (Approver, absence check)
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *
 * Tests for Epic file-upload-and-file-log, Story 3: File details panel with
 * processing steps.
 *
 * Render scope: full page. Each page's default export is rendered inside the
 * providers `AppFrame` and the root layout supply (`SignedInUserProvider`,
 * `ToastProvider`), so the page must render synchronously (no async server
 * component) and read the role from `useSignedInUser`.
 *
 * Contract these tests assume (will fail until implemented — TDD red):
 * - File Importer: each file name in the log is a button named with the file name;
 *   the selected file's table row carries `aria-selected="true"`.
 * - The File details panel is a `region` named "File details" (its eyebrow). It holds
 *   the file name as a level-2 heading, the status label, a "Close file details"
 *   button, and a Process date / Records / Last activity strip where each label is
 *   directly followed by its value ("—" when empty). Dates use "YYYY-MM-DD HH:mm".
 * - The steps table is a `table` named "Processing steps" (caption or
 *   aria-labelledby its heading) with columns Activity | Decision result | Start | End.
 * - With no file selected the details column shows "Select a file" /
 *   "Its processing steps and validation results appear here."
 * - A failed steps load shows an alert inside the panel mentioning the processing
 *   steps, with a "Try again" button that reloads them.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import FilesPage from '@/app/(authenticated)/files/page';
import FileLogPage from '@/app/(authenticated)/file-log/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { apiClient, get } from '@/lib/api/client';
import { createUploadResponse } from '@/mocks/data/default-response';
import {
  createFileLog,
  createFileLogList,
  createMixedFileLogEntries,
  FILE_STATUS_IMPORT_SUCCESSFUL,
  FILE_STATUS_VALIDATING,
  FILE_STATUS_VALIDATION_FAILED,
} from '@/mocks/data/file-log';
import {
  createFileProcessLogList,
  createFileProcessSteps,
} from '@/mocks/data/file-process-log';
import { createFileSettingReadList } from '@/mocks/data/file-setting';
import { userInfoFor } from '@/mocks/data/identity';
import { APPROVER_ROLE_NAME, FILE_IMPORTER_ROLE_NAME } from '@/mocks/data/role';
import { createValidationErrorColumnList } from '@/mocks/data/validation-error-column';
import { createValidationErrors } from '@/mocks/data/validation-errors';
import type { APIError, QueryParams } from '@/types/api';
import type { FileLog, FileProcessLogList } from '@/types/api-generated';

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

const processStepsFailure: APIError = {
  message: 'Internal Server Error: Something went wrong on the server',
  statusCode: 500,
  details: [
    'Please try again later or contact support if the problem persists.',
  ],
  endpoint: '/transactions-api/v1/file-process-logs/4',
};

const sampleStatusOf = (file: FileLog) => {
  if (file.CurrentStatus === FILE_STATUS_VALIDATING) {
    return FILE_STATUS_VALIDATING;
  }
  if (file.CurrentStatus === FILE_STATUS_VALIDATION_FAILED) {
    return FILE_STATUS_VALIDATION_FAILED;
  }
  return FILE_STATUS_IMPORT_SUCCESSFUL;
};

const processStepsFor = (file: FileLog): FileProcessLogList =>
  createFileProcessLogList(
    createFileProcessSteps(sampleStatusOf(file), file.CurrentFileName),
  );

/**
 * Answers every GET the Files screen can make from the shared mock data. The
 * validation endpoints (a later story) are answered too, so these tests keep
 * passing once the panel also loads validation results.
 */
function mockBackend({
  fileLogs = createMixedFileLogEntries(),
  processStepsFailuresBeforeSuccess = 0,
}: {
  fileLogs?: FileLog[];
  processStepsFailuresBeforeSuccess?: number;
} = {}) {
  let processStepsFailuresRemaining = processStepsFailuresBeforeSuccess;
  const fileWithId = (fileLogId: unknown) =>
    fileLogs.find((file) => file.Id === Number(fileLogId));

  mockGet.mockImplementation(async (endpoint: string, params?: QueryParams) => {
    if (endpoint === '/v1/file-logs') {
      return createFileLogList(fileLogs);
    }
    const processLogMatch = /^\/v1\/file-process-logs\/(\d+)$/.exec(endpoint);
    if (processLogMatch) {
      if (processStepsFailuresRemaining > 0) {
        processStepsFailuresRemaining -= 1;
        throw processStepsFailure;
      }
      const file = fileWithId(processLogMatch[1]);
      if (!file) {
        throw new Error(`No mock file with id ${processLogMatch[1]}`);
      }
      return processStepsFor(file);
    }
    if (endpoint === '/v1/files/validation-errors') {
      const file = fileWithId(params?.FileLogId);
      return file?.CurrentStatus === FILE_STATUS_VALIDATION_FAILED
        ? createValidationErrors()
        : createValidationErrors([]);
    }
    if (endpoint === '/v1/files/validation-errors/columns') {
      return createValidationErrorColumnList();
    }
    if (endpoint === '/v1/file-settings') {
      return createFileSettingReadList();
    }
    throw new Error(`Unexpected GET ${endpoint}`);
  });
  mockApiClient.mockResolvedValue(createUploadResponse());
}

function renderFilesPageAs(roleName: string) {
  return render(
    <SignedInUserProvider value={userInfoFor(roleName)}>
      <ToastProvider>
        <FilesPage />
      </ToastProvider>
    </SignedInUserProvider>,
  );
}

function renderFileLogPageAsApprover() {
  return render(
    <SignedInUserProvider value={userInfoFor(APPROVER_ROLE_NAME)}>
      <ToastProvider>
        <FileLogPage />
      </ToastProvider>
    </SignedInUserProvider>,
  );
}

const fileDetailsPanel = () =>
  screen.getByRole('region', { name: 'File details' });

describe('Epic file-upload-and-file-log, Story 3: File details panel with processing steps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // AC-1
  it("highlights the selected file's row and shows its name, status, process date, records and last activity", async () => {
    const fileWithoutLastActivity = createFileLog({
      Id: 8,
      ProcessDate: '2026-04-21 09:15:00',
      CurrentFileName: 'transactions_2026-04-21.csv',
      RecordCount: '14',
      CurrentStatus: FILE_STATUS_VALIDATING,
      LastExecutedActivityName: '',
    });
    mockBackend({
      fileLogs: [fileWithoutLastActivity, ...createMixedFileLogEntries()],
    });
    const user = userEvent.setup();
    renderFilesPageAs(FILE_IMPORTER_ROLE_NAME);

    const failedFileButton = await screen.findByRole('button', {
      name: 'transactions_2026-04-18.csv',
    });
    const failedFileRow = failedFileButton.closest('tr');
    expect(failedFileRow).not.toBeNull();
    expect(failedFileRow).not.toHaveAttribute('aria-selected', 'true');

    await user.click(failedFileButton);

    await waitFor(() => {
      expect(failedFileRow).toHaveAttribute('aria-selected', 'true');
    });
    const panel = fileDetailsPanel();
    expect(
      within(panel).getByRole('heading', {
        level: 2,
        name: 'transactions_2026-04-18.csv',
      }),
    ).toBeInTheDocument();
    expect(within(panel).getByText('Validation failed')).toBeInTheDocument();
    expect(panel).toHaveTextContent(/Process date\s*2026-04-18 13:42/);
    expect(panel).toHaveTextContent(/Records\s*27/);
    expect(panel).toHaveTextContent(/Last activity\s*Validate records/);

    const fileWithoutLastActivityButton = screen.getByRole('button', {
      name: 'transactions_2026-04-21.csv',
    });
    const fileWithoutLastActivityRow =
      fileWithoutLastActivityButton.closest('tr');
    await user.click(fileWithoutLastActivityButton);

    await waitFor(() => {
      expect(fileWithoutLastActivityRow).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
    expect(failedFileRow).not.toHaveAttribute('aria-selected', 'true');
    const switchedPanel = fileDetailsPanel();
    expect(
      within(switchedPanel).getByRole('heading', {
        level: 2,
        name: 'transactions_2026-04-21.csv',
      }),
    ).toBeInTheDocument();
    expect(switchedPanel).toHaveTextContent(/Records\s*14/);
    expect(switchedPanel).toHaveTextContent(/Last activity\s*—/);
  });

  // AC-2
  it("lists the file's processing steps with Activity, Decision result, Start and End, showing '—' for an unfinished step's End", async () => {
    mockBackend();
    const user = userEvent.setup();
    renderFilesPageAs(FILE_IMPORTER_ROLE_NAME);

    await user.click(
      await screen.findByRole('button', {
        name: 'transactions_2026-04-20.csv',
      }),
    );

    const stepsTable = await within(fileDetailsPanel()).findByRole('table', {
      name: 'Processing steps',
    });
    expect(
      within(stepsTable).getByRole('columnheader', { name: /^Activity/ }),
    ).toBeInTheDocument();
    expect(
      within(stepsTable).getByRole('columnheader', {
        name: /^Decision result/,
      }),
    ).toBeInTheDocument();
    expect(
      within(stepsTable).getByRole('columnheader', { name: /^Start/ }),
    ).toBeInTheDocument();
    expect(
      within(stepsTable).getByRole('columnheader', { name: /^End/ }),
    ).toBeInTheDocument();

    const cellTextsOfStep = (activityName: string) => {
      const stepRow = within(stepsTable)
        .getByRole('cell', { name: activityName })
        .closest('tr');
      expect(stepRow).not.toBeNull();
      return within(stepRow as HTMLElement)
        .getAllByRole('cell')
        .map((cell) => cell.textContent?.trim());
    };

    expect(cellTextsOfStep('Duplicate file check')).toEqual([
      'Duplicate file check',
      'Not a duplicate',
      '2026-04-15 17:52',
      '2026-04-15 17:53',
    ]);
    expect(cellTextsOfStep('Validate records')).toEqual([
      'Validate records',
      'In progress',
      '2026-04-15 17:53',
      '—',
    ]);
  });

  // AC-3
  it("shows the 'Select a file' placeholder until a file is chosen, and Close returns to it", async () => {
    mockBackend();
    const user = userEvent.setup();
    renderFilesPageAs(FILE_IMPORTER_ROLE_NAME);

    const fileButton = await screen.findByRole('button', {
      name: 'transactions_2026-04-19.csv',
    });
    expect(screen.getByText('Select a file')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Its processing steps and validation results appear here.',
      ),
    ).toBeInTheDocument();

    await user.click(fileButton);

    const panel = fileDetailsPanel();
    expect(
      within(panel).getByRole('heading', {
        level: 2,
        name: 'transactions_2026-04-19.csv',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Select a file')).not.toBeInTheDocument();

    await user.click(
      within(panel).getByRole('button', { name: 'Close file details' }),
    );

    expect(await screen.findByText('Select a file')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Its processing steps and validation results appear here.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', {
        level: 2,
        name: 'transactions_2026-04-19.csv',
      }),
    ).not.toBeInTheDocument();
  });

  // AC-5
  it('shows an Approver the file names as plain text with no details panel, placeholder or processing steps', async () => {
    mockBackend();
    const user = userEvent.setup();
    renderFileLogPageAsApprover();

    const fileNameText = await screen.findByText('transactions_2026-04-18.csv');
    expect(
      screen.queryByRole('button', { name: 'transactions_2026-04-18.csv' }),
    ).not.toBeInTheDocument();
    expect(fileNameText.closest('button')).toBeNull();

    await user.click(fileNameText);

    expect(
      screen.queryByRole('region', { name: 'File details' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('File details')).not.toBeInTheDocument();
    expect(screen.queryByText('Select a file')).not.toBeInTheDocument();
    expect(screen.queryByText('Processing steps')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('table', { name: 'Processing steps' }),
    ).not.toBeInTheDocument();
  });

  // AC-6
  it("shows an error with Try again when a file's processing steps can't be loaded, and Try again reloads them", async () => {
    mockBackend({ processStepsFailuresBeforeSuccess: 1 });
    const user = userEvent.setup();
    renderFilesPageAs(FILE_IMPORTER_ROLE_NAME);

    await user.click(
      await screen.findByRole('button', {
        name: 'transactions_2026-04-18.csv',
      }),
    );

    const panel = fileDetailsPanel();
    const errorAlert = await within(panel).findByRole('alert');
    expect(errorAlert).toHaveTextContent(/processing steps/i);
    expect(
      within(panel).queryByRole('table', { name: 'Processing steps' }),
    ).not.toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Try again' }));

    const stepsTable = await within(fileDetailsPanel()).findByRole('table', {
      name: 'Processing steps',
    });
    expect(
      within(stepsTable).getByRole('cell', { name: 'Duplicate file check' }),
    ).toBeInTheDocument();
    expect(errorAlert).not.toBeInTheDocument();
  });
});
