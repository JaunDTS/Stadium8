'use client';

import { useRef } from 'react';

import { SignOutFailedAlert } from '@/components/app-shell/SignOutFailedAlert';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { DEFAULT_SESSION_IDLE_SETTINGS } from '@/lib/auth/session-timing';

const SECONDS_PER_MINUTE = 60;

function countOf(amount: number, unit: string): string {
  return `${amount} ${unit}${amount === 1 ? '' : 's'}`;
}

/**
 * The countdown in words: up to a minute in seconds (the design's "60 seconds"),
 * longer in minutes plus any leftover seconds ("2 minutes", "1 minute 30 seconds").
 */
function countdownInWords(countdownSeconds: number): string {
  if (countdownSeconds <= SECONDS_PER_MINUTE) {
    return countOf(countdownSeconds, 'second');
  }
  const minutes = Math.floor(countdownSeconds / SECONDS_PER_MINUTE);
  const leftoverSeconds = countdownSeconds % SECONDS_PER_MINUTE;
  const minutesInWords = countOf(minutes, 'minute');
  return leftoverSeconds === 0
    ? minutesInWords
    : `${minutesInWords} ${countOf(leftoverSeconds, 'second')}`;
}

interface IdleWarningDialogProps {
  open: boolean;
  /** How long until the idle sign-out when the warning opens; defaults to 60. */
  countdownSeconds?: number;
  onStaySignedIn: () => void;
  onSignOut: () => void;
  /** Retries a sign-out the service didn't confirm; defaults to `onSignOut`. */
  onRetrySignOut?: () => void;
  isSigningOut?: boolean;
  signOutFailed?: boolean;
}

/**
 * The idle sign-out warning (R11, NFR2): an alert dialog that opens with "Stay signed in"
 * focused and keeps focus inside until the user answers. Escape counts as staying
 * signed in, since pressing it shows the user is present.
 */
export function IdleWarningDialog({
  open,
  countdownSeconds = DEFAULT_SESSION_IDLE_SETTINGS.inactivityCountdownSeconds,
  onStaySignedIn,
  onSignOut,
  onRetrySignOut = onSignOut,
  isSigningOut = false,
  signOutFailed = false,
}: IdleWarningDialogProps) {
  const staySignedInButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isSigningOut) onStaySignedIn();
      }}
    >
      <AlertDialogContent
        className="bg-card max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          staySignedInButtonRef.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            You&apos;ll be signed out in {countdownInWords(countdownSeconds)}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-foreground">
            You&apos;ve been inactive for a while. Stay signed in to keep
            working.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {signOutFailed && <SignOutFailedAlert onRetry={onRetrySignOut} />}
        <AlertDialogFooter>
          <Button variant="ghost" disabled={isSigningOut} onClick={onSignOut}>
            Sign out
          </Button>
          <Button
            ref={staySignedInButtonRef}
            disabled={isSigningOut}
            onClick={onStaySignedIn}
          >
            Stay signed in
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
