import type { PageAnalytics } from '@/types';

// ─── Thread C owns this file. Per-page analytics via PostHog HogQL. ───────────
// Counts $pageview (loads) + cta_clicked for one page_id. HogQL hits the APP host
// (e.g. us.posthog.com), NOT the ingest host (us.i.posthog.com). Caller: app/api/analytics.

const REQUEST_TIMEOUT_MS = 12_000;
const MAX_RETRIES = 2;

/** ingest host → query/app host, trailing slashes stripped. */
function appHost(): string {
  const raw = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.posthog.com';
  return raw.replace('.i.posthog.com', '.posthog.com').replace(/\/+$/, '');
}

function describeError(e: unknown): string {
  if (e instanceof Error) return e.name === 'AbortError' ? 'request timed out' : e.message;
  return String(e);
}

async function safeBody(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 500);
  } catch {
    return '<unreadable body>';
  }
}

/** Read-only HogQL POST → safe to retry on transient (408/429/5xx) errors. */
async function queryFetch(url: string, init: RequestInit): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      const transient = res.status === 408 || res.status === 429 || res.status >= 500;
      if (transient && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
        continue;
      }
      return res;
    } catch (e) {
      lastErr = e;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
        continue;
      }
      throw new Error(`PostHog query request failed: ${describeError(e)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`PostHog query request failed after ${MAX_RETRIES + 1} attempts: ${describeError(lastErr)}`);
}

export async function getPageAnalytics(page_id: string): Promise<PageAnalytics> {
  if (!page_id) throw new Error('getPageAnalytics: page_id required.');
  const projectId = process.env.POSTHOG_PROJECT_ID;
  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY;
  if (!projectId || !apiKey) {
    // AGENTS.md hard rule: never stub around a missing credential. Fail loudly rather than
    // report a fake "0 traffic" that hides a misconfiguration.
    throw new Error('PostHog not configured: set POSTHOG_PROJECT_ID and POSTHOG_PERSONAL_API_KEY.');
  }

  // Use a HogQL parameter ({page_id} + values), NOT string interpolation: in HogQL a
  // double-quoted token is an identifier (field) reference, so JSON.stringify(page_id) would
  // resolve to a non-existent column and 400. Parameters are quoting-correct and injection-safe.
  const query = `
    SELECT event, count() AS c
    FROM events
    WHERE properties.page_id = {page_id}
      AND event IN ('$pageview', 'cta_clicked')
    GROUP BY event`;

  const res = await queryFetch(`${appHost()}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query, values: { page_id } } }),
  });

  // Distinguish a genuine empty result (200, no rows → 0/0/0) from a failure (throw), so the
  // UI can show an honest empty vs. error state instead of every error reading as "no traffic".
  if (!res.ok) throw new Error(`PostHog query failed: ${res.status} ${await safeBody(res)}`);

  const data = await res.json().catch(() => ({}) as { results?: [string, number][] });
  let loads = 0;
  let cta = 0;
  for (const row of (data.results ?? []) as [string, number][]) {
    const [event, c] = row;
    if (event === '$pageview') loads = Number(c) || 0;
    else if (event === 'cta_clicked') cta = Number(c) || 0;
  }
  return { page_id, loads, cta, ctr: loads > 0 ? cta / loads : 0 };
}
