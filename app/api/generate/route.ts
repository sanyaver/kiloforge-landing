import { generateSpec } from '@/lib/generate';
import { renderSpecToFiles } from '@/lib/template/renderSpecToFiles';
import { deployToVercel } from '@/lib/vercel';
import { createServiceClient } from '@/lib/supabase/server';
import { supabaseConfigured } from '@/lib/supabase/configured';
import type { PageRow } from '@/types';

export const maxDuration = 60;

// idea → spec [B] → files [A] → deploy [C] → persist row. Fully autonomous (C5).
export async function POST(request: Request) {
  try {
    const { idea } = await request.json();
    if (!idea || typeof idea !== 'string' || !idea.trim()) {
      return Response.json({ error: 'Provide an idea.' }, { status: 400 });
    }

    const spec = await generateSpec(idea.trim());

    const files = renderSpecToFiles(spec, {
      pageId: spec.page_id,
      posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY || '',
      posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.posthog.com',
    });

    const deploy = await deployToVercel(files, { page_id: spec.page_id, idea: idea.slice(0, 200) });
    const status = deploy.readyState === 'READY' ? 'ready' : 'generating';

    if (supabaseConfigured()) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from('pages')
        .insert({
          idea: spec.idea,
          page_id: spec.page_id,
          spec,
          url: deploy.url,
          deployment_id: deploy.deploymentId,
          status,
        })
        .select()
        .single();
      if (error) return Response.json({ error: error.message }, { status: 500 });
      return Response.json({ page: data as PageRow });
    }

    // No DB configured yet — return the result without persisting (skeleton mode).
    return Response.json({
      page: {
        id: spec.page_id,
        idea: spec.idea,
        page_id: spec.page_id,
        spec,
        url: deploy.url,
        deployment_id: deploy.deploymentId,
        status,
        created_at: new Date().toISOString(),
      } as PageRow,
      note: 'Supabase not configured — result not persisted.',
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
