import { describe, expect, it } from 'vitest';
import {
  buildSourceDocumentId,
  classifyOcrQuality,
  normalizeOcrConfidence,
  parseOcrManifest,
  safeOcrOutputName,
} from '../scripts/ocr-batch-utils.js';

describe('OCR batch utilities', () => {
  it('parses manifest rows and preserves duplicate references', () => {
    const manifest = [
      'kub\tsource_file\tsha256\tbytes\tocr_chars\tmean_confidence\tstatus',
      `KUB1\tKK/a.jpg\t${'a'.repeat(64)}\t1234\t80\t78.5\tOCR_OK`,
      `KUB2\tKK/b.jpg\t${'a'.repeat(64)}\t1234\t0\t0\tDUPLICATE_OF:KUB1/KK/a.jpg`,
    ].join('\n');
    const rows = parseOcrManifest(manifest);
    expect(rows).toHaveLength(2);
    expect(rows[1].status).toBe('DUPLICATE_OF:KUB1/KK/a.jpg');
    expect(rows[0].confidence).toBe(78.5);
  });

  it('rejects malformed manifest identity and metrics', () => {
    expect(() => parseOcrManifest('wrong\theader')).toThrow('Header manifest');
    const malformed = `kub\tsource_file\tsha256\tbytes\tocr_chars\tmean_confidence\tstatus\nKUB5\tKK/a.jpg\t${'a'.repeat(64)}\t1\t1\t99\tOCR_OK`;
    expect(() => parseOcrManifest(malformed)).toThrow('Identitas sumber');
  });

  it('uses collision-resistant output names and stable document IDs', () => {
    const sha = 'a'.repeat(64);
    expect(safeOcrOutputName('KK/A B.jpg', sha)).toBe(`aaaaaaaaaaaa__KK__A_B.jpg`);
    expect(buildSourceDocumentId('KUB 3', 'docs/KUB3/KK/A.jpg')).toBe(
      buildSourceDocumentId('KUB 3', 'docs/KUB3/KK/A.jpg'),
    );
    expect(buildSourceDocumentId('KUB 3', 'docs/KUB3/KK/A.jpg')).not.toBe(
      buildSourceDocumentId('KUB 3', 'docs/KUB3/KK/B.jpg'),
    );
  });

  it('classifies empty and low-confidence OCR as manual-review work', () => {
    expect(classifyOcrQuality('recognized text', 60)).toBe('OCR_DONE');
    expect(classifyOcrQuality('recognized text', 59.99)).toBe('LOW_QUALITY');
    expect(classifyOcrQuality('   ', 99)).toBe('LOW_QUALITY');
    expect(normalizeOcrConfidence('   ', 99)).toBe(0);
    expect(normalizeOcrConfidence('', 87)).toBe(0);
    expect(normalizeOcrConfidence('text', 87)).toBe(87);
    expect(normalizeOcrConfidence('text', 101)).toBe(0);
  });
});
