'use client';

import { useRef, useState } from 'react';

import { useSignedInUser } from '@/components/app-shell/SignedInUserContext';
import {
  FileDetailsPanel,
  FileDetailsPlaceholder,
} from '@/components/files/FileDetailsPanel';
import { FileLog } from '@/components/files/FileLog';
import { UploadCard } from '@/components/files/UploadCard';
import { useFileLogs } from '@/components/files/useFileLogs';
import { useRecheckUntilUploadListed } from '@/components/files/useRecheckUntilUploadListed';
import { useRecheckWhile } from '@/hooks/useRecheckWhile';
import { appRoleOf } from '@/lib/auth/signed-in-user';
import { isStillProcessingStatus } from '@/lib/files/file-status';
import type { FileLog as FileLogEntry } from '@/types/api-generated';

const SCREEN_COPY = {
  fileImporter: {
    title: 'Files',
    subtitle:
      'Upload transactions files, review their validation results and track each file’s processing.',
  },
  approver: {
    title: 'File log',
    subtitle: 'Every uploaded file with its current status.',
  },
} as const;

const hasId = (
  file: FileLogEntry | undefined,
): file is FileLogEntry & { Id: number } => file?.Id !== undefined;

/**
 * The Files screen (File Importer) and its read-only File log variant (Approver), one
 * screen chosen by the signed-in role. Only the File Importer can select a file and see
 * its File details (BR6).
 */
export function FilesScreen() {
  const isFileImporter = appRoleOf(useSignedInUser()) === 'File Importer';
  const copy = isFileImporter ? SCREEN_COPY.fileImporter : SCREEN_COPY.approver;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileId, setSelectedFileId] = useState<number>();
  const [detailsWereClosed, setDetailsWereClosed] = useState(false);
  const [uploadCount, setUploadCount] = useState(0);
  // Every control that opens the file picker is disabled while an upload runs.
  const [isUploading, setIsUploading] = useState(false);
  const fileLogs = useFileLogs(uploadCount);

  const selectedFile = fileLogs.files.find(
    (file) => selectedFileId !== undefined && file.Id === selectedFileId,
  );
  const showsDetailsColumn =
    isFileImporter &&
    fileLogs.state.status === 'loaded' &&
    fileLogs.files.length > 0;

  // While the open file is still processing, re-check its status so File details
  // picks up the outcome by itself; stops once it finishes, closes or changes.
  useRecheckWhile(
    showsDetailsColumn && isStillProcessingStatus(selectedFile?.CurrentStatus),
    fileLogs.refresh,
  );

  const awaitUploadedFileListing = useRecheckUntilUploadListed({
    isLoaded: fileLogs.state.status === 'loaded',
    files: fileLogs.files,
    refresh: fileLogs.refresh,
  });

  const openFilePicker = () => fileInputRef.current?.click();

  const selectFile = (fileId: number | undefined) => {
    setSelectedFileId(fileId);
    setDetailsWereClosed(false);
  };

  const closeDetails = () => {
    setSelectedFileId(undefined);
    setDetailsWereClosed(true);
  };

  // BR9: a new upload becomes the selected file and the log reloads newest first on page 1.
  const showUploadedFile = (fileId: number | undefined) => {
    selectFile(fileId);
    setUploadCount((previousCount) => previousCount + 1);
    awaitUploadedFileListing(fileId);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.subtitle}</p>
      </div>
      {isFileImporter && (
        <UploadCard
          fileInputRef={fileInputRef}
          onUploaded={showUploadedFile}
          isUploading={isUploading}
          onUploadingChange={setIsUploading}
        />
      )}
      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[1_1_480px]">
          <FileLog
            isFileImporter={isFileImporter}
            state={fileLogs.state}
            onRetry={fileLogs.reload}
            reloadKey={uploadCount}
            selectedFileId={selectedFileId}
            onSelectFile={isFileImporter ? selectFile : undefined}
            onChooseFile={isFileImporter ? openFilePicker : undefined}
            isUploading={isUploading}
          />
        </div>
        {showsDetailsColumn && (
          <div className="min-w-0 flex-[1_1_520px]">
            {hasId(selectedFile) ? (
              <FileDetailsPanel
                key={selectedFile.Id}
                file={selectedFile}
                onClose={closeDetails}
                onUploadRectifiedFile={openFilePicker}
                isUploading={isUploading}
              />
            ) : (
              <FileDetailsPlaceholder takeFocus={detailsWereClosed} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
