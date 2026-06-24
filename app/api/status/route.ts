import { getDeploymentStatus } from '@/lib/vercel';
import { createServiceClient } from '@/lib/supabase/server';
import { supabaseConfigured } from '@/lib/supabase/configured';

export const dynamic = 'force-dynamic';

// Poll a deployment's readyState; persist ready/error transitions.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const deploymentId = searchParams.get('deployment_id');
  if (!deploymentId) return Response.json({ error: 'deployment_id required' }, { status: 400 });

  try {
    const status = await getDeploymentStatus(deploymentId);

    if (supabaseConfigured() && (status.readyState === 'READY' || status.readyState === 'ERROR')) {
      const supabase = createServiceClient();
      await supabase
        .from('pages')
        .update({ status: status.readyState === 'READY' ? 'ready' : 'error', url: status.url })
        .eq('deployment_id', deploymentId);
    }
    return Response.json({ status });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
