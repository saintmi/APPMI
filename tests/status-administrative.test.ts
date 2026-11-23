import { describe, expect, it } from 'vitest';
import { statusEfektifUmat } from '../src/engine/status.ts';
import type { Umat } from '../src/engine/types.ts';
import { computeRekap, computeRekapByKUB } from '../src/engine/rekap.ts';

const umat = (status: string, admin?: Umat['statusAdministratif']): Umat => ({
  id:'U-1',idKK:'',nama:'Test',jenisKelamin:'Laki-laki',tanggalLahir:'01/01/1990',
  agama:'Katolik',status,KUB:'KUB 1',alamat:'',lampiran:[],statusAdministratif:admin,
});
describe('status administratif dan status hasil peristiwa',()=>{
  it('keeps event-derived status when no administrative decision exists',()=>{
    expect(statusEfektifUmat(umat('Aktif'))).toBe('Aktif');
  });
  it('marks an otherwise active person Nonaktif after an administrative decision',()=>{
    expect(statusEfektifUmat(umat('Aktif',{status:'NONAKTIF',kategoriAlasan:'LAINNYA',alasan:'Pindah',tanggalEfektif:'2026-11-23',updatedBy:'admin',updatedAt:'2026-11-23T00:00:00Z'}))).toBe('Nonaktif');
  });
  it('does not hide a final event status behind an administrative decision',()=>{
    expect(statusEfektifUmat(umat('Meninggal',{status:'NONAKTIF',kategoriAlasan:'LAINNYA',alasan:'Catatan',tanggalEfektif:'2026-11-23',updatedBy:'admin',updatedAt:'2026-11-23T00:00:00Z'}))).toBe('Meninggal');
  });
  it('excludes administratively inactive people from active rekap totals',()=>{
    const person=umat('Aktif',{status:'NONAKTIF',tanggalEfektif:'2026-11-23'});
    expect(computeRekap([person],[],{tanggalAcuan:'31/12/2026'}).find(x=>x.label==='Total Jiwa Aktif')?.nilai).toBe(0);
    expect(computeRekapByKUB([person],[],{tanggalAcuan:'31/12/2026'})).toEqual([]);
  });
});
