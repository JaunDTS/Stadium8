import {
  appRoleOf,
  displayNameOf,
  initialsOf,
} from '@/lib/auth/signed-in-user';
import type { UserInfoRead } from '@/types/api-generated';

interface TopBarProps {
  /** The signed-in user; omit on screens shown before sign-in. */
  user?: UserInfoRead;
}

/** The brand top bar: app name, and once signed in the user's name, role label and initials. */
export function TopBar({ user }: TopBarProps) {
  return (
    <header className="bg-brand text-brand-foreground flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-2">
      <span className="text-base font-semibold">Transaction Management</span>
      {user && <SignedInUserSummary user={user} />}
    </header>
  );
}

function SignedInUserSummary({ user }: { user: UserInfoRead }) {
  const roleLabel = appRoleOf(user);

  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-col items-end leading-tight">
        <span className="font-semibold">{displayNameOf(user)}</span>
        {roleLabel && <span className="text-xs">{roleLabel}</span>}
      </div>
      <span
        aria-hidden="true"
        className="bg-brand-avatar text-brand-avatar-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
      >
        {initialsOf(user)}
      </span>
    </div>
  );
}
