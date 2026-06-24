import type { DeployResult, VercelFile } from '@/types';

// ─── Thread C owns this file. Real Vercel REST deploy: create → disable SSO → poll. ──
// POST /v13/deployments with inline source files + projectSettings.framework "nextjs";
// the build runs remotely. New projects inherit Vercel Authentication (302 → SSO), so we
// PATCH /v9/projects/{id} { ssoProtection: null } to make the page public — otherwise it is
// private and emits no analytics. Callers: app/api/generate, app/api/status.

const API = 'https://api.vercel.com';
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 3;

function requireToken(): string {
  const token = process.env.VERCEL_TOKEN;
  if (!token) {
    // AGENTS.md hard rule: never stub around a missing credential. Fail loudly so a fake
    // "deployed" URL can never reach the gallery / demo.
    throw new Error('VERCEL_TOKEN is not set — cannot deploy. Add it to .env.local.');
  }
  return token;
}

function authHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${requireToken()}`,
    'Content-Type': 'application/json',
  };
}

/** 'teamId=…' when a team is configured, else ''. */
function teamParam(): string {
  const id = process.env.VERCEL_TEAM_ID;
  return id ? `teamId=${encodeURIComponent(id)}` : '';
}

/** Join query parts, dropping empties, with a single leading '?' (or '' when none). */
function qs(...parts: string[]): string {
  const joined = parts.filter(Boolean).join('&');
  return joined ? `?${joined}` : '';
}

function toUrl(host: string | undefined): string {
  if (!host) return '';
  return host.startsWith('http') ? host : `https://${host}`;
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

/** Vercel project names: lowercase [a-z0-9._-], ≤100 chars, no leading/trailing/dup separators. */
function sanitizeName(raw: string): string {
  const n = (raw || 'landing-page')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .slice(0, 52);
  return n || 'landing-page';
}

function retryableStatus(status: number, idempotent: boolean): boolean {
  // 429/408/425 mean the server rejected before processing → always safe to retry.
  if (status === 429 || status === 408 || status === 425) return true;
  // 5xx is ambiguous for a create POST (it may have landed) → retry only idempotent ops.
  return idempotent && status >= 500;
}

async function backoff(attempt: number, res?: Response): Promise<void> {
  let delay = 250 * 2 ** attempt; // 250ms, 500ms, 1000ms…
  const ra = res?.headers.get('retry-after');
  if (ra) {
    const secs = Number(ra);
    if (Number.isFinite(secs)) delay = Math.max(delay, secs * 1000);
  }
  await new Promise((r) => setTimeout(r, delay));
}

/**
 * fetch with timeout + bounded retry. For non-idempotent requests (the create-deployment
 * POST) we retry ONLY on explicit pre-processing rejections (429/408/425) and never on a
 * network error or timeout — the request may already have created a deployment.
 */
async function vercelFetch(
  url: string,
  init: RequestInit,
  label: string,
  idempotent: boolean,
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (retryableStatus(res.status, idempotent) && attempt < MAX_RETRIES) {
        await backoff(attempt, res);
        continue;
      }
      return res;
    } catch (e) {
      lastErr = e;
      // Only retry network/timeout errors when the operation is idempotent.
      if (idempotent && attempt < MAX_RETRIES) {
        await backoff(attempt);
        continue;
      }
      throw new Error(`Vercel ${label} request failed: ${describeError(e)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`Vercel ${label} request failed after ${MAX_RETRIES + 1} attempts: ${describeError(lastErr)}`);
}

export async function deployToVercel(
  files: VercelFile[],
  meta: Record<string, string>,
): Promise<DeployResult> {
  requireToken();
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('deployToVercel: no files to deploy.');
  }

  const name = sanitizeName(meta.page_id || 'landing-page');
  const res = await vercelFetch(
    `${API}/v13/deployments${qs('skipAutoDetectionConfirmation=1', teamParam())}`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name,
        files: files.map((f) => ({ file: f.file, data: f.data })),
        projectSettings: { framework: 'nextjs' },
        target: 'production',
        meta,
      }),
    },
    'deploy',
    false, // create is NOT idempotent — do not retry on 5xx/network
  );
  if (!res.ok) throw new Error(`Vercel deploy failed: ${res.status} ${await safeBody(res)}`);
  const d = await res.json();

  // Disable deployment protection so the page is public + emits analytics. Non-fatal: the
  // deploy already succeeded; a failure here is logged, not thrown.
  await disableProtection(d.projectId ?? d.name ?? name);

  return { deploymentId: d.id, url: toUrl(d.url), readyState: d.readyState ?? 'QUEUED' };
}

async function disableProtection(projectIdOrName: string): Promise<void> {
  try {
    const res = await vercelFetch(
      `${API}/v9/projects/${encodeURIComponent(projectIdOrName)}${qs(teamParam())}`,
      { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ ssoProtection: null }) },
      'disable-protection',
      true, // PATCH to a fixed value is idempotent
    );
    if (!res.ok) {
      console.warn(
        `[vercel] could not disable SSO protection (${res.status}): ${await safeBody(res)} — page may be private`,
      );
    }
  } catch (e) {
    console.warn(`[vercel] disableProtection error: ${describeError(e)} — page may be private`);
  }
}

export async function getDeploymentStatus(deploymentId: string): Promise<DeployResult> {
  requireToken();
  if (!deploymentId) throw new Error('getDeploymentStatus: deploymentId required.');
  const res = await vercelFetch(
    `${API}/v13/deployments/${encodeURIComponent(deploymentId)}${qs(teamParam())}`,
    { headers: authHeaders() },
    'status',
    true, // GET is idempotent
  );
  if (!res.ok) throw new Error(`Vercel status failed: ${res.status} ${await safeBody(res)}`);
  const d = await res.json();
  return { deploymentId: d.id ?? deploymentId, url: toUrl(d.url), readyState: d.readyState ?? 'QUEUED' };
}
