import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'File log' };

export default function FileLogPage() {
  return (
    <section className="space-y-2">
      <h1 className="text-3xl">File log</h1>
      <p className="text-muted-foreground">This screen is being built.</p>
    </section>
  );
}
