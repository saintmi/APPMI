import { describe, expect, it } from 'vitest';
import { MENU } from '../src/ui/nav.ts';
import { formatRute, judulRute, parseRute, ruteAktif } from '../src/ui/router.ts';

describe('application navigation acceptance', () => {
  it('round-trips every registered menu destination', () => {
    const destinations = MENU.flatMap((group) => group.items.map((item) => item.rute));
    expect(destinations.length).toBeGreaterThan(20);
    for (const destination of destinations) {
      const parsed = parseRute(formatRute(destination));
      expect(parsed.layar).toBe(destination.layar);
      expect(parsed.id).toBe(destination.id);
      expect(parsed.jenis).toBe(destination.jenis);
    }
  });

  it('registers an explicit conflict reconciliation route', () => {\n    const route = parseRute('#/rekonsiliasi');\n    expect(route.layar).toBe('rekonsiliasi');\n    expect(judulRute(route)).toBe('Rekonsiliasi Konflik');\n    expect(MENU.flatMap(group => group.items).some(item => item.rute.layar === 'rekonsiliasi')).toBe(true);\n  });\n\n  it('falls back safely for unknown routes and malformed URI segments', () => {
    expect(parseRute('#/route-tidak-ada').layar).toBe('beranda');
    expect(() => parseRute('#/penanda/%E0%A4%A')).not.toThrow();
  });

  it('distinguishes active routes and produces non-empty page titles', () => {
    const current = parseRute('#/peristiwa/BAPTIS');
    expect(ruteAktif({ layar: 'peristiwa', jenis: 'BAPTIS' }, current)).toBe(true);
    expect(ruteAktif({ layar: 'peristiwa', jenis: 'KRISMA' }, current)).toBe(false);
    expect(judulRute(current)).toBe('Peristiwa BAPTIS');
  });
});
