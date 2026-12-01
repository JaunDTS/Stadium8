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

/** The screens behind the side navigation, by the name the user sees. */
export const SCREEN_NAMES = [
  'Files',
  'File log',
  'Transactions',
  'Transaction records',
] as const;
export type ScreenName = (typeof SCREEN_NAMES)[number];

/** Each screen's address and the one role allowed to use it (BR2). */
const SCREEN_ACCESS: Record<ScreenName, { path: string; role: AppRole }> = {
  Files: { path: SCREEN_PATHS.files, role: 'File Importer' },
  'File log': { path: SCREEN_PATHS.fileLog, role: 'Approver' },
  Transactions: { path: SCREEN_PATHS.transactions, role: 'Approver' },
  'Transaction records': {
    path: SCREEN_PATHS.transactionRecords,
    role: 'Approver',
  },
};

/** The screens each role can use, in side-navigation order; the first is the role's landing screen (BR3). */
const SCREENS_BY_ROLE: Record<AppRole, readonly ScreenName[]> = {
  'File Importer': ['Files'],
  Approver: ['Transactions', 'Transaction records', 'File log'],
};

export const screensFor = (appRole: AppRole): readonly ScreenName[] =>
  SCREENS_BY_ROLE[appRole];

export const landingScreenFor = (appRole: AppRole): ScreenName =>
  SCREENS_BY_ROLE[appRole][0];

export const pathOfScreen = (screenName: ScreenName): string =>
  SCREEN_ACCESS[screenName].path;

export const roleRequiredFor = (screenName: ScreenName): AppRole =>
  SCREEN_ACCESS[screenName].role;

export const canUseScreen = (appRole: AppRole, screenName: ScreenName) =>
  SCREEN_ACCESS[screenName].role === appRole;

/** Whether `pathname` is the screen's address or an address beneath it. */
export const isPathOfScreen = (pathname: string, screenName: ScreenName) => {
  const screenPath = pathOfScreen(screenName);
  return pathname === screenPath || pathname.startsWith(`${screenPath}/`);
};

/** The screen an address belongs to, or `undefined` for an address outside the role-guarded screens. */
export const screenAtPath = (pathname: string): ScreenName | undefined =>
  SCREEN_NAMES.find((screenName) => isPathOfScreen(pathname, screenName));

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
  return appRole ? pathOfScreen(landingScreenFor(appRole)) : '/';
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
