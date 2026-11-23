import { SignJWT, jwtVerify } from 'jose';
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { sql, assertExpectedNeonBranch } from './db.js';

const DURASI_SESI_MS = 8 * 60 * 60 * 1000;

const secret = () => {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error('AUTH_SECRET wajib diatur dan minimal 32 karakter.');
  }
  return new TextEncoder().encode(value);
};

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function samaRahasia(a, b) {
  const hashA = createHash('sha256').update(String(a)).digest();
  const hashB = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(hashA, hashB);
}


function loginIdentityHashes(req, username) {
  const headers = req?.headers ?? {};
  const forwarded = String(headers['x-forwarded-for'] ?? '').split(',').at(-1)?.trim();
  const ip = headers['x-real-ip'] ?? req?.socket?.remoteAddress ?? forwarded ?? 'unknown';
  const identities = ['ip:' + String(ip), 'ip-user:' + String(ip) + ':' + String(username).trim().toLowerCase()];
  return identities.map((identity) =>
    createHmac('sha256', secret()).update('login:' + identity).digest('hex'),
  );
}

export async function periksaBatasLogin(req, username) {
  await assertExpectedNeonBranch();
  const keyHashes = loginIdentityHashes(req, username);
  const rows = await sql`SELECT blocked_until,
      GREATEST(0, CEIL(EXTRACT(EPOCH FROM (blocked_until - now()))))::integer AS retry_after
    FROM auth_login_attempts
    WHERE key_hash = ANY(${keyHashes}::text[]) AND blocked_until > now()
    ORDER BY blocked_until DESC
    LIMIT 1`;
  return rows.length
    ? { blocked: true, retryAfter: Number(rows[0].retry_after) || 900 }
    : { blocked: false, keyHashes };
}

export async function catatLoginGagal(keyHashes) {
  await assertExpectedNeonBranch();
  const rows = await sql`INSERT INTO auth_login_attempts
      (key_hash, attempts, window_started_at, blocked_until, updated_at)
    SELECT key_hash, 1, now(), NULL, now()
    FROM unnest(${keyHashes}::text[]) AS input(key_hash)
    ON CONFLICT (key_hash) DO UPDATE SET
      attempts = CASE
        WHEN auth_login_attempts.window_started_at < now() - interval '15 minutes' THEN 1
        ELSE auth_login_attempts.attempts + 1
      END,
      window_started_at = CASE
        WHEN auth_login_attempts.window_started_at < now() - interval '15 minutes' THEN now()
        ELSE auth_login_attempts.window_started_at
      END,
      blocked_until = CASE
        WHEN (CASE
          WHEN auth_login_attempts.window_started_at < now() - interval '15 minutes' THEN 1
          ELSE auth_login_attempts.attempts + 1
        END) >= 5 THEN now() + interval '15 minutes'
        ELSE auth_login_attempts.blocked_until
      END,
      updated_at = now()
    RETURNING blocked_until,
      GREATEST(0, CEIL(EXTRACT(EPOCH FROM (blocked_until - now()))))::integer AS retry_after`;
  const blocked = rows.filter((row) => row.blocked_until);
  return blocked.length
    ? { blocked: true, retryAfter: Math.max(...blocked.map((row) => Number(row.retry_after) || 900)) }
    : { blocked: false };
}

export async function hapusLoginGagal(keyHashes) {
  await assertExpectedNeonBranch();
  await sql`DELETE FROM auth_login_attempts WHERE key_hash = ANY(${keyHashes}::text[])`;
}

export async function createToken(username, req = null) {
  await assertExpectedNeonBranch();
  const jti = randomUUID();
  const expiresAt = new Date(Date.now() + DURASI_SESI_MS);
  const token = await new SignJWT({ username, role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secret());

  const salt = randomBytes(16).toString('hex');
  const passwordHash = 'scrypt$' + salt + '$' + scryptSync(process.env.APP_PASSWORD ?? '', salt, 64).toString('hex');
  await sql`INSERT INTO app_users (username, password_hash, role)
    VALUES (${username}, ${passwordHash}, 'admin')
    ON CONFLICT (username) DO NOTHING`;

  await sql`INSERT INTO user_sessions
    (id, username, token_hash, expires_at, user_agent, ip)
    VALUES (
      ${jti}, ${username}, ${hashToken(token)}, ${expiresAt.toISOString()},
      ${req?.headers?.['user-agent'] ?? null},
      ${req ? createHmac('sha256', secret()).update(String(req.headers?.['x-real-ip'] ?? req.socket?.remoteAddress ?? req.headers?.['x-forwarded-for'] ?? 'unknown')).digest('hex') : null}
    )`;
  return token;
}

export async function verifyToken(token) {
  await assertExpectedNeonBranch();
  const { payload } = await jwtVerify(token, secret());
  if (typeof payload.jti !== 'string' || typeof payload.username !== 'string') {
    throw new Error('Token sesi tidak memiliki identitas yang valid.');
  }
  const sessions = await sql`SELECT id FROM user_sessions
    WHERE id = ${payload.jti}
      AND username = ${payload.username}
      AND token_hash = ${hashToken(token)}
      AND revoked_at IS NULL
      AND expires_at > now()
    LIMIT 1`;
  if (!sessions.length) throw new Error('Sesi telah berakhir atau dicabut.');
  return payload;
}

export async function revokeToken(token) {
  try {
    const payload = await verifyToken(token);
    await sql`UPDATE user_sessions SET revoked_at = now()
      WHERE id = ${payload.jti}
        AND token_hash = ${hashToken(token)}
        AND revoked_at IS NULL`;
    return true;
  } catch {
    return false;
  }
}

export function checkCredentials(username, password) {
  const expectedUser = process.env.APP_USERNAME;
  const expectedPass = process.env.APP_PASSWORD;
  if (!expectedUser || !expectedPass) return false;
  return samaRahasia(username, expectedUser) && samaRahasia(password, expectedPass);
}

export function getBearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization;
  if (header && typeof header === 'string') {
    const m = header.match(/^Bearer\s+(.+)$/i);
    if (m) return m[1];
  }
  const cookieHeader = req.headers?.cookie || req.headers?.Cookie;
  if (typeof cookieHeader === 'string') {
    const m = cookieHeader.match(/(?:^|;\s*)appmi_token=([^;]+)/);
    if (m) {
      try { return decodeURIComponent(m[1]); } catch { return m[1]; }
    }
  }
  return null;
}

export function buildAuthCookie(token) {
  const secure = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
  const parts = [
    'appmi_token=' + encodeURIComponent(token),
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=' + (8 * 60 * 60),
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearAuthCookie() {
  const secure = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
  const parts = ['appmi_token=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}
