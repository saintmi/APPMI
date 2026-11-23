import { describe, expect, it } from 'vitest';
import { formatRute, parseRute } from '../src/ui/router.ts';
import handler from '../api/llm.js';

function responseMock() {
  const res: Record<string, unknown> = {};
  res.setHeader = (name: string, value: string) => { (res.headers as Record<string, string>)[name] = value; return res; };
  res.headers = {};
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (body: unknown) => { res.body = body; return res; };
  return res as { headers: Record<string,string>; statusCode: number; body: unknown; setHeader: (n:string,v:string)=>unknown; status:(n:number)=>unknown; json:(b:unknown)=>unknown };
}

describe('LLM feature disabled', () => {
  it('routes old LLM bookmarks back to Beranda', () => {
    expect(parseRute('#/llm')).toEqual({ layar: 'beranda' });
    expect(formatRute({ layar: 'beranda' })).toBe('#');
  });

  it('returns HTTP 410 without requiring authentication or database access', async () => {
    const res = responseMock();
    await handler({ method: 'POST', headers: {}, body: { action: 'generate' } } as never, res as never);
    expect(res.statusCode).toBe(410);
    expect(res.body).toEqual({ error: 'Fitur LLM sedang dinonaktifkan.' });
    expect(res.headers['Cache-Control']).toBe('no-store');
  });
});
