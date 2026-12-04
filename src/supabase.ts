import { createClient } from '@supabase/supabase-js';

// Public browser values (safe to ship). Row Level Security protects the data.
// Never put the service_role key here.
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://htjxitnaspcphncwzbxo.supabase.co';
const key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_lXAxCfMIX7dbi1z56Z49_g_vWKYZOM3';

export const supabase = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
