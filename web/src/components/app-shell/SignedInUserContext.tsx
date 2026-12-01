'use client';

import { createContext, useContext } from 'react';

import type { UserInfoRead } from '@/types/api-generated';

const SignedInUserContext = createContext<UserInfoRead | null>(null);

export const SignedInUserProvider = SignedInUserContext.Provider;

/**
 * The signed-in user (from `GET /v1/auth/userinfo`) for any screen inside the app frame.
 * Throws when used outside `AppFrame`, which only renders screens once the session is confirmed.
 */
export function useSignedInUser(): UserInfoRead {
  const signedInUser = useContext(SignedInUserContext);
  if (!signedInUser) {
    throw new Error('useSignedInUser must be used inside AppFrame.');
  }
  return signedInUser;
}
