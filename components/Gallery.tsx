'use client';

import type { PageRow } from '@/types';
import { PageCard } from '@/components/PageCard';

export function Gallery({ pages }: { pages: PageRow[] | null }) {
  // loading
  if (pages === null) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-xl border border-gray-200 bg-white" />
        ))}
      </div>
    );
  }

  // empty
  if (pages.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
        <p className="text-gray-600">No pages yet. Generate your first landing page above.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pages.map((p) => (
        <PageCard key={p.id} page={p} />
      ))}
    </div>
  );
}
