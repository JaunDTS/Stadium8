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

interface IdleWarningDialogProps {
  open: boolean;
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
            You&apos;ll be signed out in 60 seconds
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
