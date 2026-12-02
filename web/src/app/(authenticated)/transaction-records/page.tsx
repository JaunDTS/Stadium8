import type { Metadata } from 'next';

import { TransactionRecordsScreen } from '@/components/transaction-records/TransactionRecordsScreen';

export const metadata: Metadata = { title: 'Transaction records' };

export default function TransactionRecordsPage() {
  return <TransactionRecordsScreen />;
}
