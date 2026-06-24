import type { DeployResult, VercelFile } from '@/types';

// ─── Thread C owns this file. Real REST impl with no-token fallback. ──────────
// Vercel "Create Deployment": POST /v13/deployments with inline source files +
// projectSettings.framework "nextjs"; build runs remotely. Poll readyState.

const API = 'https://api.vercel.com';

function authHeaders() {
  return {
    Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

function teamQuery() {
  return process.env.VERCEL_TEAM_ID ? `&teamId=${process.env.VERCEL_TEAM_ID}` : '';
}

export async function deployToVercel(
  files: VercelFile[],
  meta: Record<string, string>,
): Promise<DeployResult> {
  if (!process.env.VERCEL_TOKEN) {
    // No credential yet — placeholder so the skeleton is demoable. Thread C: remove once token is set.
    const name = (meta.page_id || 'landing').slice(0, 40);
    return { deploymentId: `stub_${name}`, url: `https://${name}.vercel.app`, readyState: 'READY' };
  }

  const res = await fetch(`${API}/v13/deployments?skipAutoDetectionConfirmation=1${teamQuery()}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      name: (meta.page_id || 'landing-page').slice(0, 52),
      files: files.map((f) => ({ file: f.file, data: f.data })),
      projectSettings: { framework: 'nextjs' },
      target: 'production',
      meta,
    }),
  });
  if (!res.ok) throw new Error(`Vercel deploy failed: ${res.status} ${await res.text()}`);
  const d = await res.json();
  return { deploymentId: d.id, url: `https://${d.url}`, readyState: d.readyState ?? 'QUEUED' };
}

export async function getDeploymentStatus(deploymentId: string): Promise<DeployResult> {
  if (deploymentId.startsWith('stub_')) {
    return { deploymentId, url: `https://${deploymentId.slice(5)}.vercel.app`, readyState: 'READY' };
  }
  const res = await fetch(`${API}/v13/deployments/${deploymentId}?${teamQuery().slice(1)}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Vercel status failed: ${res.status} ${await res.text()}`);
  const d = await res.json();
  return { deploymentId: d.id, url: `https://${d.url}`, readyState: d.readyState };
}
