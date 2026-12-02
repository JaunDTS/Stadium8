/**
 * Story Metadata:
 * - Route: /files
 * - Target File: web/src/app/(authenticated)/files/page.tsx
 *
 * Tests for Epic file-upload-and-file-log, Story 2: Upload a transactions file and
 * see the outcome.
 *
 * Render scope: full page. `FilesPage` (/files, File Importer) and `FileLogPage`
 * (/file-log, Approver) are rendered inside the providers the real app supplies:
 * `SignedInUserProvider` (what `AppFrame` provides) and `ToastProvider` with its
 * `ToastContainer` (what the root layout provides).
 *
 * Contract this test assumes (will fail until implemented — TDD red):
 * - Upload card (File Importer only), heading "Upload a transactions file".
 * - The ghost "Choose file" button opens a visually hidden file input (accepts
 *   .csv,.txt) that carries the same "Choose file" label. Next to it: the chosen
 *   file's name, or "No file chosen".
 * - "Upload" button: disabled with no file; reads "Uploading…" and is disabled while
 *   the upload runs. No file-setting control exists — the single active setting is
 *   looked up from GET /v1/file-settings.
 * - The empty log's "Choose a file to upload" button opens that same file input.
 * - The upload outcome is shown in the shared `Alert` (role="alert") under the card,
 *   with its "Dismiss upload message" button inside it: heading "Upload failed" or
 *   "{file name} was uploaded", then the back-end's Messages. MessageType is hidden.
 * - A successful upload also raises a toast (the shared toast system) with its
 *   "Dismiss message" button.
 * - A failed upload is either a rejected call (e.g. a 500 carrying the back-end's
 *   Messages) or a 200 reply whose `MessageType` is "Error". Duplicate files are NOT
 *   refused at upload — the back-end detects them later, during processing.
 * - The file log loads `GET /v1/file-logs` with `IsActive=Yes` and `IsActive=No`; this
 *   mock back-end answers each query with the matching files.
 *
 * Only `@/lib/api/client` is mocked; navigation hooks are stubbed for jsdom.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { ReactElement } from 'react';

// Import based on Story Metadata Target File — will fail until implemented (TDD red)
import FilesPage from '@/app/(authenticated)/files/page';
import FileLogPage from '@/app/(authenticated)/file-log/page';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { ToastContainer } from '@/components/toast/ToastContainer';
import { ToastProvider } from '@/contexts/ToastContext';
import { apiClient, get } from '@/lib/api/client';
import type { APIError, QueryParams } from '@/types/api';
import type { DefaultResponse, FileLog } from '@/types/api-generated';
// Project-wide mock data — never re-define mock data here.
import {
  createFailedUploadResponse,
  createUploadResponse,
} from '@/mocks/data/default-response';
import {
  createFileLog,
  createFileLogListFor,
  createMixedFileLogEntries,
  FILE_STATUS_FINISHED,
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

const NEW_FILE_ID = 7;
const NEW_FILE_NAME = 'transactions_2026-04-21.csv';
const REFUSED_FILE_NAME = 'transactions_2026-04-15.csv';
const UPLOAD_ENDPOINT = '/transactions-api/v1/files/upload';
const REFUSED_UPLOAD_MESSAGE = createFailedUploadResponse().Messages?.[0] ?? '';
/** "Every couple of seconds": how often the log is re-checked for a just-uploaded file. */
const UPLOADED_FILE_RECHECK_INTERVAL_MS = 2_000;

const newlyUploadedFile = createFileLog({
  Id: NEW_FILE_ID,
  CurrentFileName: NEW_FILE_NAME,
  ProcessDate: '2026-04-21 09:15:00',
});

/** A 500 reply: the client rejects with the back-end's Messages as `details`. */
const uploadServerFailure: APIError = {
  message: 'Internal Server Error: Something went wrong on the server',
  statusCode: 500,
  details: createFailedUploadResponse().Messages ?? [],
  endpoint: UPLOAD_ENDPOINT,
};

const backendUnreachable: APIError = {
  message: 'Network error: Unable to connect to the API server',
  statusCode: 0,
  details: ['Please check your internet connection and try again.'],
  endpoint: UPLOAD_ENDPOINT,
};

interface BackendScenario {
  fileLogEntries: FileLog[];
  upload: () => Promise<DefaultResponse>;
}

let backend: BackendScenario;

function notFound(endpoint: string): APIError {
  return {
    message: 'Not Found: The requested resource does not exist',
    statusCode: 404,
    details: ['Resource not found.'],
    endpoint,
  };
}

/** The TransactionManagement back-end's read endpoints this screen uses. */
function respondTo(endpoint: string, params?: QueryParams): Promise<unknown> {
  if (endpoint === '/v1/file-logs') {
    return Promise.resolve(
      createFileLogListFor(params?.IsActive, backend.fileLogEntries),
    );
  }
  if (endpoint === '/v1/file-settings') {
    return Promise.resolve(createFileSettingReadList());
  }
  if (endpoint.startsWith('/v1/file-process-logs/')) {
    return Promise.resolve(
      createFileProcessLogList(
        createFileProcessSteps(FILE_STATUS_FINISHED, NEW_FILE_NAME),
      ),
    );
  }
  if (endpoint === '/v1/files/validation-errors/columns') {
    return Promise.resolve(createValidationErrorColumnList());
  }
  if (endpoint === '/v1/files/validation-errors') {
    return Promise.resolve(createValidationErrors([]));
  }
  return Promise.reject(notFound(endpoint));
}

/** A successful upload: the back-end adds the new file to the log and returns its Id. */
function uploadSucceeds(): Promise<DefaultResponse> {
  backend.fileLogEntries = [newlyUploadedFile, ...createMixedFileLogEntries()];
  return Promise.resolve(createUploadResponse({ Id: NEW_FILE_ID }));
}

function renderScreen(screenElement: ReactElement, roleName: string) {
  return render(
    <ToastProvider>
      <SignedInUserProvider value={userInfoFor(roleName)}>
        {screenElement}
      </SignedInUserProvider>
      <ToastContainer />
    </ToastProvider>,
  );
}

function transactionsFile(fileName: string): File {
  return new File(
    [
      'Reference,TransactionDate,AccountNumber,Description,Amount,TransactionType,Currency\n',
    ],
    fileName,
    { type: 'text/csv' },
  );
}

/** The upload-result alert: the `role="alert"` that holds "Dismiss upload message". */
function currentUploadAlert(): HTMLElement {
  const dismissUploadMessage = screen.getByRole('button', {
    name: 'Dismiss upload message',
  });
  const uploadAlert =
    dismissUploadMessage.closest<HTMLElement>('[role="alert"]');
  expect(uploadAlert).not.toBeNull();
  return uploadAlert as HTMLElement;
}

/** The file names down the file log, top row first. */
function fileNamesInOrder(fileLogTable: HTMLElement): (string | undefined)[] {
  return within(fileLogTable)
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('cell').length > 0)
    .map((row) => within(row).getAllByRole('cell')[0].textContent?.trim());
}

async function findUploadAlert(): Promise<HTMLElement> {
  await screen.findByRole('button', { name: 'Dismiss upload message' });
  return currentUploadAlert();
}

describe('Epic file-upload-and-file-log, Story 2: Upload a transactions file', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    backend = {
      fileLogEntries: createMixedFileLogEntries(),
      upload: uploadSucceeds,
    };
    mockGet.mockImplementation((endpoint: string, params?: QueryParams) =>
      respondTo(endpoint, params),
    );
    mockApiClient.mockImplementation(
      (endpoint: string, options?: { params?: QueryParams }) =>
        endpoint === '/v1/files/upload'
          ? backend.upload()
          : respondTo(endpoint, options?.params),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC-1
  it('shows the chosen file name, keeps Upload disabled until a file is chosen and while it runs, and offers no file-setting choice', async () => {
    const user = userEvent.setup();
    let resolveUpload: (response: DefaultResponse) => void = () => undefined;
    backend.upload = () =>
      new Promise<DefaultResponse>((resolve) => {
        resolveUpload = (response) => {
          backend.fileLogEntries = [
            newlyUploadedFile,
            ...createMixedFileLogEntries(),
          ];
          resolve(response);
        };
      });

    const { unmount } = renderScreen(<FilesPage />, FILE_IMPORTER_ROLE_NAME);

    expect(await screen.findByText('No file chosen')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeDisabled();
    expect(screen.queryByText(/file setting/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('combobox', { name: /setting/i }),
    ).not.toBeInTheDocument();

    await user.upload(
      screen.getByLabelText('Choose file'),
      transactionsFile(NEW_FILE_NAME),
    );

    expect(screen.getByText(NEW_FILE_NAME)).toBeInTheDocument();
    expect(screen.queryByText('No file chosen')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Upload' }));

    expect(
      await screen.findByRole('button', { name: 'Uploading…' }),
    ).toBeDisabled();

    resolveUpload(createUploadResponse({ Id: NEW_FILE_ID }));
    expect(await findUploadAlert()).toBeInTheDocument();
    unmount();

    backend.fileLogEntries = [];
    renderScreen(<FilesPage />, FILE_IMPORTER_ROLE_NAME);

    const chooseFromEmptyLog = await screen.findByRole('button', {
      name: 'Choose a file to upload',
    });
    const fileInput = screen.getByLabelText('Choose file');
    let pickerOpened = false;
    fileInput.addEventListener('click', () => {
      pickerOpened = true;
    });

    await user.click(chooseFromEmptyLog);
    expect(pickerOpened).toBe(true);

    pickerOpened = false;
    await user.click(screen.getByRole('button', { name: 'Choose file' }));
    expect(pickerOpened).toBe(true);

    await user.upload(fileInput, transactionsFile(NEW_FILE_NAME));

    expect(screen.getByText(NEW_FILE_NAME)).toBeInTheDocument();
    expect(screen.queryByText('No file chosen')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeEnabled();
  });

  // AC-2
  // Data-contract: full chain verified during manual checklist
  it("shows a successful upload's outcome with the back-end's messages under the card, plus a dismissible confirmation", async () => {
    const user = userEvent.setup();
    renderScreen(<FilesPage />, FILE_IMPORTER_ROLE_NAME);

    await user.upload(
      await screen.findByLabelText('Choose file'),
      transactionsFile(NEW_FILE_NAME),
    );
    await user.click(screen.getByRole('button', { name: 'Upload' }));

    const uploadAlert = await findUploadAlert();
    expect(uploadAlert).toHaveTextContent(`${NEW_FILE_NAME} was uploaded`);
    expect(uploadAlert).toHaveTextContent('20 transactions added.');
    expect(uploadAlert).not.toHaveTextContent('MessageType');

    const dismissConfirmation = screen.getByRole('button', {
      name: 'Dismiss message',
    });
    expect(uploadAlert).not.toContainElement(dismissConfirmation);

    await user.click(dismissConfirmation);

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Dismiss message' }),
      ).not.toBeInTheDocument();
    });
    expect(uploadAlert).toBeInTheDocument();
  });

  // AC-3
  // Data-contract: full chain verified during manual checklist
  it("shows the back-end's own message for a failed upload, with no confirmation, and reports an unreachable back-end", async () => {
    const user = userEvent.setup();
    backend.upload = () => Promise.reject(uploadServerFailure);
    renderScreen(<FilesPage />, FILE_IMPORTER_ROLE_NAME);

    await user.upload(
      await screen.findByLabelText('Choose file'),
      transactionsFile(REFUSED_FILE_NAME),
    );
    await user.click(screen.getByRole('button', { name: 'Upload' }));

    const serverFailureAlert = await findUploadAlert();
    expect(serverFailureAlert).toHaveTextContent('Upload failed');
    expect(serverFailureAlert).toHaveTextContent(REFUSED_UPLOAD_MESSAGE);
    expect(serverFailureAlert).not.toHaveTextContent('MessageType');
    expect(
      screen.queryByRole('button', { name: 'Dismiss message' }),
    ).not.toBeInTheDocument();

    backend.upload = () => Promise.reject(backendUnreachable);
    await user.upload(
      screen.getByLabelText('Choose file'),
      transactionsFile(REFUSED_FILE_NAME),
    );
    await user.click(screen.getByRole('button', { name: 'Upload' }));

    await waitFor(() => {
      expect(currentUploadAlert()).toHaveTextContent(
        /unable to connect to the API server|check your internet connection/i,
      );
    });
    const unreachableAlert = currentUploadAlert();
    expect(unreachableAlert).toHaveTextContent('Upload failed');
    expect(unreachableAlert).not.toHaveTextContent(REFUSED_UPLOAD_MESSAGE);
    expect(
      screen.queryByRole('button', { name: 'Dismiss message' }),
    ).not.toBeInTheDocument();
  });

  // AC-3
  // Data-contract: full chain verified during manual checklist
  it("treats a 200 reply whose MessageType is 'Error' as a failed upload, showing the back-end's message and no confirmation", async () => {
    const user = userEvent.setup();
    backend.upload = () => Promise.resolve(createFailedUploadResponse());
    renderScreen(<FilesPage />, FILE_IMPORTER_ROLE_NAME);

    await user.upload(
      await screen.findByLabelText('Choose file'),
      transactionsFile(REFUSED_FILE_NAME),
    );
    await user.click(screen.getByRole('button', { name: 'Upload' }));

    const refusedAlert = await findUploadAlert();
    expect(refusedAlert).toHaveTextContent('Upload failed');
    expect(refusedAlert).toHaveTextContent(REFUSED_UPLOAD_MESSAGE);
    expect(refusedAlert).not.toHaveTextContent(
      `${REFUSED_FILE_NAME} was uploaded`,
    );
    expect(refusedAlert).not.toHaveTextContent('MessageType');
    expect(
      screen.queryByRole('button', { name: 'Dismiss message' }),
    ).not.toBeInTheDocument();
  });

  // AC-4
  it('puts the new file at the top of the file log after an upload, even when the log was sorted on another column', async () => {
    const user = userEvent.setup();
    renderScreen(<FilesPage />, FILE_IMPORTER_ROLE_NAME);

    const fileLogTable = await screen.findByRole('table', { name: 'File log' });
    await user.click(
      within(fileLogTable).getByRole('button', { name: 'Records' }),
    );
    expect(
      within(fileLogTable).getByRole('columnheader', { name: 'Records' }),
    ).toHaveAttribute('aria-sort', 'ascending');
    expect(fileNamesInOrder(fileLogTable)).toEqual([
      'transactions_2026-04-17.txt',
      'transactions_2026-04-19.csv',
      'transactions_2026-04-15.csv',
      'transactions_2026-04-18.csv',
      'transactions_2026-04-20.csv',
      'transactions_2026-04-16.csv',
    ]);

    await user.upload(
      screen.getByLabelText('Choose file'),
      transactionsFile(NEW_FILE_NAME),
    );
    await user.click(screen.getByRole('button', { name: 'Upload' }));

    await waitFor(() => {
      expect(
        fileNamesInOrder(screen.getByRole('table', { name: 'File log' })),
      ).toEqual([
        NEW_FILE_NAME,
        ...createMixedFileLogEntries().map((file) => file.CurrentFileName),
      ]);
    });
    const reloadedTable = screen.getByRole('table', { name: 'File log' });
    expect(
      within(reloadedTable).getByRole('columnheader', { name: 'Process date' }),
    ).toHaveAttribute('aria-sort', 'descending');
    expect(
      within(reloadedTable).getByRole('columnheader', { name: 'Records' }),
    ).toHaveAttribute('aria-sort', 'none');
  });

  // AC-4
  it('lists and selects the new file without a page refresh when the back-end adds it to the log a moment after the upload', async () => {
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
    backend.upload = () =>
      Promise.resolve(createUploadResponse({ Id: NEW_FILE_ID }));
    renderScreen(<FilesPage />, FILE_IMPORTER_ROLE_NAME);

    await user.upload(
      await screen.findByLabelText('Choose file'),
      transactionsFile(NEW_FILE_NAME),
    );
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await findUploadAlert()).toHaveTextContent(
      `${NEW_FILE_NAME} was uploaded`,
    );

    const reloadedTable = await screen.findByRole('table', {
      name: 'File log',
    });
    expect(fileNamesInOrder(reloadedTable)).toEqual(
      createMixedFileLogEntries().map((file) => file.CurrentFileName),
    );

    await vi.advanceTimersByTimeAsync(UPLOADED_FILE_RECHECK_INTERVAL_MS);
    expect(screen.getByRole('table', { name: 'File log' })).toBeInTheDocument();
    expect(screen.queryByText('Loading files…')).not.toBeInTheDocument();

    backend.fileLogEntries = [
      newlyUploadedFile,
      ...createMixedFileLogEntries(),
    ];
    await vi.advanceTimersByTimeAsync(UPLOADED_FILE_RECHECK_INTERVAL_MS);

    await waitFor(() => {
      expect(
        fileNamesInOrder(screen.getByRole('table', { name: 'File log' }))[0],
      ).toBe(NEW_FILE_NAME);
    });
    const newFileRow = screen
      .getByRole('button', { name: NEW_FILE_NAME })
      .closest('tr');
    expect(newFileRow).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('region', { name: 'File details' }),
    ).toHaveTextContent(NEW_FILE_NAME);
    expect(
      within(screen.getByRole('table', { name: 'File log' })).getByRole(
        'columnheader',
        { name: 'Process date' },
      ),
    ).toHaveAttribute('aria-sort', 'descending');
  });

  // AC-6
  it('shows an Approver no upload card and no way to choose or upload a file on File log', async () => {
    const { unmount } = renderScreen(<FileLogPage />, APPROVER_ROLE_NAME);

    expect(
      await screen.findByRole('cell', { name: 'transactions_2026-04-20.csv' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Upload a transactions file' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Choose file')).not.toBeInTheDocument();
    expect(screen.queryByText('Choose file')).not.toBeInTheDocument();
    expect(screen.queryByText('No file chosen')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Upload' }),
    ).not.toBeInTheDocument();
    unmount();

    backend.fileLogEntries = [];
    renderScreen(<FileLogPage />, APPROVER_ROLE_NAME);

    expect(
      await screen.findByText('No files uploaded yet.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Choose a file to upload' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Choose file')).not.toBeInTheDocument();
  });
});
