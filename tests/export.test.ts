import { beforeAll, describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import fs from 'node:fs';
import path from 'node:path';
import { computeRekap } from '../src/engine/rekap.ts';
import { terapkanStatus } from '../src/engine/status.ts';
import { patchTemplate, parseSharedStrings, readCellText, getRowXml, extractCells, writeCellIntoSheetXml } from '../src/export/template-patcher.ts';
import { auditWorkbook } from '../scripts/audit-template.mjs';
import { dateToExcelSerial, parseTanggalIndonesia } from '../src/export/excel-serial.ts';
import type { Settings, Umat, Kk, Peristiwa } from '../src/engine/types.ts';

const TPL = path.resolve('public/template/Form_Statistik_Umat.xlsx');
function tplBuffer(): ArrayBuffer {
  const b = fs.readFileSync(TPL);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
}
const SET: Settings = { namaLingkungan: 'Lingkungan Test', daftarKUB: ['KUB-A'], tahunStatistik: 2026, tanggalAcuan: '31/12/2026' };
const UMAT: Umat[] = [
  { id: 'UM00001', idKK: 'KK0001', nama: 'Lahang Anyie', jenisKelamin: 'Laki-laki', tanggalLahir: '27/10/1991', agama: 'Katolik', status: 'Aktif', KUB: 'KUB-A', alamat: '' },
  { id: 'UM00002', idKK: 'KK0001', nama: 'Maria Test', jenisKelamin: 'Perempuan', tanggalLahir: '01/01/2000', agama: 'Katolik', status: 'Meninggal', KUB: 'KUB-A', alamat: '' },
];
const PERISTIWA: Peristiwa[] = [
  { id: 'e1', jenis: 'DITERIMA MASUK', idUmat: 'UM00001', nama: 'Lahang Anyie', lingkungan: 'Lingkungan Test', jenisKelamin: 'Laki-laki', tanggalLahir: '27/10/1991', tanggal: '01/01/2026', keterangan: '' },
  { id: 'e2', jenis: 'KEMATIAN', idUmat: 'UM00002', nama: 'Maria Test', lingkungan: 'Lingkungan Test', jenisKelamin: 'Perempuan', tanggalLahir: '01/01/2000', tanggal: '05/05/2026', keterangan: '' },
];
const KK: Kk[] = [{ id: 'KK0001', nomorKK: '1', namaKepalaKeluarga: 'Lahang Anyie', alamat: 'Jl. Test', KUB: 'KUB-A' }];
const BOLEH: Set<string> = new Set([
  'xl/sharedStrings.xml', 'xl/styles.xml', 'xl/workbook.xml', 'xl/tables/table1.xml', 'xl/tables/table2.xml',
  ...Array.from({ length: 17 }, (_, index) => 'xl/worksheets/sheet' + (index + 1) + '.xml'),
]);

describe('Fase2 ekspor template', () => {
  // Reuse one standard workbook for assertions that inspect identical output.
  let eksporStandar: Uint8Array;
  beforeAll(async () => {
    eksporStandar = await patchTemplate(tplBuffer(), UMAT, KK, SET, PERISTIWA);
  }, 180_000);
  it('lapis-a: ekspor kosong hanya ubah daftar putih', async () => {
    const out = await patchTemplate(tplBuffer(), [], [], SET);
    const zt = await JSZip.loadAsync(fs.readFileSync(TPL));
    const zo = await JSZip.loadAsync(out);
    for (const name of Object.keys(zt.files)) {
      if (zt.files[name].dir) continue;
      const a = await zt.file(name)!.async('string');
      const f = zo.file(name);
      expect(f, 'hilang: ' + name).not.toBeNull();
      if ((await f!.async('string')) !== a) expect(BOLEH.has(name), 'berubah di luar putih: ' + name).toBe(true);
    }
  }, 180_000);
  it('sel input tertulis, rumus dipertahankan', async () => {
    const out = eksporStandar;
    const zo = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zo.file('xl/sharedStrings.xml')!.async('text'));
    const ux = await zo.file('xl/worksheets/sheet4.xml')!.async('text');
    const kx = await zo.file('xl/worksheets/sheet3.xml')!.async('text');
    const rx = await zo.file('xl/worksheets/sheet15.xml')!.async('text');
    expect(readCellText(ux, ss, 'A2')).toBe('UM00001');
    expect(readCellText(ux, ss, 'C2')).toBe('Lahang Anyie');
    expect(readCellText(ux, ss, 'K2')).toBe('Aktif');
    expect(readCellText(ux, ss, 'K3')).toBe('Meninggal');
    expect(readCellText(ux, ss, 'D2')).toBe('Pria/Laki-laki');
    expect(readCellText(ux, ss, 'D3')).toBe('Wanita/Perempuan');
    expect(readCellText(ux, ss, 'AA1')).toBe('KUB');
    expect(readCellText(ux, ss, 'AA2')).toBe('KUB-A');
    expect(getRowXml(ux, 2)!.includes('DATEDIF')).toBe(true);
    expect(readCellText(kx, ss, 'B2')).toBe('Lahang Anyie');
    expect(readCellText(kx, ss, 'D2')).toBeNull();
    expect(readCellText(kx, ss, 'I2')).toBeNull();
    expect((getRowXml(kx, 2) || '').includes('<f')).toBe(true);
    expect(readCellText(rx, ss, 'A5')).toBe('Lingkungan Test');
    expect(rx.includes('COUNTIFS') && rx.includes('Aktif')).toBe(true);
    expect(readCellText(rx, ss, 'C5')).toBe('1');
    expect(readCellText(rx, ss, 'B5')).toBe('1');
  }, 180_000);
  it('formats every exported date as dd/mm/yyyy instead of a raw Excel serial', async () => {
    const baptis: Peristiwa = {
      id: 'EV-BAPTIS-DATE', jenis: 'BAPTIS', idUmat: 'UM00001',
      nama: 'Lahang Anyie', lingkungan: 'Lingkungan Test',
      jenisKelamin: 'Laki-laki', tanggalLahir: '27/10/1991',
      tanggal: '01/02/2026', nomorRegister: 'REG-001', keterangan: '',
    };
    const households = [{ ...KK[0], tanggalInput: '15/02/2026' }];
    const out = await patchTemplate(tplBuffer(), UMAT, households, SET, [...PERISTIWA, baptis]);
    const zip = await JSZip.loadAsync(out);
    const styles = await zip.file('xl/styles.xml')!.async('text');
    const umatXml = await zip.file('xl/worksheets/sheet4.xml')!.async('text');
    const kkXml = await zip.file('xl/worksheets/sheet3.xml')!.async('text');
    const baptisXml = await zip.file('xl/worksheets/sheet5.xml')!.async('text');
    const styleOf = (xml: string, ref: string) => {
      const row = Number(ref.match(/\d+$/)?.[0]);
      return extractCells(getRowXml(xml, row) || '').find((cell) => cell.ref === ref)?.s;
    };
    expect(styles).toContain('formatCode="dd/mm/yyyy"');
    expect(styleOf(umatXml, 'E2')).toBe(10);
    expect(styleOf(umatXml, 'L2')).toBe(10);
    expect(styleOf(kkXml, 'J2')).toBe(10);
    expect(styleOf(baptisXml, 'E2')).toBe(10);
    expect(styleOf(baptisXml, 'F2')).toBe(10);
  }, 180_000);

  it('keeps REKAP DETAIL section headings visible and fits the summary to one printed page', async () => {
    const zip = await JSZip.loadAsync(eksporStandar);
    const detail = await zip.file('xl/worksheets/sheet16.xml')!.async('text');
    for (const row of [3, 4, 10, 13, 21, 25, 27, 33]) {
      expect(getRowXml(detail, row)).toMatch(/ht="28.5"/);
    }
    expect(detail.match(/<pageSetup\b[^>]*\/>/)?.[0]).toContain('fitToWidth="1"');
    expect(detail.match(/<pageSetup\b[^>]*\/>/)?.[0]).toContain('fitToHeight="1"');
    expect(detail).toContain('<pageSetUpPr fitToPage="1"/>');
  }, 180_000);

  it('lapis-b: struktur KUB lengkap', async () => {
    const out = eksporStandar;
    const zo = await JSZip.loadAsync(out);
    const ux = await zo.file('xl/worksheets/sheet4.xml')!.async('text');
    const kx = await zo.file('xl/worksheets/sheet3.xml')!.async('text');
    const t2 = await zo.file('xl/tables/table2.xml')!.async('text');
    const t1 = await zo.file('xl/tables/table1.xml')!.async('text');
    const wb = await zo.file('xl/workbook.xml')!.async('text');
    expect(ux.includes('min="27"')).toBe(true);
    expect(kx.includes('min="12"')).toBe(true);
    expect(t2.includes('ref="A1:AA2001"') && t2.includes('name="KUB"')).toBe(true);
    expect(ux.includes('autoFilter ref="$A$1:$AA$2001"')).toBe(true);
    expect(t1.includes('ref="A1:L501"') && t1.includes('name="KUB"')).toBe(true);
    expect(kx.includes('autoFilter ref="$A$1:$L$501"')).toBe(true);
    expect(ux.includes('$A$1:$AA$2001')).toBe(true);
    // The base template has 13 LibreOffice FilterData names; export expands both data-table ranges.
    expect(wb.match(/<definedName\b/g) ?? []).toHaveLength(13);
    expect(wb.includes("'DATA UMAT'!$A$1:$AA$2001")).toBe(true);
    expect(wb.includes("'DATA KK'!$A$1:$L$501")).toBe(true);
    expect(wb.includes('fullCalcOnLoad="1"')).toBe(true);
  }, 180_000);
  it('maps legacy MUTASI records to the MUTASI sheet', async () => {
    const legacy = { ...PERISTIWA[0], id: 'EV-MUTASI-LEGACY', jenis: 'MUTASI', keterangan: 'Mutasi legacy' };
    const out = await patchTemplate(tplBuffer(), UMAT, KK, SET, [legacy]);
    const zo = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zo.file('xl/sharedStrings.xml')!.async('text'));
    expect(ss).toContain('Mutasi legacy');
  }, 180_000);

  it('stores KRISMA in the audited DATA UMAT Q:R columns', async () => {
    const krisma: Peristiwa[] = [{
      ...PERISTIWA[0], id: 'EV-KRISMA-1', jenis: 'KRISMA',
      tanggal: '12/08/2026', paroki: 'Paroki Krisma',
    }];
    const out = await patchTemplate(tplBuffer(), UMAT, KK, SET, krisma);
    const zip = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const xml = await zip.file('xl/worksheets/sheet4.xml')!.async('text');
    expect(readCellText(xml, ss, 'Q2')).toBe(String(dateToExcelSerial(parseTanggalIndonesia('12/08/2026')!)));
    expect(readCellText(xml, ss, 'R2')).toBe('Paroki Krisma');
  }, 180_000);

  it('maps PINDAH ALAMAT history to MUTASI without creating an extra worksheet', async () => {
    const history = [{
      id: 'RH-1', idUmat: 'UM00001', tanggal: '10/02/2026',
      alamatLama: 'Alamat Lama', KUBLama: 'KUB-A',
      alamatBaru: 'Alamat Baru', KUBBaru: 'KUB-B',
    }];
    const out = await patchTemplate(tplBuffer(), UMAT, KK, SET, [], history);
    const zip = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const mutasi = await zip.file('xl/worksheets/sheet7.xml')!.async('text');
    const list = await zip.file('xl/worksheets/sheet2.xml')!.async('text');
    const mutasiTable = await zip.file('xl/worksheets/sheet7.xml')!.async('text');
    expect(readCellText(mutasi, ss, 'D2')).toBe('Pindah Alamat');
    expect(readCellText(mutasi, ss, 'G2')).toBe('Alamat Lama → Alamat Baru');
    expect(readCellText(mutasi, ss, 'E2')).toBe(String(dateToExcelSerial(parseTanggalIndonesia('10/02/2026')!)));
    expect(readCellText(list, ss, 'D4')).toBe('Pindah Alamat');
    expect(mutasiTable).toContain('LIST!$D$2:$D$4');
    expect(await zip.file('xl/workbook.xml')!.async('string')).toContain('name="LIST"');
  }, 180_000);

  it('cache REKAP sama dengan computeRekap', async () => {
    const rekap = computeRekap(UMAT, PERISTIWA, SET);
    expect(rekap.find((r) => r.label === 'Total Jiwa Aktif')?.nilai).toBe(1);
    const out = await patchTemplate(tplBuffer(), UMAT, KK, SET, PERISTIWA);
    const zo = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zo.file('xl/sharedStrings.xml')!.async('text'));
    const rx = await zo.file('xl/worksheets/sheet15.xml')!.async('text');
    expect(readCellText(rx, ss, 'C5')).toBe('1');
  }, 180_000);

  it('exports administrative Nonaktif as the effective status without hiding event history', async () => {
    const umat = [{ ...UMAT[0], statusAdministratif: { status: 'NONAKTIF' as const, tanggalEfektif: '2026-11-23' } }, UMAT[1]];
    const out = await patchTemplate(tplBuffer(), umat, KK, SET, PERISTIWA);
    const zip = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const umatXml = await zip.file('xl/worksheets/sheet4.xml')!.async('text');
    const listXml = await zip.file('xl/worksheets/sheet2.xml')!.async('text');
    const rekapXml = await zip.file('xl/worksheets/sheet15.xml')!.async('text');
    expect(readCellText(umatXml, ss, 'K2')).toBe('Nonaktif');
    expect(readCellText(umatXml, ss, 'K3')).toBe('Meninggal');
    expect(readCellText(listXml, ss, 'C6')).toBe('Nonaktif');
    expect(umatXml).toContain('LIST!$C$2:$C$6');
    expect(readCellText(rekapXml, ss, 'C5')).toBe('0');
  }, 180_000);

  it('kolom Status ditulis dari status turunan peristiwa', async () => {
    const resolved = terapkanStatus(UMAT, PERISTIWA, SET.tanggalAcuan);
    const out = await patchTemplate(tplBuffer(), resolved, KK, SET, PERISTIWA);
    const zo = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zo.file('xl/sharedStrings.xml')!.async('text'));
    const ux = await zo.file('xl/worksheets/sheet4.xml')!.async('text');
    expect(readCellText(ux, ss, 'K2')).toBe('Aktif');
    expect(readCellText(ux, ss, 'K3')).toBe('Meninggal');
  }, 180_000);

  it('lapis-c: ID tetap — rekaman yang dihapus di tengah tidak menggeser ID lain', async () => {
    // UM00002 dihapus; UM00003 tetap di baris 4 (baris 3 dikosongkan).
    const umat = [UMAT[0], { ...UMAT[1], id: 'UM00003' }];
    const out = await patchTemplate(tplBuffer(), umat, KK, SET);
    const zo = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zo.file('xl/sharedStrings.xml')!.async('text'));
    const ux = await zo.file('xl/worksheets/sheet4.xml')!.async('text');
    expect(readCellText(ux, ss, 'A2')).toBe('UM00001');
    expect(readCellText(ux, ss, 'C2')).toBe('Lahang Anyie');
    expect(readCellText(ux, ss, 'A4')).toBe('UM00003');
    expect(readCellText(ux, ss, 'C4')).toBe('Maria Test');
    const kosong = readCellText(ux, ss, 'C3');
    expect(kosong === null || kosong === '').toBe(true);
  }, 180_000);

  it('lapis-c: ID KK pada DATA UMAT sama dengan ID Excel pada DATA KK', async () => {
    const kk = [{ ...KK[0] }, { id: 'KK0003', nomorKK: '3', namaKepalaKeluarga: 'Keluarga Kedua', alamat: 'Jl. Kedua', KUB: 'KUB-A' }];
    const umat = [UMAT[0], { ...UMAT[1], id: 'UM00003', idKK: 'KK0003' }];
    const out = await patchTemplate(tplBuffer(), umat, kk, SET);
    const zo = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zo.file('xl/sharedStrings.xml')!.async('text'));
    const ux = await zo.file('xl/worksheets/sheet4.xml')!.async('text');
    const kx = await zo.file('xl/worksheets/sheet3.xml')!.async('text');
    // DATA UMAT B4 menunjuk ID KK yang tertulis di DATA KK
    expect(readCellText(ux, ss, 'B4')).toBe('KK0003');
    expect(readCellText(kx, ss, 'A4')).toBe('KK0003');
  }, 180_000);

  it('mengisi sheet peristiwa berdasarkan header template dan mempertahankan rumus', async () => {
    const baptis: Peristiwa[] = [{ ...PERISTIWA[0], id: 'EV-BAPTIS-1', jenis: 'BAPTIS', tanggal: '12/03/2020', paroki: 'Paroki Test', nomorRegister: 'B-001', keterangan: 'Catatan Baptis' }];
    const out = await patchTemplate(tplBuffer(), UMAT, KK, SET, baptis);
    const zip = await JSZip.loadAsync(out);
    const xml = await zip.file('xl/worksheets/sheet5.xml')!.async('text');
    const strings = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const values: string[] = [];
    for (let rowNumber = 1; rowNumber <= 30; rowNumber++) {
      const row = getRowXml(xml, rowNumber) || '';
      for (const cell of extractCells(row)) {
        const value = readCellText(xml, strings, cell.ref);
        if (value) values.push(value);
      }
    }
    expect(values).toContain('Lahang Anyie');
    expect(values).toContain(String(dateToExcelSerial(parseTanggalIndonesia('12/03/2020')!)));
    expect(values).toContain('Catatan Baptis');
    expect(values).not.toContain('Paroki Test');
    const umatXml = await zip.file('xl/worksheets/sheet4.xml')!.async('text');
    expect(readCellText(umatXml, strings, 'L2')).toBe(String(dateToExcelSerial(parseTanggalIndonesia('12/03/2020')!)));
    expect(readCellText(umatXml, strings, 'M2')).toBe('Paroki Test');
    expect(readCellText(umatXml, strings, 'N2')).toBe('B-001');
  }, 180_000);

  it('maps every event worksheet using its exact audited column contract', async () => {
    const events: Peristiwa[] = [
      { ...PERISTIWA[0], id: 'EV-ACC', jenis: 'DITERIMA MASUK', tanggal: '02/01/2026', asalGerejaKristen: 'Gereja Kristen Test', tanpaBaptis: true },
      { ...PERISTIWA[0], id: 'EV-MUT', jenis: 'MUTASI_KELUAR', tanggal: '03/01/2026', ruteMutasi: 'Paroki lain dalam keuskupan', asalTujuan: 'Paroki Asal → Paroki Tujuan', parokiKeuskupan: 'Keuskupan Test' },
      { ...PERISTIWA[0], id: 'EV-REL', jenis: 'PINDAH AGAMA', idUmat: 'UM00002', tanggal: '04/01/2026', agamaBaru: 'Islam' },
      { ...PERISTIWA[0], id: 'EV-KOM', jenis: 'KOMUNI PERTAMA', tanggal: '05/01/2026', paroki: 'Gereja Komuni' },
      { ...PERISTIWA[0], id: 'EV-PER', jenis: 'PERKAWINAN GEREJANI', tanggal: '06/01/2026', idUmatPasangan: 'UM00002', agamaPasangan: 'Katolik dan Katekumen' },
      { ...PERISTIWA[0], id: 'EV-PEM', jenis: 'PEMBUBARAN', tanggal: '07/01/2026', idUmatPasangan: 'UM00002', pelaksanaanLewat: 'Penguasa Gereja' },
      { ...PERISTIWA[0], id: 'EV-MINYAK', jenis: 'PERMINYAKAN SUCI', tanggal: '08/01/2026' },
      { ...PERISTIWA[0], id: 'EV-KEM', jenis: 'KEMATIAN', idUmat: 'UM00002', tanggal: '09/01/2026' },
      { ...PERISTIWA[0], id: 'EV-SEM', jenis: 'SEMINARI BIARA', tanggal: '10/01/2026', jalurSeminariBiara: 'Seminari Menengah', statusSeminari: 'Mulai masuk 2026', tanggalMulaiStatus: '10/01/2026' },
    ];
    const out = await patchTemplate(tplBuffer(), UMAT, KK, SET, events);
    const zip = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const read = async (sheet: number, cell: string) => readCellText(await zip.file('xl/worksheets/sheet' + sheet + '.xml')!.async('text'), ss, cell);
    expect(await read(6, 'E2')).toBe('Gereja Kristen Test');
    expect(await read(6, 'F2')).toBe('Ya');
    expect(await read(7, 'D2')).toBe('Keluar');
    expect(await read(7, 'F2')).toBe('Paroki lain dalam keuskupan');
    expect(await read(7, 'G2')).toBe('Paroki Asal → Paroki Tujuan');
    expect(await read(7, 'H2')).toBe('Keuskupan Test');
    expect(await read(8, 'E2')).toBe('Islam');
    expect(await read(9, 'D2')).toBe('Pria/Laki-laki');
    expect(await read(9, 'F2')).toBe('Gereja Komuni');
    expect(await read(10, 'A2')).toBe('KK0001');
    expect(await read(10, 'B2')).toBe('Maria Test');
    expect(await read(10, 'E2')).toBe('Katolik dan Katekumen');
    expect(await read(11, 'E2')).toBe('Penguasa Gereja');
    expect(await read(12, 'D2')).toBe('Pria/Laki-laki');
    expect(await read(13, 'F2')).toBe(String(dateToExcelSerial(parseTanggalIndonesia('09/01/2026')!)));
    expect(await read(14, 'E2')).toBe('Seminari Menengah');
    expect(await read(14, 'F2')).toBe('Mulai masuk 2026');
  }, 180_000);

  it('exports all audited DATA UMAT and DATA KK fields and fixes their dropdown contracts', async () => {
    const umat = [{
      ...UMAT[0], basisStasi: 'Stasi Utama', daerahDesa: 'Kelurahan A',
      pendidikan: 'S1', pekerjaan: 'Guru', golonganDarah: 'O', nik: '123',
      telp: '0812', email: 'umat@example.test', keterangan: 'Catatan Umat',
    }];
    const kk = [{
      ...KK[0], desaKelurahan: 'Kelurahan A', basisStasi: 'Stasi Utama',
      telp: '0813', email: 'kk@example.test', statusPerkawinan: 'Keduanya Katolik',
      tanggalInput: '01/01/2026', keterangan: 'Catatan KK',
    }];
    const out = await patchTemplate(tplBuffer(), umat, kk, SET);
    const zip = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const ux = await zip.file('xl/worksheets/sheet4.xml')!.async('text');
    const kx = await zip.file('xl/worksheets/sheet3.xml')!.async('text');
    expect(readCellText(ux, ss, 'I2')).toBe('Stasi Utama');
    expect(readCellText(ux, ss, 'J2')).toBe('Kelurahan A');
    expect(readCellText(ux, ss, 'S2')).toBe('S1');
    expect(readCellText(ux, ss, 'T2')).toBe('Guru');
    expect(readCellText(ux, ss, 'U2')).toBe('O');
    expect(readCellText(ux, ss, 'V2')).toBe('123');
    expect(readCellText(ux, ss, 'W2')).toBe('1');
    expect(readCellText(ux, ss, 'X2')).toBe('0812');
    expect(readCellText(ux, ss, 'Y2')).toBe('umat@example.test');
    expect(readCellText(ux, ss, 'Z2')).toBe('Catatan Umat');
    expect(readCellText(kx, ss, 'D2')).toBe('Kelurahan A');
    expect(readCellText(kx, ss, 'F2')).toBe('Stasi Utama');
    expect(readCellText(kx, ss, 'G2')).toBe('0813');
    expect(readCellText(kx, ss, 'H2')).toBe('kk@example.test');
    expect(readCellText(kx, ss, 'I2')).toBe('Keduanya Katolik');
    expect(readCellText(kx, ss, 'J2')).toBe(String(dateToExcelSerial(parseTanggalIndonesia('01/01/2026')!)));
    expect(readCellText(kx, ss, 'K2')).toBe('Catatan KK');
    expect(readCellText(ux, ss, 'AA2')).toBe('KUB-A');
    expect(readCellText(kx, ss, 'L2')).toBe('KUB-A');
    const list = await zip.file('xl/worksheets/sheet2.xml')!.async('text');
    expect(readCellText(list, ss, 'J1')).toBe('Daftar KUB');
    expect(readCellText(list, ss, 'J2')).toBe('KUB-A');
    expect(readCellText(list, ss, 'B28')).toBe('Lingkungan Test');
    expect(ux).toContain('LIST!$B$11:$B$28');
    expect(kx).toContain('LIST!$B$11:$B$28');
    expect(ux).toContain('sqref="AA2:AA2001"');
    expect(ux).toContain('LIST!$J$2:$J$2');
    expect(kx).toContain('sqref="L2:L501"');
    expect(kx).toContain('LIST!$J$2:$J$2');
    expect(ux).toContain('sqref="B2:B2001"');
    expect(ux).toContain('sqref="H2:H2001"');
    expect(kx).toContain('LIST!$F$2:$F$5');
    expect(kx).not.toContain('LIST!$B$2:$B$8');
  }, 180_000);

  it('extends KOMUNI PERTAMA to the declared 1,000-row table capacity', async () => {
    const umat = Array.from({ length: 221 }, (_, index) => ({
      ...UMAT[0], id: 'UM' + String(index + 1).padStart(5, '0'), nama: 'Umat ' + (index + 1),
    }));
    const events: Peristiwa[] = umat.map((person, index) => ({
      ...PERISTIWA[0], id: 'EV-KOMUNI-' + (index + 1), idUmat: person.id,
      jenis: 'KOMUNI PERTAMA', tanggal: '01/01/2026',
    }));
    const out = await patchTemplate(tplBuffer(), umat, KK, SET, events);
    const zip = await JSZip.loadAsync(out);
    const ss = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const xml = await zip.file('xl/worksheets/sheet9.xml')!.async('text');
    expect(readCellText(xml, ss, 'A222')).toBe('UM00221');
    expect(readCellText(xml, ss, 'E222')).toBe(String(dateToExcelSerial(parseTanggalIndonesia('01/01/2026')!)));
    expect(getRowXml(xml, 222)).toBeTruthy();
    const sampleStyles = new Map(extractCells(getRowXml(xml, 2)!).map((cell) => [cell.ref.replace(/\d+$/, ''), cell.s ?? 0]));
    const expandedStyles = new Map(extractCells(getRowXml(xml, 222)!).map((cell) => [cell.ref.replace(/\d+$/, ''), cell.s ?? 0]));
    for (const column of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
      expect(expandedStyles.get(column)).toBe(sampleStyles.get(column));
    }
  }, 180_000);

  it('writes into an existing self-closing row without creating a duplicate row number', () => {
    const xml = '<worksheet><sheetData><row r="1"/><row r="2"/></sheetData></worksheet>';
    const out = writeCellIntoSheetXml(xml, '<c r="A2" t="s"><v>0</v></c>', 'A2');
    expect(out.match(/<row r="2"/g)).toHaveLength(1);
    expect(out).toContain('<row r="2"><c r="A2" t="s"><v>0</v></c></row>');
  });

  it('fails closed for unknown KUB, duplicate row identities, orphan events and missing spouses', async () => {
    await expect(patchTemplate(tplBuffer(), [{ ...UMAT[0], KUB: 'KUB-TIDAK-TERDAFTAR' }], KK, SET))
      .rejects.toThrow(/KUB pada DATA UMAT\/DATA KK tidak ada dalam Settings\.daftarKUB/);
    await expect(patchTemplate(tplBuffer(), [{ ...UMAT[0], jenisKelamin: 'X' }], KK, SET))
      .rejects.toThrow(/Jenis kelamin tidak sesuai dropdown workbook/);
    await expect(patchTemplate(tplBuffer(), [{ ...UMAT[0], agama: 'Katekumen' }], KK, SET))
      .rejects.toThrow(/Agama tidak sesuai dropdown workbook/);
    await expect(patchTemplate(tplBuffer(), [UMAT[0], { ...UMAT[1], id: 'UM1' }], KK, SET))
      .rejects.toThrow(/Dua ID Umat menunjuk nomor baris workbook yang sama/);
    await expect(patchTemplate(tplBuffer(), UMAT, KK, SET, [
      { ...PERISTIWA[0], id: 'EV-ORPHAN', idUmat: 'UM99999' },
    ])).rejects.toThrow(/Foreign key peristiwa yatim/);
    await expect(patchTemplate(tplBuffer(), UMAT, KK, SET, [
      { ...PERISTIWA[0], id: 'EV-MARRIAGE-NO-PARTNER', jenis: 'PERKAWINAN GEREJANI' },
    ])).rejects.toThrow(/wajib memiliki ID Umat pasangan/);
  });

  it('rejects duplicate sacrament summaries and event-sheet overflow instead of truncating', async () => {
    await expect(patchTemplate(tplBuffer(), UMAT, KK, SET, [
      { ...PERISTIWA[0], id: 'EV-BAPTIS-1', jenis: 'BAPTIS' },
      { ...PERISTIWA[0], id: 'EV-BAPTIS-2', jenis: 'BAPTIS' },
    ])).rejects.toThrow(/Lebih dari satu peristiwa BAPTIS/);
    const overflow: Peristiwa[] = Array.from({ length: 1001 }, (_, index) => ({
      ...PERISTIWA[0], id: 'EV-MUTASI-' + (index + 1), jenis: 'MUTASI_KELUAR',
      tanggal: '01/01/2026',
    }));
    await expect(patchTemplate(tplBuffer(), UMAT, KK, SET, overflow))
      .rejects.toThrow(/Kapasitas sheet MUTASI terlampaui: 1001\/1000/);
  }, 180_000);

  it('exports current Development-scale volume: 314 Umat, 95 KK, and 2,001 Peristiwa', async () => {
    const umat: Umat[] = Array.from({ length: 314 }, (_, index) => ({
      id: 'UM' + String(index + 1).padStart(5, '0'),
      idKK: 'KK' + String((index % 95) + 1).padStart(4, '0'),
      nama: 'Umat Test ' + String(index + 1).padStart(3, '0'),
      jenisKelamin: index % 2 === 0 ? 'Laki-laki' : 'Perempuan',
      tanggalLahir: '01/01/1990',
      agama: 'Katolik',
      status: 'Aktif',
      KUB: 'KUB-A',
      alamat: 'Alamat Test',
    }));
    const kk: Kk[] = Array.from({ length: 95 }, (_, index) => ({
      id: 'KK' + String(index + 1).padStart(4, '0'),
      nomorKK: String(index + 1),
      namaKepalaKeluarga: 'Kepala Test ' + String(index + 1),
      alamat: 'Alamat Test',
      KUB: 'KUB-A',
    }));
    const eventTypes: Peristiwa['jenis'][] = [
      'BAPTIS', 'DITERIMA MASUK', 'MUTASI_KELUAR', 'PINDAH AGAMA',
      'KOMUNI PERTAMA', 'PERKAWINAN GEREJANI', 'PEMBUBARAN',
      'PERMINYAKAN SUCI', 'KEMATIAN', 'SEMINARI BIARA',
    ];
    const peristiwa: Peristiwa[] = Array.from({ length: 2001 }, (_, index) => {
      // Keep at most one event of each summary type per Umat, as required by the canonical workbook model.
      const personIndex = Math.floor(index / eventTypes.length);
      const person = umat[personIndex];
      const partner = umat[(personIndex + 1) % umat.length];
      const jenis = eventTypes[index % eventTypes.length];
      const base: Peristiwa = {
        id: 'EV-FULL-' + String(index + 1).padStart(5, '0'),
        jenis,
        idUmat: person.id,
        nama: person.nama,
        lingkungan: SET.namaLingkungan,
        jenisKelamin: person.jenisKelamin,
        tanggalLahir: person.tanggalLahir,
        tanggal: '01/01/2026',
        keterangan: 'Peristiwa uji volume ' + (index + 1),
      };
      if (jenis === 'BAPTIS') return { ...base, paroki: 'Paroki Test', nomorRegister: 'REG-' + index };
      if (jenis === 'DITERIMA MASUK') return { ...base, asalGerejaKristen: 'Gereja Test', tanpaBaptis: false };
      if (jenis === 'MUTASI_KELUAR') return { ...base, jenisMutasi: 'Keluar', ruteMutasi: 'Paroki lain dalam keuskupan', asalTujuan: 'Lingkungan Test' };
      if (jenis === 'PINDAH AGAMA') return { ...base, agamaBaru: 'Islam' };
      if (jenis === 'KOMUNI PERTAMA') return { ...base, paroki: 'Paroki Test' };
      if (jenis === 'PERKAWINAN GEREJANI') return { ...base, idUmatPasangan: partner.id, agamaPasangan: 'Keduanya Katolik' };
      if (jenis === 'PEMBUBARAN') return { ...base, idUmatPasangan: partner.id, pelaksanaanLewat: 'Penguasa Gereja' };
      if (jenis === 'SEMINARI BIARA') return { ...base, jalurSeminariBiara: 'Seminari Menengah', statusSeminari: 'Mulai masuk 2026', tanggalMulaiStatus: '01/01/2026' };
      return base;
    });

    const output = await patchTemplate(tplBuffer(), umat, kk, SET, peristiwa);
    const zip = await JSZip.loadAsync(output);
    const shared = parseSharedStrings(await zip.file('xl/sharedStrings.xml')!.async('text'));
    const umatXml = await zip.file('xl/worksheets/sheet4.xml')!.async('text');
    const kkXml = await zip.file('xl/worksheets/sheet3.xml')!.async('text');

    expect(readCellText(umatXml, shared, 'A315')).toBe('UM00314');
    expect(readCellText(kkXml, shared, 'A96')).toBe('KK0095');
    for (const sheetNumber of Array.from({ length: 10 }, (_, index) => index + 5)) {
      const xml = await zip.file('xl/worksheets/sheet' + sheetNumber + '.xml')!.async('text');
      expect(getRowXml(xml, 201), 'event sheet ' + sheetNumber + ' has 200+ rows').not.toBeNull();
    }
    const audit = await auditWorkbook(output, 17);
    expect(audit.sheets).toHaveLength(17);
  }, 180_000);

  it('round-trips the complete 17-sheet workbook and changes only intended data sheets', async () => {
    const original = tplBuffer();
    const output = await patchTemplate(original, UMAT, KK, SET, PERISTIWA);
    const before = await auditWorkbook(original, 17);
    const after = await auditWorkbook(output, 17);
    expect(after.sheets.map((sheet) => sheet.name)).toEqual(before.sheets.map((sheet) => sheet.name));
    expect(after.visibleSheetCount).toBe(before.visibleSheetCount);
    expect(after.hiddenSheetCount).toBe(before.hiddenSheetCount);
    expect(after.tables).toEqual(before.tables);
    expect(after.charts).toEqual(before.charts);
    expect(after.drawings).toEqual(before.drawings);
    const allowedChanged = new Set(['PETUNJUK', 'LIST', 'DATA UMAT', 'DATA KK', 'BAPTIS', 'DITERIMA MASUK', 'MUTASI', 'PINDAH AGAMA', 'KOMUNI PERTAMA', 'PERKAWINAN GEREJANI', 'PEMBUBARAN', 'PERMINYAKAN SUCI', 'KEMATIAN', 'SEMINARI BIARA', 'REKAP LINGKUNGAN', 'REKAP DETAIL']);
    const beforeZip = await JSZip.loadAsync(original);
    const afterZip = await JSZip.loadAsync(output);
    for (const sheet of before.sheets) {
      const beforeXml = await beforeZip.file(sheet.part)!.async('string');
      const afterXml = await afterZip.file(sheet.part)!.async('string');
      if (!allowedChanged.has(sheet.name)) expect(afterXml, sheet.name).toBe(beforeXml);
      const afterSheet = after.sheets.find((item) => item.name === sheet.name)!;
      expect(afterSheet.formulas, sheet.name + ' formula count').toBe(sheet.formulas);
    }
    expect(after.sheets).toHaveLength(17);
  }, 180_000);

});
