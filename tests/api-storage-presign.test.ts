import { describe, expect, it } from 'vitest';
import { buildOwnedObjectKey } from '../api/storage/presign.js';

describe('storage object ownership boundary', () => {
  it('derives object key namespace from authenticated username', () => {
    expect(buildOwnedObjectKey('petugas.kub1', 'scan_001'))
      .toBe('users/petugas.kub1/scan_001');
    expect(buildOwnedObjectKey('petugas/kub1', 'scan_001'))
      .toBe('users/petugas%2Fkub1/scan_001');
  });

  it('rejects empty owner and unsafe object identifiers', () => {
    expect(() => buildOwnedObjectKey('', 'scan_001')).toThrow();
    expect(() => buildOwnedObjectKey('admin', '../other-user/object')).toThrow();
    expect(() => buildOwnedObjectKey('admin', 'folder/object')).toThrow();
  });
});
