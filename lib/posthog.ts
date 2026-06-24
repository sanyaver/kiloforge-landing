import type { PageAnalytics } from '@/types';

// ─── Thread C owns this file. HogQL impl with no-key fallback. ────────────────
// Queries one PostHog project for $pageview + cta_clicked counts per page_id.

export async function getPageAnalytics(page_id: string): Promise<PageAnalytics> {
  const projectId = process.env.POSTHOG_PROJECT_ID;
  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY;
  // HogQL queries hit the APP host, not the ingest host (us.i.posthog.com).
  const ingest = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.posthog.com';
  const host = ingest.replace('.i.posthog.com', '.posthog.com');

  if (!projectId || !apiKey) {
    return { page_id, loads: 0, cta: 0, ctr: 0 };
  }

  const query = `
    SELECT event, count() AS c
    FROM events
    WHERE properties.page_id = ${JSON.stringify(page_id)}
      AND event IN ('$pageview', 'cta_clicked')
    GROUP BY event`;

  const res = await fetch(`${host}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  });
  if (!res.ok) return { page_id, loads: 0, cta: 0, ctr: 0 };

  const data = await res.json();
  let loads = 0;
  let cta = 0;
  for (const [event, c] of (data.results ?? []) as [string, number][]) {
    if (event === '$pageview') loads = Number(c);
    if (event === 'cta_clicked') cta = Number(c);
  }
  return { page_id, loads, cta, ctr: loads > 0 ? cta / loads : 0 };
}
