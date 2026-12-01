'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

import { NoRoleMessage } from '@/components/app-shell/NoRoleMessage';
import { SignedInUserProvider } from '@/components/app-shell/SignedInUserContext';
import { TopBar } from '@/components/app-shell/TopBar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { statusCodeOf } from '@/lib/api/error-messages';
import { getUserInfo } from '@/lib/api/endpoints';
import { appRoleOf, SCREEN_PATHS } from '@/lib/auth/signed-in-user';
import type { UserInfoRead } from '@/types/api-generated';

type SessionCheck =
  | { status: 'checking' }
  | { status: 'signed-in'; user: UserInfoRead }
  | { status: 'unavailable' };

/**
 * The signed-in frame every screen sits in. It confirms the session through userinfo on
 * every load and shows nothing of the screen until that succeeds: no live session sends
 * the user to sign-in, and a user holding neither role gets the no-access message.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [sessionCheck, setSessionCheck] = useState<SessionCheck>({
    status: 'checking',
  });
  const [checkAttempt, setCheckAttempt] = useState(0);

  const sendToSignIn = useEffectEvent(() => {
    router.replace(SCREEN_PATHS.signIn);
  });

  useEffect(() => {
    let isCurrentCheck = true;
    getUserInfo().then(
      (user) => {
        if (!isCurrentCheck) return;
        if (user) {
          setSessionCheck({ status: 'signed-in', user });
        } else {
          sendToSignIn();
        }
      },
      (error: unknown) => {
        if (!isCurrentCheck) return;
        if (statusCodeOf(error) === 401) {
          sendToSignIn();
        } else {
          setSessionCheck({ status: 'unavailable' });
        }
      },
    );
    return () => {
      isCurrentCheck = false;
    };
  }, [checkAttempt]);

  const retrySessionCheck = () => {
    setSessionCheck({ status: 'checking' });
    setCheckAttempt((attempt) => attempt + 1);
  };

  const signedInUser =
    sessionCheck.status === 'signed-in' ? sessionCheck.user : undefined;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar user={signedInUser} />
      <main className="flex-1 px-8 pt-7 pb-14">
        {sessionCheck.status === 'checking' && (
          <p role="status" className="text-muted-foreground">
            Checking your sign-in…
          </p>
        )}
        {sessionCheck.status === 'unavailable' && (
          <Alert variant="destructive" className="max-w-xl">
            <AlertDescription>
              <p>
                We couldn&apos;t confirm your sign-in. Check your connection and
                try again.
              </p>
              <Button variant="secondary" size="sm" onClick={retrySessionCheck}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {signedInUser &&
          (appRoleOf(signedInUser) ? (
            <SignedInUserProvider value={signedInUser}>
              {children}
            </SignedInUserProvider>
          ) : (
            <NoRoleMessage />
          ))}
      </main>
    </div>
  );
}
