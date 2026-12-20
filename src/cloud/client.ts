import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Online service (MVP, D-05, D-52 provisional): Supabase in the EU (Paris). The address and the
 * publishable key are public by design: the database rules (RLS) decide what each visitor may
 * do. Nothing is loaded, and no request is sent, until a person signs in, comes back signed in,
 * or sends feedback (CLAUDE.md rule 3: Ambrea stays local first).
 */
export const SUPABASE_URL = 'https://jeshsumywzasvfqavuxd.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_qi9zkW2TF7VyLrpOIwMXoA_zqhrrDW5';
/** Google client of the « Ambrea » Google Cloud project: public, used by the Drive picker */
export const GOOGLE_CLIENT_ID =
  '272707891928-e4uo6r82fa2evclmug5rob3sb8a1g8sk.apps.googleusercontent.com';

/** Where Supabase keeps the session in this browser */
export const SESSION_STORAGE_KEY = 'sb-jeshsumywzasvfqavuxd-auth-token';

let client: Promise<SupabaseClient> | null = null;

export function cloud(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js')
    .then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: SESSION_STORAGE_KEY,
        },
      }),
    )
    .catch((error: unknown) => {
      client = null;
      throw error;
    });
  return client;
}

/** A session was kept in this browser, or Google is sending the person back: load the service */
export function cloudWanted(): boolean {
  try {
    if (localStorage.getItem(SESSION_STORAGE_KEY)) return true;
    // Back from Google: only if this browser started the sign-in (PKCE verifier kept), so a
    // stray « ?code= » in a link never loads the service (rule 3, review of PR #39)
    return (
      new URLSearchParams(location.search).has('code') &&
      localStorage.getItem(`${SESSION_STORAGE_KEY}-code-verifier`) !== null
    );
  } catch {
    // Storage refused (private mode): no session to restore
    return false;
  }
}

/** Tests only */
export function setCloudForTests(fake: SupabaseClient | null): void {
  client = fake ? Promise.resolve(fake) : null;
}
