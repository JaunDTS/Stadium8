import type { UserInfoRead } from '@/types/api-generated';

import { createRole } from './role';

/** Signed-in user as returned by `GET /v1/auth/userinfo`. Defaults to a File Importer. */
export const createUserInfo = (
  overrides: Partial<UserInfoRead> = {},
): UserInfoRead => {
  const roles = overrides.Roles ?? [createRole()];
  return {
    Id: 101,
    Email: 'john.doe@example.com',
    FirstName: 'John',
    LastName: 'Doe',
    RolesString: roles.map((role) => role.Name).join(', '),
    Roles: roles,
    LastChangedUser: 'Sarah',
    LastChangedDate: '2025-04-30 15:00:00',
    ...overrides,
  };
};
