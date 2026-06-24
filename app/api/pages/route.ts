import { createServiceClient } from '@/lib/supabase/server';
import { supabaseConfigured } from '@/lib/supabase/configured';
import type { PageRow } from '@/types';

export const dynamic = 'force-dynamic';

// Gallery feed — most-recent generated pages.
export async function GET() {
  if (!supabaseConfigured()) {
    return Response.json({ pages: [] as PageRow[], configured: false });
  }
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('pages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ pages: (data ?? []) as PageRow[], configured: true });
}
