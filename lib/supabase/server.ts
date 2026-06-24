import { createClient } from '@supabase/supabase-js';

// Server-only service-role client — bypasses RLS for inserts/updates from API routes.
// NEVER import this into a client component.
export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}
