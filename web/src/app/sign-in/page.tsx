'use client';

import { Suspense, useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { SignOutNotice } from '@/components/app-shell/SignOutNotice';
import { TopBar } from '@/components/app-shell/TopBar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getUserInfo, loginUser } from '@/lib/api/endpoints';
import {
  ACCOUNT_LOAD_FAILURE,
  MISSING_CREDENTIALS_FAILURE,
  signInFailureFor,
  type SignInFailure,
} from '@/lib/auth/sign-in-failure';
import { recordSignInTime } from '@/lib/auth/session-timing';
import { landingPathFor } from '@/lib/auth/signed-in-user';

export default function SignInPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<SignInFailure | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const failureId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (username.trim() === '' || password === '') {
      setFailure(MISSING_CREDENTIALS_FAILURE);
      return;
    }

    setIsSigningIn(true);
    setFailure(null);
    try {
      await loginUser({ Username: username.trim(), Password: password });
    } catch (error) {
      setFailure(signInFailureFor(error));
      setIsSigningIn(false);
      return;
    }
    recordSignInTime();

    try {
      const signedInUser = await getUserInfo();
      router.replace(landingPathFor(signedInUser));
    } catch {
      setFailure(ACCOUNT_LOAD_FAILURE);
      setIsSigningIn(false);
    }
  }

  const describedBy = failure ? failureId : undefined;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <main className="flex flex-1 justify-center px-4 pt-16 pb-14">
        <Card className="h-fit w-full max-w-sm gap-5 rounded-lg">
          <CardHeader>
            <h1 className="text-2xl">Sign in</h1>
          </CardHeader>
          <CardContent>
            <form noValidate onSubmit={handleSubmit} className="space-y-4">
              {!failure && (
                <Suspense fallback={null}>
                  <SignOutNotice />
                </Suspense>
              )}
              {failure && (
                <Alert variant="destructive" id={failureId}>
                  <AlertDescription>
                    <p>{failure.message}</p>
                    {failure.showAdministratorHint && (
                      <p>
                        Contact your system administrator if it keeps happening.
                      </p>
                    )}
                  </AlertDescription>
                </Alert>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="sign-in-username">Username</Label>
                <Input
                  id="sign-in-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  aria-required="true"
                  aria-describedby={describedBy}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sign-in-password">Password</Label>
                <Input
                  id="sign-in-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  aria-required="true"
                  aria-describedby={describedBy}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={isSigningIn}>
                Sign in
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
