import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SignOutFailedAlertProps {
  onRetry: () => void;
  className?: string;
}

/** The inline error shown when the sign-in service doesn't confirm a sign-out (brief note 18). */
export function SignOutFailedAlert({
  onRetry,
  className,
}: SignOutFailedAlertProps) {
  return (
    <Alert variant="destructive" className={cn('max-w-xl', className)}>
      <AlertDescription>
        <p>
          We couldn&apos;t sign you out. Check your connection and try again.
        </p>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}
