'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PageRow } from '@/types';
import { GenerateForm } from '@/components/GenerateForm';
import { Gallery } from '@/components/Gallery';

export default function Home() {
  const [pages, setPages] = useState<PageRow[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPages = useCallback(async () => {
    try {
      const res = await fetch('/api/pages', { cache: 'no-store' });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setPages(data.pages);
      setConfigured(data.configured !== false);
    } catch (e) {
      setError((e as Error).message);
      setPages([]);
    }
  }, []);

  useEffect(() => {
    loadPages();
  }, [loadPages]);

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-5xl px-6 py-12">
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Landing Page Builder Agent
          </h1>
          <p className="mt-2 text-gray-600">
            Describe an idea — vague or detailed. The agent generates a polished landing page,
            deploys it to a live URL, and tracks how visitors engage.
          </p>
        </header>

        <GenerateForm onCreated={loadPages} />

        {!configured && (
          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Supabase isn&apos;t configured yet, so generated pages won&apos;t be saved to the gallery.
            Add the Supabase keys to enable persistence.
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="mt-12">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Generated pages</h2>
          <Gallery pages={pages} />
        </section>
      </div>
    </main>
  );
}
