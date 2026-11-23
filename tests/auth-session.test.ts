import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  assertExpectedNeonBranch: vi.fn(async () => true),
  sql: vi.fn(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    void parts;
    void values;
    return [];
  }),
}));
vi.mock('../api/_lib/db.js', () => db);

import { buildAuthCookie, catatLoginGagal, checkCredentials, createToken, hapusLoginGagal, periksaBatasLogin, revokeToken, verifyToken } from '../api/_lib/auth.js';

describe('database-backed authentication sessions', () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = 'test-secret-that-is-at-least-32-characters-long';
    process.env.APP_USERNAME = 'test-admin';
    process.env.APP_PASSWORD = 'test-password';
    db.sql.mockReset();
    db.assertExpectedNeonBranch.mockReset().mockResolvedValue(true);
  });

  it('blocks database-backed authentication when the expected Neon branch guard fails', async () => {
    db.assertExpectedNeonBranch.mockRejectedValueOnce(new Error('neon_branch_identity_mismatch'));
    await expect(periksaBatasLogin({ headers: {} }, 'test-admin'))
      .rejects.toThrow('neon_branch_identity_mismatch');
    expect(db.sql).not.toHaveBeenCalled();
  });

  it('persists a hashed session and verifies it against the database', async () => {
    db.sql.mockResolvedValueOnce([]);
    const token = await createToken('test-admin', { headers: { 'user-agent': 'vitest', 'x-forwarded-for': '127.0.0.1' } });
    expect(db.sql).toHaveBeenCalledTimes(2);
    expect(db.sql.mock.calls[0][0].join('')).toContain('INSERT INTO app_users');
    expect(db.sql.mock.calls[1][0].join('')).toContain('INSERT INTO user_sessions');
    const storedHash = db.sql.mock.calls[1][3];
    expect(storedHash).not.toBe(token);

    db.sql.mockResolvedValueOnce([{ id: 'session' }]);
    const payload = await verifyToken(token);
    expect(payload.username).toBe('test-admin');
    expect(db.sql.mock.calls[2][0].join('')).toContain('revoked_at IS NULL');
  });

  it('rejects a token whose session is absent or revoked', async () => {
    db.sql.mockResolvedValueOnce([]);
    db.sql.mockResolvedValueOnce([]);
    const token = await createToken('test-admin');
    db.sql.mockResolvedValueOnce([]);
    await expect(verifyToken(token)).rejects.toThrow(/dicabut/);
  });

  it('revokes a valid session on logout', async () => {
    db.sql.mockResolvedValueOnce([]);
    db.sql.mockResolvedValueOnce([]);
    const token = await createToken('test-admin');
    db.sql.mockResolvedValueOnce([{ id: 'session' }]);
    db.sql.mockResolvedValueOnce([]);
    const result = await revokeToken(token);
    expect(result).toBe(true);
    expect(db.sql.mock.calls[3][0].join('')).toContain('UPDATE user_sessions');
  });

  it('compares credentials without variable-length timingSafeEqual input', () => {
    expect(checkCredentials('test-admin', 'test-password')).toBe(true);
    expect(checkCredentials('test-admin', 'wrong')).toBe(false);
  });

  it('hashes login identity and never stores raw IP in throttle key', async () => {
    const req = { headers: { 'x-real-ip': '203.0.113.10' } };
    const result = await periksaBatasLogin(req, 'Test-Admin');
    expect(result.blocked).toBe(false);
    expect(result.keyHashes).toHaveLength(2);
    expect(result.keyHashes.every((key) => /^[a-f0-9]{64}$/.test(key))).toBe(true);
    expect(result.keyHashes.join('')).not.toContain('203.0.113.10');
    expect(db.sql.mock.calls.at(-1)?.[0].join('')).toContain('auth_login_attempts');
  });

  it('returns retry metadata for a blocked identity', async () => {
    db.sql.mockResolvedValueOnce([{ blocked_until: '2026-11-20T15:00:00Z', retry_after: 600 }]);
    const result = await periksaBatasLogin({ headers: { 'x-real-ip': '203.0.113.11' } }, 'test-admin');
    expect(result).toEqual({ blocked: true, retryAfter: 600 });
  });

  it('increments failures atomically and can clear a successful identity', async () => {
    db.sql.mockResolvedValueOnce([{ blocked_until: '2026-11-20T15:00:00Z', retry_after: 900 }]);
    const result = await catatLoginGagal(['a'.repeat(64), 'b'.repeat(64)]);
    expect(result.blocked).toBe(true);
    expect(db.sql.mock.calls.at(-1)?.[0].join('')).toContain('ON CONFLICT');
    await hapusLoginGagal(['a'.repeat(64), 'b'.repeat(64)]);
    expect(db.sql.mock.calls.at(-1)?.[0].join('')).toContain('DELETE FROM auth_login_attempts');
  });

  it('limits cookie lifetime to the eight-hour server session', () => {
    expect(buildAuthCookie('token')).toContain('Max-Age=28800');
  });
});
