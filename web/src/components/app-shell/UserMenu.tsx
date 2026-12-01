'use client';

import { SignOutFailedAlert } from '@/components/app-shell/SignOutFailedAlert';
import { useSignOut } from '@/components/app-shell/useSignOut';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { initialsOf } from '@/lib/auth/signed-in-user';
import type { UserInfoRead } from '@/types/api-generated';

/**
 * The top bar's user menu: the initials avatar opens a menu with the user's email and
 * "Sign out". A sign-out the service doesn't confirm keeps the user in the app and shows
 * an error with "Try again" beneath the avatar.
 */
export function UserMenu({ user }: { user: UserInfoRead }) {
  const { signOut, isSigningOut, signOutFailed } = useSignOut();
  const email = user.Email?.trim();

  return (
    <div className="relative">
      {/* Non-modal: a modal menu aria-hides the frame while it still holds the focusable trigger and nav links (axe aria-hidden-focus). Escape and outside clicks still close it and return focus to the trigger. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label="Open user menu"
          className="bg-brand-avatar text-brand-avatar-foreground focus-visible:outline-ring flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid"
        >
          <span aria-hidden="true">{initialsOf(user)}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {email && (
            <>
              <DropdownMenuLabel className="text-muted-foreground font-normal">
                {email}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            disabled={isSigningOut}
            onSelect={() => void signOut('user')}
          >
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {signOutFailed && (
        <SignOutFailedAlert
          onRetry={() => void signOut('user')}
          className="absolute top-full right-0 z-40 mt-3 w-80"
        />
      )}
    </div>
  );
}
