import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Transactions' };

export default function TransactionsPage() {
  return (
    <section className="space-y-2">
      <h1 className="text-3xl">Transactions</h1>
      <p className="text-muted-foreground">This screen is being built.</p>
    </section>
  );
}
