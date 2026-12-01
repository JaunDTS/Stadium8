'use client';

import { useSignedInUser } from '@/components/app-shell/SignedInUserContext';
import { FileLog } from '@/components/files/FileLog';
import { appRoleOf } from '@/lib/auth/signed-in-user';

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

/**
 * The Files screen (File Importer) and its read-only File log variant (Approver), one
 * screen chosen by the signed-in role.
 */
export function FilesScreen() {
  const isFileImporter = appRoleOf(useSignedInUser()) === 'File Importer';
  const copy = isFileImporter ? SCREEN_COPY.fileImporter : SCREEN_COPY.approver;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.subtitle}</p>
      </div>
      <FileLog isFileImporter={isFileImporter} />
    </div>
  );
}
