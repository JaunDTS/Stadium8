import type { RoleRead, UserInfoRead } from '@/types/api-generated';

import {
  APPROVER_ROLE_NAME,
  createRole,
  FILE_IMPORTER_ROLE_NAME,
} from './role';
import { createUserInfo } from './user-info';

/**
 * Role names `userInfoFor` accepts. `'No Role'` is a signed-in user holding
 * neither app role (empty `Roles[]`), which the app answers with a no-access message.
 */
export type MockRoleName =
  | typeof FILE_IMPORTER_ROLE_NAME
  | typeof APPROVER_ROLE_NAME
  | 'No Role';

export const NO_ROLE = 'No Role' as const;

const rolesByName: Record<MockRoleName, RoleRead[]> = {
  [FILE_IMPORTER_ROLE_NAME]: [
    createRole({ Id: 1, Name: FILE_IMPORTER_ROLE_NAME }),
  ],
  [APPROVER_ROLE_NAME]: [createRole({ Id: 2, Name: APPROVER_ROLE_NAME })],
  [NO_ROLE]: [],
};

const usersByRole: Record<MockRoleName, Partial<UserInfoRead>> = {
  [FILE_IMPORTER_ROLE_NAME]: {
    Id: 101,
    Email: 'john.doe@example.com',
    FirstName: 'John',
    LastName: 'Doe',
  },
  [APPROVER_ROLE_NAME]: {
    Id: 102,
    Email: 'sarah.naidoo@example.com',
    FirstName: 'Sarah',
    LastName: 'Naidoo',
  },
  [NO_ROLE]: {
    Id: 103,
    Email: 'pat.mokoena@example.com',
    FirstName: 'Pat',
    LastName: 'Mokoena',
  },
};

const isKnownRoleName = (roleName: string): roleName is MockRoleName =>
  roleName in rolesByName;

/**
 * The `GET /v1/auth/userinfo` body for a signed-in user holding `roleName`.
 * The app gates navigation and access on `Roles[].Name`. Any other name (e.g. the
 * auth spec's example `'Viewer'`) yields a user holding just that unrecognised role.
 * Pass overrides for edge cases, e.g. `{ FirstName: '', LastName: '' }` to
 * exercise the Email fallback.
 */
export const userInfoFor = (
  roleName: string,
  overrides: Partial<UserInfoRead> = {},
): UserInfoRead => {
  const roles = isKnownRoleName(roleName)
    ? rolesByName[roleName]
    : [createRole({ Id: 99, Name: roleName })];
  const userDefaults = isKnownRoleName(roleName)
    ? usersByRole[roleName]
    : usersByRole[NO_ROLE];
  return createUserInfo({
    ...userDefaults,
    Roles: roles,
    RolesString: roles.map((role) => role.Name).join(', '),
    ...overrides,
  });
};
