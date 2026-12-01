import type { UserInfoRead } from '@/types/api-generated';

/** The only two roles the app recognises (project.md §Roles & Permissions). */
export const APP_ROLES = ['File Importer', 'Approver'] as const;
export type AppRole = (typeof APP_ROLES)[number];

/** The session cookie the sign-in service sets. App code only checks it is present. */
export const SESSION_COOKIE_NAME = 'session';

/** Screen addresses (brief note 17). */
export const SCREEN_PATHS = {
  signIn: '/sign-in',
  files: '/files',
  fileLog: '/file-log',
  transactions: '/transactions',
  transactionRecords: '/transaction-records',
} as const;

/** The first screen each role lands on after signing in. */
const LANDING_PATH_BY_ROLE: Record<AppRole, string> = {
  'File Importer': SCREEN_PATHS.files,
  Approver: SCREEN_PATHS.transactions,
};

const normaliseRoleName = (roleName: string) => roleName.trim().toLowerCase();

const appRoleNamed = (roleName: string): AppRole | undefined =>
  APP_ROLES.find(
    (appRole) => normaliseRoleName(appRole) === normaliseRoleName(roleName),
  );

/**
 * The user's app role, read from `Roles[].Name` (falling back to the comma-separated
 * `RolesString`). A user holding both roles gets the first one listed; a user holding
 * neither gets `undefined`.
 */
export function appRoleOf(user: UserInfoRead): AppRole | undefined {
  const roleNames =
    user.Roles && user.Roles.length > 0
      ? user.Roles.map((role) => role.Name ?? '')
      : (user.RolesString ?? '').split(',');
  for (const roleName of roleNames) {
    const appRole = appRoleNamed(roleName);
    if (appRole) return appRole;
  }
  return undefined;
}

/** Where a signed-in user goes after sign-in; `/` (the no-access message) when they hold no app role. */
export function landingPathFor(user: UserInfoRead): string {
  const appRole = appRoleOf(user);
  return appRole ? LANDING_PATH_BY_ROLE[appRole] : '/';
}

/** "FirstName LastName", or the email when both names are empty. */
export function displayNameOf(user: UserInfoRead): string {
  const fullName = [user.FirstName, user.LastName]
    .map((namePart) => namePart?.trim() ?? '')
    .filter((namePart) => namePart !== '')
    .join(' ');
  return fullName || user.Email?.trim() || '';
}

/** Initials from the first and last name, or the email's first letter when there are no names. */
export function initialsOf(user: UserInfoRead): string {
  const nameInitials = [user.FirstName, user.LastName]
    .map((namePart) => namePart?.trim().charAt(0) ?? '')
    .join('');
  const initials = nameInitials || user.Email?.trim().charAt(0) || '';
  return initials.toUpperCase();
}
