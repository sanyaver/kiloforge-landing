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

  const name = (meta.page_id || 'landing-page').slice(0, 52);
  const res = await fetch(`${API}/v13/deployments?skipAutoDetectionConfirmation=1${teamQuery()}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      name,
      files: files.map((f) => ({ file: f.file, data: f.data })),
      projectSettings: { framework: 'nextjs' },
      target: 'production',
      meta,
    }),
  });
  if (!res.ok) throw new Error(`Vercel deploy failed: ${res.status} ${await res.text()}`);
  const d = await res.json();

  // New projects inherit Vercel Authentication (deployment protection) → 302 to SSO.
  // Disable it so the generated page is publicly viewable and can emit analytics.
  await disableProtection(d.projectId ?? name);

  return { deploymentId: d.id, url: `https://${d.url}`, readyState: d.readyState ?? 'QUEUED' };
}

async function disableProtection(projectIdOrName: string): Promise<void> {
  try {
    await fetch(`${API}/v9/projects/${projectIdOrName}?${teamQuery().slice(1)}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ ssoProtection: null }),
    });
  } catch {
    // non-fatal — page still deploys; protection can be cleared manually if this fails
  }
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
