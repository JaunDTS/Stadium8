import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Files' };

export default function FilesPage() {
  return (
    <section className="space-y-2">
      <h1 className="text-3xl">Files</h1>
      <p className="text-muted-foreground">This screen is being built.</p>
    </section>
  );
}
