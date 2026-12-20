import { useAccount } from '../cloud/account';

/**
 * Access to Ambrea (D-53): the welcome page for everyone, the rest once signed in with Google.
 *
 * The end-to-end tests cannot sign in with Google (Google pages), so their build only
 * (`VITE_E2E_GUEST=1`, set by playwright.config.ts) opens the app as if signed in, unless a
 * test sets `ambrea.e2e.signedOut`. The published build never has this flag: the code below
 * is removed from it.
 */
const E2E_GUEST = import.meta.env.VITE_E2E_GUEST === '1';
export const E2E_SIGNED_OUT_KEY = 'ambrea.e2e.signedOut';

function e2eGuest(): boolean {
  if (!E2E_GUEST) return false;
  try {
    return localStorage.getItem(E2E_SIGNED_OUT_KEY) !== '1';
  } catch {
    return true;
  }
}

export function useAccess(): boolean {
  const signedIn = useAccount((s) => s.status === 'signedIn');
  return signedIn || e2eGuest();
}
