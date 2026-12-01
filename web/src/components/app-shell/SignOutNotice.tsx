'use client';

import { useSearchParams } from 'next/navigation';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { SIGN_OUT_REASON_PARAM, signOutNoticeFor } from '@/lib/auth/sign-out';

/** On the sign-in screen, says why the user was signed out (e.g. "You have been signed out."). */
export function SignOutNotice() {
  const searchParams = useSearchParams();
  const notice = signOutNoticeFor(searchParams.get(SIGN_OUT_REASON_PARAM));

  if (!notice) return null;

  return (
    <Alert role="status">
      <AlertDescription>
        <p>{notice}</p>
      </AlertDescription>
    </Alert>
  );
}
