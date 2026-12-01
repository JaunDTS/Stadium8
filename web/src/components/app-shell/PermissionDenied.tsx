import Link from 'next/link';
import { Lock } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  appRoleOf,
  landingScreenFor,
  pathOfScreen,
  roleRequiredFor,
  type ScreenName,
} from '@/lib/auth/signed-in-user';
import type { UserInfoRead } from '@/types/api-generated';

interface PermissionDeniedProps {
  /** The screen the user opened but their role can't use. */
  screenName: ScreenName;
  user: UserInfoRead;
}

const indefiniteArticleFor = (word: string) =>
  /^[aeiou]/i.test(word) ? 'an' : 'a';

/**
 * Shown inside the frame in place of a screen the user's role can't use (BR2): names the
 * screen, the role it needs and the user's own role, and links to the user's first screen.
 */
export function PermissionDenied({ screenName, user }: PermissionDeniedProps) {
  const requiredRole = roleRequiredFor(screenName);
  const userRole = appRoleOf(user);
  const landingScreen = userRole ? landingScreenFor(userRole) : undefined;

  return (
    <section
      aria-labelledby="permission-denied-heading"
      className="max-w-140 space-y-3 rounded-lg border p-6"
    >
      <Lock aria-hidden="true" className="text-link size-9" />
      <h1 id="permission-denied-heading" className="text-2xl">
        You don&apos;t have access to {screenName}
      </h1>
      <p>
        This screen needs the <strong>{requiredRole}</strong> role.
        {userRole &&
          ` You are signed in as ${indefiniteArticleFor(userRole)} ${userRole}.`}
      </p>
      <p className="text-muted-foreground">
        To request access, ask your system administrator to grant you the{' '}
        {requiredRole} role.
      </p>
      {landingScreen && (
        <Button asChild>
          <Link href={pathOfScreen(landingScreen)}>Go to {landingScreen}</Link>
        </Button>
      )}
    </section>
  );
}
