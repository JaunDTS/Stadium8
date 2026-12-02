import { getFileSettings, uploadFile } from '@/lib/api/endpoints';
import { isAPIError } from '@/lib/api/error-messages';
import { isSessionEndedError } from '@/lib/auth/sign-out';
import type { FileSettingRead } from '@/types/api-generated';

interface ActiveFileSetting {
  id: number;
  name: string;
}

export type ActiveFileSettingLookup =
  | { status: 'found'; setting: ActiveFileSetting }
  | { status: 'unusable'; problem: string };

export type UploadOutcome =
  | { status: 'uploaded'; fileId: number | undefined; messages: string[] }
  | { status: 'failed'; messages: string[] }
  | { status: 'session-ended' };

const NO_ACTIVE_SETTING =
  'No file setting is active on the back-end, so the file can’t be uploaded. Ask your system administrator to activate one.';
const SEVERAL_ACTIVE_SETTINGS =
  'More than one file setting is active on the back-end, so the app can’t tell which one to use. Ask your system administrator to leave only one active.';
const INCOMPLETE_ACTIVE_SETTING =
  'The active file setting on the back-end has no ID or name, so the file can’t be uploaded. Ask your system administrator to check it.';
const UNEXPECTED_FAILURE =
  'Something went wrong while uploading the file. Try again.';

/**
 * Every upload uses the one active file setting (BR5). No active setting, or more
 * than one, is a back-end configuration problem the user is told about — never guessed.
 */
export function activeFileSettingOf(
  settings: readonly FileSettingRead[],
): ActiveFileSettingLookup {
  const activeSettings = settings.filter(
    (setting) => setting.IsActive === true,
  );
  if (activeSettings.length === 0) {
    return { status: 'unusable', problem: NO_ACTIVE_SETTING };
  }
  if (activeSettings.length > 1) {
    return { status: 'unusable', problem: SEVERAL_ACTIVE_SETTINGS };
  }
  const [activeSetting] = activeSettings;
  if (activeSetting.Id === undefined || !activeSetting.Name) {
    return { status: 'unusable', problem: INCOMPLETE_ACTIVE_SETTING };
  }
  return {
    status: 'found',
    setting: { id: activeSetting.Id, name: activeSetting.Name },
  };
}

/**
 * The lines to show for a failed call: the back-end's own `Messages` when it sent
 * them (the client carries them as `details`). An unreachable back-end (status 0)
 * keeps the client's "unable to connect" wording ahead of its advice.
 */
function failureMessagesOf(error: unknown): string[] {
  if (!isAPIError(error)) return [UNEXPECTED_FAILURE];
  const details = error.details ?? [];
  if (error.statusCode === 0) return [error.message, ...details];
  return details.length > 0 ? details : [error.message];
}

/**
 * Uploads a transactions file with the single active file setting and reports the
 * back-end's outcome. A 401 from either call means the session has ended.
 */
export async function uploadWithActiveFileSetting(
  file: File,
): Promise<UploadOutcome> {
  try {
    const settingList = await getFileSettings();
    const lookup = activeFileSettingOf(settingList?.FileSettings ?? []);
    if (lookup.status === 'unusable') {
      return { status: 'failed', messages: [lookup.problem] };
    }
    const response = await uploadFile(
      {
        fileSettingId: lookup.setting.id,
        fileSettingName: lookup.setting.name,
        fileName: file.name,
      },
      file,
    );
    // The back-end may answer 200 yet report a rejected file (e.g. a duplicate) as an error.
    if (response?.MessageType?.trim().toLowerCase() === 'error') {
      return {
        status: 'failed',
        messages: response.Messages?.length
          ? response.Messages
          : [UNEXPECTED_FAILURE],
      };
    }
    return {
      status: 'uploaded',
      fileId: response?.Id,
      messages: response?.Messages ?? [],
    };
  } catch (error) {
    if (isSessionEndedError(error)) return { status: 'session-ended' };
    return { status: 'failed', messages: failureMessagesOf(error) };
  }
}
