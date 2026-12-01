import {
  isAPIError,
  UNAUTHORIZED_DEFAULT_DETAIL,
} from '@/lib/api/error-messages';

/** What the sign-in screen shows after a failed attempt. */
export interface SignInFailure {
  message: string;
  /** Adds "Contact your system administrator if it keeps happening." */
  showAdministratorHint: boolean;
}

export const MISSING_CREDENTIALS_FAILURE: SignInFailure = {
  message: 'Username and password are required.',
  showAdministratorHint: false,
};

/** Shown when the sign-in service answers 401 without a message of its own (brief note 5). */
const REJECTED_CREDENTIALS_FALLBACK =
  'Sign-in failed. Check your username and password.';

/** The credentials were accepted but the signed-in user's details couldn't be read. */
export const ACCOUNT_LOAD_FAILURE: SignInFailure = {
  message:
    "You're signed in, but we couldn't load your account details. Try again.",
  showAdministratorHint: true,
};

const UNREACHABLE_FAILURE: SignInFailure = {
  message:
    "We couldn't reach the sign-in service. Check your connection and try again.",
  showAdministratorHint: true,
};

const UNAVAILABLE_FAILURE: SignInFailure = {
  message: 'Sign-in is unavailable right now. Try again in a moment.',
  showAdministratorHint: true,
};

/**
 * Maps a failed `POST /v1/auth/login` to what the user sees. A 401 shows the service's
 * own (deliberately generic) message, never one naming the wrong field; server-side
 * error detail is never shown.
 */
export function signInFailureFor(error: unknown): SignInFailure {
  const statusCode = isAPIError(error) ? error.statusCode : undefined;

  if (statusCode === 400) return MISSING_CREDENTIALS_FAILURE;

  if (statusCode === 401) {
    const serviceMessage = isAPIError(error)
      ? error.details?.find(
          (detail) =>
            detail.trim() !== '' && detail !== UNAUTHORIZED_DEFAULT_DETAIL,
        )
      : undefined;
    return {
      message: serviceMessage ?? REJECTED_CREDENTIALS_FALLBACK,
      showAdministratorHint: true,
    };
  }

  if (statusCode === 0) return UNREACHABLE_FAILURE;

  return UNAVAILABLE_FAILURE;
}
