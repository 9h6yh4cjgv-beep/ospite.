import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;

let admin: SupabaseClient | null = null;

/** Client con pieni poteri: usarlo SOLO nel codice server (API routes). */
export function supabaseAdmin(): SupabaseClient {
  if (!admin) {
    admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}

let browser: SupabaseClient | null = null;

/** Client per il browser: serve solo per il login del ristoratore. */
export function supabaseBrowser(): SupabaseClient {
  if (!browser) {
    browser = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  }
  return browser;
}

/** Legge il token dalla richiesta e restituisce l'utente collegato, o null. */
export async function userFromRequest(req: Request) {
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}
