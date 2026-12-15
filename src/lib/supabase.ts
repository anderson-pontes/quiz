import { createClient } from '@supabase/supabase-js';
import type { Database } from './supabase.generated';
import { configurationMessage, publishableKey, supabaseUrl } from './supabaseConfig';

let client: AdminClient | undefined;

export function createAdminClient() {
  if (!supabaseUrl || !publishableKey) throw new Error(configurationMessage);
  client ??= createClient<Database>(supabaseUrl, publishableKey, { auth: { flowType: 'pkce' } });
  return client;
}

export type AdminClient = ReturnType<typeof createClient<Database>>;
