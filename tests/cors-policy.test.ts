import { afterEach, describe, expect, it } from 'vitest';
import { handleOptions, originDiizinkan, setCors } from '../api/_lib/cors.js';

function responseMock() {
  const res: Record<string, unknown> = {};
  res.setHeader = (name: string, value: string) => { (res.headers as Record<string, string>)[name] = value; return res; };
  res.headers = {};
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (body: unknown) => { res.body = body; return res; };
  res.end = () => res;
  return res as { headers: Record<string,string>; statusCode: number; body: unknown; setHeader:(n:string,v:string)=>unknown; status:(n:number)=>unknown; json:(b:unknown)=>unknown; end:()=>unknown };
}

describe('credentialed CORS policy', () => {
  afterEach(() => {
    delete process.env.FRONTEND_ORIGIN;
    delete process.env.VERCEL;
  });

  it('allows only the configured frontend origin', () => {
    process.env.FRONTEND_ORIGIN = 'https://appmi.example';
    expect(originDiizinkan({ headers: { origin: 'https://appmi.example' } })).toBe(true);
    expect(originDiizinkan({ headers: { origin: 'https://attacker.example' } })).toBe(false);
  });

  it('does not emit wildcard origin with credentials', () => {
    process.env.FRONTEND_ORIGIN = 'https://appmi.example';
    const res = responseMock();
    setCors(res as never, { headers: { origin: 'https://appmi.example' } } as never);
    expect(res.headers['Access-Control-Allow-Origin']).toBe('https://appmi.example');
    expect(res.headers['Access-Control-Allow-Credentials']).toBe('true');
    expect(res.headers['Access-Control-Allow-Origin']).not.toBe('*');
    expect(res.headers['Access-Control-Allow-Headers']).toContain('If-Match');
  });

  it('rejects cross-site requests before the handler executes', () => {
    process.env.FRONTEND_ORIGIN = 'https://appmi.example';
    const res = responseMock();
    const handled = handleOptions({ method: 'POST', headers: { origin: 'https://attacker.example' } } as never, res as never);
    expect(handled).toBe(true);
    expect(res.statusCode).toBe(403);
  });
});
