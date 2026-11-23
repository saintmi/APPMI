import { describe, expect, it } from 'vitest';
import { putuskanAksiImpor } from '../src/import/import-policy.ts';

describe('import mode policy', () => {
  it('always adds in tambah mode', () => {
    expect(putuskanAksiImpor('tambah', false)).toBe('TAMBAH');
    expect(putuskanAksiImpor('tambah', true)).toBe('TAMBAH');
  });

  it('skips only matched records in lewati mode', () => {
    expect(putuskanAksiImpor('lewati', false)).toBe('TAMBAH');
    expect(putuskanAksiImpor('lewati', true)).toBe('LEWATI');
  });

  it('only enriches matched records and never creates unmatched records', () => {
    expect(putuskanAksiImpor('lengkapi', false)).toBe('LEWATI');
    expect(putuskanAksiImpor('lengkapi', true)).toBe('LENGKAPI');
  });
});
