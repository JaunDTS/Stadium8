'use client';

import { SignOutFailedAlert } from '@/components/app-shell/SignOutFailedAlert';
import { useSignOut } from '@/components/app-shell/useSignOut';
import { Button } from '@/components/ui/button';

/** Shown inside the frame, in place of any screen, to a signed-in user who holds neither app role. */
export function NoRoleMessage() {
  const { signOut, signOutFailed } = useSignOut();

  return (
    <section aria-labelledby="no-role-heading" className="max-w-xl space-y-3">
      <h1 id="no-role-heading" className="text-2xl">
        You don&apos;t have access to Transaction Management
      </h1>
      <p>
        Your account doesn&apos;t have a File Importer or Approver role. Ask
        your system administrator to give you one.
      </p>
      {signOutFailed && (
        <SignOutFailedAlert onRetry={() => void signOut('user')} />
      )}
      <Button variant="secondary" onClick={() => void signOut('user')}>
        Sign out
      </Button>
    </section>
  );
}
