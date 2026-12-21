import { expect, type Page } from '@playwright/test';

// The online service (Supabase), answered by the tests: sign-in by code, albums, photos, feedback

export const SUPABASE = 'https://jeshsumywzasvfqavuxd.supabase.co';
export const USER = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'marie@example.com',
  user_metadata: {},
  app_metadata: { provider: 'email' },
  created_at: '2026-12-21T08:00:00Z',
};

/** A second account on the same device (A-B-04) */
export const USER2 = {
  ...USER,
  id: '00000000-0000-4000-8000-000000000002',
  email: 'paul@example.com',
};

/** A token the client can read (never checked here: Supabase is answered by the test) */
export function fakeJwt(id = USER.id): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: id, exp, role: 'authenticated' })}.sig`;
}

/** Row-level security, answered: an account only reads its own rows (rows without owner: all) */
function ownRows<T>(rows: T[], authorization: string | undefined): T[] {
  const token = authorization?.replace(/^Bearer /, '').split('.')[1];
  let sub: string | undefined;
  try {
    sub = token
      ? (JSON.parse(Buffer.from(token, 'base64url').toString()) as { sub?: string }).sub
      : undefined;
  } catch {
    sub = undefined;
  }
  return rows.filter((row) => {
    const owner = (row as { user_id?: string }).user_id;
    return !owner || !sub || owner === sub;
  });
}

/** The file part of an upload (the client sends a Blob as multipart form data) */
function fileOf(body: Buffer, contentType: string): StoredFile {
  const boundary = /boundary=([^;]+)/.exec(contentType)?.[1];
  if (!boundary) return { body, type: contentType || 'application/octet-stream' };
  const marker = Buffer.from(`--${boundary}`);
  let at = body.indexOf(marker);
  while (at >= 0) {
    const next = body.indexOf(marker, at + marker.length);
    if (next < 0) break;
    const part = body.subarray(at + marker.length + 2, next - 2);
    const split = part.indexOf('\r\n\r\n');
    const headers = part.subarray(0, split).toString();
    if (/filename=/.test(headers))
      return {
        body: Buffer.from(part.subarray(split + 4)),
        type: /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1] ?? 'application/octet-stream',
      };
    at = next;
  }
  return { body, type: 'application/octet-stream' };
}

/** A file kept in the answered storage */
export interface StoredFile {
  body: Buffer;
  type: string;
}

/**
 * The online service, answered: codes, albums, photos of albums (table and storage), feedback.
 * `albums` and `photos` are the rows already online; `files` the storage (path → file).
 */
export async function answerSupabase(
  page: Page,
  options: {
    otpStatus?: number;
    albums?: unknown[];
    photos?: Record<string, unknown>[];
    files?: Map<string, StoredFile>;
  } = {},
) {
  const albums = options.albums ?? [];
  const photos = options.photos ?? [];
  const files = options.files ?? new Map<string, StoredFile>();
  const sent = {
    otp: [] as string[],
    verify: [] as string[],
    feedback: [] as unknown[],
    albums,
    photos,
    files,
    uploads: [] as string[],
    removed: [] as string[],
  };
  await page.route(`${SUPABASE}/auth/v1/otp*`, async (route) => {
    sent.otp.push((route.request().postDataJSON() as { email: string }).email);
    if (options.otpStatus)
      await route.fulfill({
        status: options.otpStatus,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'over_email_send_rate_limit', msg: 'rate limit' }),
      });
    else await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.route(`${SUPABASE}/auth/v1/verify*`, async (route) => {
    const { token, email } = route.request().postDataJSON() as { token: string; email?: string };
    sent.verify.push(token);
    if (token !== '123456')
      return route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'otp_expired', msg: 'Token has expired or is invalid' }),
      });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: fakeJwt(email === USER2.email ? USER2.id : USER.id),
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'refresh',
        user: email === USER2.email ? USER2 : USER,
      }),
    });
  });
  await page.route(`${SUPABASE}/rest/v1/albums*`, async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ownRows(albums, route.request().headers()['authorization'])),
      });
    if (route.request().method() === 'PATCH') {
      // PATCH …?id=eq.<id>&deleted=eq.true (« Supprimer définitivement »): an empty trace
      const query = new URL(route.request().url()).searchParams;
      const id = query.get('id')?.replace(/^eq\./, '');
      const row = albums.find((a) => (a as { id: string }).id === id) as
        { id: string; deleted: boolean; erased?: boolean } | undefined;
      const ok = !!row && row.deleted && !row.erased;
      if (ok) Object.assign(row!, route.request().postDataJSON());
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok ? [{ id }] : []),
      });
    }
    const body = route.request().postDataJSON() as { id: string } | { id: string }[];
    const rows = Array.isArray(body) ? body : [body];
    for (const row of rows) {
      const at = albums.findIndex((a) => (a as { id: string }).id === row.id);
      if (at >= 0) albums[at] = row;
      else albums.push(row);
    }
    await route.fulfill({ status: 201, body: '' });
  });
  await page.route(`${SUPABASE}/rest/v1/album_photos*`, async (route) => {
    const request = route.request();
    if (request.method() === 'GET')
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ownRows(photos, request.headers()['authorization'])),
      });
    if (request.method() === 'POST') {
      photos.push(request.postDataJSON() as Record<string, unknown>);
      return route.fulfill({ status: 201, body: '' });
    }
    // DELETE …?fingerprint=in.(a,b)
    const list = /in\.\(([^)]*)\)/.exec(decodeURIComponent(request.url()))?.[1] ?? '';
    const gone = new Set(list.split(',').map((v) => v.replace(/"/g, '')));
    for (let i = photos.length - 1; i >= 0; i--)
      if (gone.has(photos[i]!.fingerprint as string)) photos.splice(i, 1);
    await route.fulfill({ status: 204, body: '' });
  });
  await page.route(`${SUPABASE}/storage/v1/object/**`, async (route) => {
    const request = route.request();
    const path = decodeURIComponent(new URL(request.url()).pathname)
      .replace('/storage/v1/object/album-photos/', '')
      .replace('/storage/v1/object/', '');
    if (request.method() === 'POST') {
      sent.uploads.push(path);
      files.set(
        path,
        fileOf(
          request.postDataBuffer() ?? Buffer.alloc(0),
          request.headers()['content-type'] ?? '',
        ),
      );
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ Key: `album-photos/${path}` }),
      });
    }
    if (request.method() === 'DELETE') {
      const { prefixes } = request.postDataJSON() as { prefixes: string[] };
      for (const prefix of prefixes) {
        sent.removed.push(prefix);
        files.delete(prefix);
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const file = files.get(path);
    if (!file)
      return route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: '{"statusCode":"404","error":"not_found","message":"Object not found"}',
      });
    await route.fulfill({ status: 200, contentType: file.type, body: file.body });
  });
  await page.route(`${SUPABASE}/rest/v1/feedback*`, async (route) => {
    sent.feedback.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, body: '' });
  });
  return sent;
}

/** Signed out (the E2E build otherwise opens as if signed in, src/app/access.ts) */
export async function signedOut(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('b4.started')) {
      localStorage.setItem('ambrea.e2e.signedOut', '1');
      sessionStorage.setItem('b4.started', '1');
    }
  });
}

/** From the welcome page: « Se connecter », the address, then the code */
export async function signInByCode(page: Page, email = 'marie@example.com') {
  await page.getByTestId('welcome-signin-top').click();
  const dialog = page.getByRole('dialog', { name: 'Se connecter' });
  await dialog.getByLabel('Votre adresse e-mail').fill(email);
  await dialog.getByRole('button', { name: 'Recevoir un code par e-mail' }).click();
  await dialog.getByLabel('Code reçu par e-mail').fill('123456');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog).toHaveCount(0);
}
