import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Public browser-safe client (can be used in client components)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Note: Admin client is server-only. Use '@/lib/supabase-admin' inside API routes or server code.
