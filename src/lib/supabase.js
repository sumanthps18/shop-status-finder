import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const forceDemo = import.meta.env.VITE_DEMO_MODE === 'true';
export const isConfigured = !forceDemo && Boolean(url && key);
export const demoAllowed = !isConfigured && (import.meta.env.DEV || forceDemo);
export const supabase = isConfigured ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;
