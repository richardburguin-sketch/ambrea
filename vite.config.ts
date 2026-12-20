/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Content Security Policy (EV-09, CLAUDE.md rule 3): the browser itself refuses any request to
 * another site, and any script or style that does not come from the app. Built pages only: the
 * dev server needs inline scripts for hot reload.
 * - img-src blob: thumbnails and originals are shown through object URLs
 * - style-src 'self': React sets style attributes through the CSSOM, which the CSP allows
 * - worker-src 'self': the indexing Web Worker is a bundled file
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': the HEIC decoder (libheif, WebAssembly, hosted in the app, J4.5)
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' blob:",
  "font-src 'self'",
  // MVP (D-52 provisional): the online service, only once signed in or to send feedback
  "connect-src 'self' https://jeshsumywzasvfqavuxd.supabase.co",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'ambrea-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  };
}

// GitHub Pages serves the app under /ambrea/
export default defineConfig({
  base: '/ambrea/',
  plugins: [react(), contentSecurityPolicy()],
  // ES module workers: the indexing worker loads the HEIC decoder only when it meets a HEIC
  worker: { format: 'es' },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.ts', 'tests/components/**/*.test.tsx'],
    // As in the E2E build: the app opens as if signed in (src/app/access.ts, D-53)
    env: { VITE_E2E_GUEST: '1' },
  },
});
