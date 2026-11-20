import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  sql: vi.fn(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    void parts;
    void values;
    return [];
  }),
}));
vi.mock('../api/_lib/db.js', () => db);

import { buildAuthCookie, checkCredentials, createToken, revokeToken, verifyToken } from '../api/_lib/auth.js';

describe('database-backed authentication sessions', () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = 'test-secret-that-is-at-least-32-characters-long';
    process.env.APP_USERNAME = 'test-admin';
    process.env.APP_PASSWORD = 'test-password';
    db.sql.mockReset();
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

  it('limits cookie lifetime to the eight-hour server session', () => {
    expect(buildAuthCookie('token')).toContain('Max-Age=28800');
  });
});
