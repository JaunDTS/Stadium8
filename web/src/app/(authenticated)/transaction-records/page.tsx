import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Transaction records' };

export default function TransactionRecordsPage() {
  return (
    <section className="space-y-2">
      <h1 className="text-3xl">Transaction records</h1>
      <p className="text-muted-foreground">This screen is being built.</p>
    </section>
  );
}
