'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { useSignedInUser } from '@/components/app-shell/SignedInUserContext';
import { landingPathFor } from '@/lib/auth/signed-in-user';

/** The app root sends a signed-in user to the first screen their role allows. */
export default function HomePage() {
  const signedInUser = useSignedInUser();
  const router = useRouter();

  useEffect(() => {
    router.replace(landingPathFor(signedInUser));
  }, [router, signedInUser]);

  return (
    <p role="status" className="text-muted-foreground">
      Opening your first screen…
    </p>
  );
}
