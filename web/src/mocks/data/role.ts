import type { RoleRead } from '@/types/api-generated';

/** The only two back-end role names the app recognises (project.md §Roles & Permissions). */
export const FILE_IMPORTER_ROLE_NAME = 'File Importer';
export const APPROVER_ROLE_NAME = 'Approver';

export const createRole = (overrides: Partial<RoleRead> = {}): RoleRead => ({
  Id: 1,
  Name: FILE_IMPORTER_ROLE_NAME,
  LastChangedUser: 'Sarah',
  LastChangedDate: '2025-04-30 15:00:00',
  ...overrides,
});
