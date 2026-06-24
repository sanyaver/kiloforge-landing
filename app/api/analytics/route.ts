import { getPageAnalytics } from '@/lib/posthog';

export const dynamic = 'force-dynamic';

// Inline per-page analytics for a gallery card (loads / cta / ctr).
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pageId = searchParams.get('page_id');
  if (!pageId) return Response.json({ error: 'page_id required' }, { status: 400 });
  try {
    const analytics = await getPageAnalytics(pageId);
    return Response.json({ analytics });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
