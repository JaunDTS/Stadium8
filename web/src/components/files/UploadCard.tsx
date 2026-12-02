'use client';

import { useId, useState, type ChangeEvent, type RefObject } from 'react';
import {
  CircleAlert,
  CircleCheck,
  FileUp,
  LoaderCircle,
  Upload,
  X,
} from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { useToast } from '@/contexts/ToastContext';
import { leaveAppBecauseSessionEnded } from '@/lib/auth/sign-out';
import { uploadWithActiveFileSetting } from '@/lib/files/upload-file';

interface UploadResult {
  succeeded: boolean;
  heading: string;
  messages: string[];
}

interface UploadCardProps {
  /** The hidden file input, shared so other controls (e.g. the empty log's button) can open the same picker. */
  fileInputRef: RefObject<HTMLInputElement | null>;
  /** Called after the back-end accepts a file, with the new file log entry's Id. */
  onUploaded: (fileId: number | undefined) => void;
  /** An upload is running; held by the screen so its other upload controls are disabled too. */
  isUploading: boolean;
  onUploadingChange: (isUploading: boolean) => void;
}

/**
 * The File Importer's upload card: choose a .csv/.txt file, upload it with the single
 * active file setting, and see the back-end's outcome in a dismissible alert (plus a
 * confirmation toast on success).
 */
export function UploadCard({
  fileInputRef,
  onUploaded,
  isUploading,
  onUploadingChange,
}: UploadCardProps) {
  const headingId = useId();
  const { showToast } = useToast();
  const [chosenFile, setChosenFile] = useState<File>();
  const [uploadResult, setUploadResult] = useState<UploadResult>();

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    // Cancelling the picker fires a change with no file; keep the earlier choice.
    const pickedFile = event.target.files?.[0];
    if (!pickedFile) return;
    setChosenFile(pickedFile);
    // Clearing the input lets picking the same (e.g. just-rectified) file again fire a
    // change, so the upload sends a fresh File rather than one modified since it was picked.
    event.target.value = '';
  };

  const upload = async () => {
    if (!chosenFile || isUploading) return;
    const fileName = chosenFile.name;
    onUploadingChange(true);
    setUploadResult(undefined);

    const outcome = await uploadWithActiveFileSetting(chosenFile);
    if (outcome.status === 'session-ended') {
      leaveAppBecauseSessionEnded();
      return;
    }

    onUploadingChange(false);
    if (outcome.status === 'failed') {
      setUploadResult({
        succeeded: false,
        heading: 'Upload failed',
        messages: outcome.messages,
      });
      return;
    }

    const heading = `${fileName} was uploaded`;
    setUploadResult({ succeeded: true, heading, messages: outcome.messages });
    setChosenFile(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
    showToast({ variant: 'success', title: heading });
    onUploaded(outcome.fileId);
  };

  return (
    <Card
      aria-labelledby={headingId}
      className="gap-4 rounded-lg"
      role="region"
    >
      <CardHeader>
        <h2 id={headingId} className="text-xl">
          Upload a transactions file
        </h2>
        <CardDescription>
          Files use the standard transactions-file layout. The back-end checks
          for duplicate files and validates every record by its transaction
          type.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* The native input stays out of the accessibility tree and tab order so the
              "Choose file" button below is the one control people and assistive tech use. */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt"
            aria-label="Choose file"
            aria-hidden="true"
            tabIndex={-1}
            className="sr-only"
            disabled={isUploading}
            onChange={chooseFile}
          />
          <Button
            type="button"
            variant="ghost"
            className="border-input border"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp aria-hidden="true" />
            Choose file
          </Button>
          <span
            className={
              chosenFile ? 'min-w-0 break-all' : 'text-muted-foreground'
            }
          >
            {chosenFile ? chosenFile.name : 'No file chosen'}
          </span>
          <Button
            disabled={!chosenFile || isUploading}
            onClick={() => void upload()}
          >
            {isUploading ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <Upload aria-hidden="true" />
                Upload
              </>
            )}
          </Button>
        </div>

        {uploadResult && (
          <Alert
            variant={uploadResult.succeeded ? 'success' : 'destructive'}
            className="pr-12"
          >
            {uploadResult.succeeded ? (
              <CircleCheck aria-hidden="true" />
            ) : (
              <CircleAlert aria-hidden="true" />
            )}
            <AlertTitle className="line-clamp-none font-semibold break-words">
              {uploadResult.heading}
            </AlertTitle>
            {uploadResult.messages.length > 0 && (
              <AlertDescription>
                <ul className="space-y-0.5">
                  {uploadResult.messages.map((message, messageIndex) => (
                    <li key={messageIndex}>{message}</li>
                  ))}
                </ul>
              </AlertDescription>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute top-2 right-2 size-7"
              aria-label="Dismiss upload message"
              onClick={() => setUploadResult(undefined)}
            >
              <X aria-hidden="true" />
            </Button>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
