export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '');
export const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
export const isSupabaseConfigured = Boolean(supabaseUrl && publishableKey);
export const configurationMessage = 'O catálogo do Supabase ainda não está configurado.';
