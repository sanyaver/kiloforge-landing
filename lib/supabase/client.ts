import { createClient } from '@supabase/supabase-js';

// Browser/anon client — read-only against RLS (gallery reads). Never use for writes.
export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
