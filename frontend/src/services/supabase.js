import { createClient } from '@supabase/supabase-js';

let rawUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
if (typeof rawUrl === 'string') {
  rawUrl = rawUrl.trim();
  if (rawUrl.includes('/rest/v1')) {
    rawUrl = rawUrl.split('/rest/v1')[0];
  }
  rawUrl = rawUrl.replace(/\/+$/, '');
}

const supabaseUrl = rawUrl;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
