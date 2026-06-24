'use client';

import { useEffect, useState } from 'react';
import type { PageAnalytics, PageRow } from '@/types';

export function PageCard({ page }: { page: PageRow }) {
  const [a, setA] = useState<PageAnalytics | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/analytics?page_id=${encodeURIComponent(page.page_id)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => alive && d.analytics && setA(d.analytics))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [page.page_id]);

  const brand = page.spec?.brand?.name ?? page.page_id;

  return (
    <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="text-base font-semibold text-gray-900">{brand}</span>
        <StatusBadge status={page.status} />
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-gray-600">{page.idea}</p>

      {page.url && (
        <a
          href={page.url}
          target="_blank"
          rel="noreferrer"
          className="mt-3 truncate text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          {page.url.replace(/^https?:\/\//, '')}
        </a>
      )}

      <div className="mt-4 flex items-center gap-4 border-t border-gray-100 pt-3 text-sm text-gray-600">
        <Metric label="loads" value={a ? a.loads : '—'} />
        <Metric label="CTA" value={a ? a.cta : '—'} />
        <Metric label="CTR" value={a ? `${Math.round(a.ctr * 100)}%` : '—'} />
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <span>
      <span className="font-semibold text-gray-900">{value}</span> {label}
    </span>
  );
}

function StatusBadge({ status }: { status: PageRow['status'] }) {
  const map: Record<PageRow['status'], string> = {
    ready: 'bg-green-100 text-green-800',
    generating: 'bg-amber-100 text-amber-800',
    error: 'bg-red-100 text-red-800',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${map[status]}`}>{status}</span>
  );
}
