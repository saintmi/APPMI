import { describe, expect, it } from 'vitest';
import { MENU } from '../src/ui/nav.ts';
import { formatRute, judulRute, parseRute, ruteAktif } from '../src/ui/router.ts';

describe('application navigation acceptance', () => {
  it('round-trips every registered menu destination', () => {
    const destinations = MENU.flatMap((group) => group.items.map((item) => item.rute));
    expect(destinations.length).toBeGreaterThan(15);
    for (const destination of destinations) {
      const parsed = parseRute(formatRute(destination));
      expect(parsed.layar).toBe(destination.layar);
      expect(parsed.id).toBe(destination.id);
      expect(parsed.jenis).toBe(destination.jenis);
    }
  });

  it('organizes staff work into the approved document-centric navigation groups', () => {
    expect(MENU.map(group => group.label)).toEqual([
      'Pusat Kendali', 'Data Umat', 'Data Keluarga', 'Peristiwa & Sakramen',
      'Dokumen & Bukti', 'Pemeriksaan & Rekonsiliasi', 'Laporan', 'Administrasi',
    ]);
    const items = MENU.flatMap(group => group.items);
    expect(items.some(item => item.label === 'Data Umat' && item.rute.layar === 'umat')).toBe(true);
    expect(items.some(item => item.label === 'Data Keluarga' && item.rute.layar === 'kk')).toBe(true);
    expect(items.some(item => item.label === 'Document Center' && item.rute.layar === 'document-center')).toBe(true);
    expect(items.some(item => item.label === 'Pemeriksaan Dokumen (OCR)' && item.rute.layar === 'ocr-review')).toBe(true);
    expect(items.some(item => item.label === 'Konflik Data' && item.rute.layar === 'rekonsiliasi')).toBe(true);
  });

  it('does not advertise unimplemented mapping or document-first intake routes', () => {
    const items = MENU.flatMap(group => group.items);
    expect(items.some(item => /mapping dokumen|registrasi dari dokumen|upload dokumen baru/i.test(item.label))).toBe(false);
  });

  it('registers the Document Center route and title', () => {
    const route = parseRute('#/document-center');
    expect(route.layar).toBe('document-center');
    expect(judulRute(route)).toBe('Document Center');
  });

  it('round-trips a specific Document Workspace deep link including encoded IDs', () => {
    const route = parseRute('#/document-center/DOC%2F2026%20A');
    expect(route).toEqual({ layar: 'document-center', id: 'DOC/2026 A' });
    expect(formatRute(route)).toBe('#/document-center/DOC%2F2026%20A');
  });

  it('registers an explicit conflict reconciliation route', () => {
    const route = parseRute('#/rekonsiliasi');
    expect(route.layar).toBe('rekonsiliasi');
    expect(judulRute(route)).toBe('Rekonsiliasi Konflik');
    expect(MENU.flatMap(group => group.items).some(item => item.rute.layar === 'rekonsiliasi')).toBe(true);
  });

  it('falls back safely for unknown routes and malformed URI segments', () => {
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
