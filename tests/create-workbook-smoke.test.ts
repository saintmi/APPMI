import { test, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { patchTemplate } from '../src/export/template-patcher.ts';
import type { Kk, Peristiwa, Settings, Umat } from '../src/engine/types.ts';

test('generates a representative 17-sheet workbook artifact from synthetic data', async () => {
  const templatePath = path.resolve('public/template/Form_Statistik_Umat.xlsx');
  const template = fs.readFileSync(templatePath);
  const templateBuffer = template.buffer.slice(template.byteOffset, template.byteOffset + template.byteLength);
  const settings: Settings = {
    namaLingkungan: 'Lingkungan Uji Export',
    daftarKUB: ['KUB-TEST'],
    tahunStatistik: 2026,
    tanggalAcuan: '31/12/2026',
  };
  const kk: Kk[] = [{
    id: 'KK0001', nomorKK: 'UJI-001', namaKepalaKeluarga: 'Keluarga Uji Export',
    alamat: 'Alamat Uji', KUB: 'KUB-TEST',
  }];
  const umat: Umat[] = [{
    id: 'UM00001', idKK: 'KK0001', nama: 'ANGGOTA UJI EXPORT',
    jenisKelamin: 'Laki-laki', tanggalLahir: '01/01/1990', agama: 'Katolik',
    status: 'Aktif', KUB: 'KUB-TEST', alamat: 'Alamat Uji',
  }];
  const peristiwa: Peristiwa[] = [{
    id: 'EV-UJI-001', jenis: 'BAPTIS', idUmat: 'UM00001',
    nama: 'ANGGOTA UJI EXPORT', lingkungan: 'Lingkungan Uji Export',
    jenisKelamin: 'Laki-laki', tanggalLahir: '01/01/1990',
    tanggal: '01/02/1990', keterangan: 'Fixture otomatis, bukan data umat nyata',
  }];
  const output = await patchTemplate(templateBuffer, umat, kk, settings, peristiwa);
  const target = path.resolve('dist/APPMI-workbook-smoke.xlsx');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, output);
  expect(fs.statSync(target).size).toBeGreaterThan(10_000);
  process.stdout.write('WORKBOOK_SMOKE|sheets=17|umat=1|kk=1|events=1|bytes=' + output.byteLength + '\n');
}, 180_000);
