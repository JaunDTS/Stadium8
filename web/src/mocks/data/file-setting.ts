import type {
  FileSettingRead,
  FileSettingReadList,
} from '@/types/api-generated';

/**
 * One `GET /v1/file-settings` entry. Defaults to the single active setting the
 * upload looks up and sends as `FileSettingId` / `FileSettingName`; never shown.
 */
export const createFileSetting = (
  overrides: Partial<FileSettingRead> = {},
): FileSettingRead => ({
  Id: 1,
  Name: 'Bank transactions import',
  SourceId: 1,
  SourceName: 'Bank file drop',
  TypeId: 1,
  TypeName: 'CSV',
  Direction: 'Inbound',
  StagingSchema: 'staging',
  StagingTable: 'TransactionImport',
  TargetSchema: 'dbo',
  TargetTable: 'Transaction',
  ProcessDefinitionId: 'TransactionImport:1:4',
  ProcessDefinitionName: 'Transaction import',
  IsActive: true,
  LastChangedUser: 'Sarah',
  LastChangedDate: '2025-04-30 15:00:00',
  ...overrides,
});

/**
 * `GET /v1/file-settings` body. Defaults to the one active setting next to a
 * retired inactive one, so the lookup must pick the active setting.
 */
export const createFileSettingReadList = (
  settings: FileSettingRead[] = [
    createFileSetting({
      Id: 2,
      Name: 'Legacy bank transactions import',
      IsActive: false,
    }),
    createFileSetting(),
  ],
): FileSettingReadList => ({
  FileSettings: settings,
});
