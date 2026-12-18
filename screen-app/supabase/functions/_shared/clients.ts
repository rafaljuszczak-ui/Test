import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

import { env } from './http.ts';

/** Service-role client: bypasses RLS. Only for webhooks and server-side bookkeeping. */
export function adminClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });
}

/** Client acting as the calling user, so auth.uid() works inside SQL functions. */
export async function userClient(req: Request): Promise<{ client: SupabaseClient; user: User }> {
  const authorization = req.headers.get('Authorization');
  if (!authorization) throw new Error('not_signed_in');
  const client = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error('not_signed_in');
  return { client, user: data.user };
}
