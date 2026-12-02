'use client';

import { useEffect, useId, useRef } from 'react';
import { FileSearch, X } from 'lucide-react';

import { ProcessingSteps } from '@/components/files/ProcessingSteps';
import { ValidationResults } from '@/components/files/ValidationResults';
import { StatusBadge } from '@/components/status/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  fileStatusIntentOf,
  isStillProcessingStatus,
} from '@/lib/files/file-status';
import { formatUtcDateTime } from '@/lib/format/date-time';
import { singleLineText } from '@/lib/format/text';
import type { FileLog as FileLogEntry } from '@/types/api-generated';

/** Shown for a detail the back-end left empty, e.g. a file with no last activity yet. */
const NO_VALUE = '—';

const textOrNoValue = (text: string | undefined) => text?.trim() || NO_VALUE;

interface FileDetailsPanelProps {
  /** The selected file log entry, which has an `Id`. */
  file: FileLogEntry & { Id: number };
  onClose: () => void;
  /** Opens the upload card's file picker for a rectified file. */
  onUploadRectifiedFile: () => void;
  /** An upload is running, so "Upload rectified file" is disabled until it ends. */
  isUploading: boolean;
}

/**
 * The File Importer's File details for the selected file: its name, status, process
 * date, records and last activity, its processing steps and its validation results.
 * While the file is still processing ("Running"), its steps and results are re-checked
 * every few seconds.
 */
export function FileDetailsPanel({
  file,
  onClose,
  onUploadRectifiedFile,
  isUploading,
}: FileDetailsPanelProps) {
  const eyebrowId = useId();
  const isStillProcessing = isStillProcessingStatus(file.CurrentStatus);
  const fileName = textOrNoValue(file.CurrentFileName);
  const details = [
    {
      label: 'Process date',
      value: textOrNoValue(formatUtcDateTime(file.ProcessDate)),
    },
    { label: 'Records', value: textOrNoValue(file.RecordCount) },
    {
      label: 'Last activity',
      value: textOrNoValue(singleLineText(file.LastExecutedActivityName ?? '')),
    },
  ];

  return (
    <Card
      role="region"
      aria-labelledby={eyebrowId}
      className="gap-5 rounded-lg py-5"
    >
      <CardHeader className="flex items-start gap-3 px-5">
        <div className="min-w-0 flex-1 space-y-1">
          <p
            id={eyebrowId}
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            File details
          </p>
          <div className="flex min-w-0 items-center gap-2">
            {/* The name is focusable so keyboard users can open the tooltip of a truncated name. */}
            <h2 className="min-w-0 text-xl">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    className="block truncate rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
                  >
                    {fileName}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{fileName}</TooltipContent>
              </Tooltip>
            </h2>
            {file.CurrentStatus && (
              <StatusBadge intent={fileStatusIntentOf(file.CurrentStatus)}>
                {file.CurrentStatus}
              </StatusBadge>
            )}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close file details"
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </CardHeader>

      <CardContent className="space-y-5 px-5">
        <dl className="grid grid-cols-1 gap-3 rounded-md border bg-muted px-4 py-3 sm:grid-cols-3">
          {details.map((detail) => (
            <div key={detail.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{detail.label}</dt>
              <dd className="break-words tabular-nums">{detail.value}</dd>
            </div>
          ))}
        </dl>

        <ProcessingSteps
          fileId={file.Id}
          isStillProcessing={isStillProcessing}
        />

        <ValidationResults
          fileId={file.Id}
          isStillProcessing={isStillProcessing}
          fileStatus={file.CurrentStatus}
          recordCount={file.RecordCount}
          onUploadRectifiedFile={onUploadRectifiedFile}
          isUploading={isUploading}
        />
      </CardContent>
    </Card>
  );
}

interface FileDetailsPlaceholderProps {
  /** Moves focus here when it appears, e.g. after File details was closed. */
  takeFocus?: boolean;
}

/** The details column with no file selected. */
export function FileDetailsPlaceholder({
  takeFocus = false,
}: FileDetailsPlaceholderProps) {
  const placeholderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (takeFocus) placeholderRef.current?.focus();
  }, [takeFocus]);

  return (
    <div
      ref={placeholderRef}
      tabIndex={-1}
      className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center outline-none"
    >
      <FileSearch aria-hidden="true" className="size-8 text-muted-foreground" />
      <p className="font-semibold">Select a file</p>
      <p className="text-muted-foreground">
        Its processing steps and validation results appear here.
      </p>
    </div>
  );
}
