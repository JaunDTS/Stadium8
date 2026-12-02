import type { Metadata } from 'next';

import { FilesScreen } from '@/components/files/FilesScreen';

export const metadata: Metadata = { title: 'File log' };

export default function FileLogPage() {
  return <FilesScreen />;
}
