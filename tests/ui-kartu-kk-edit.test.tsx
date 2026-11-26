// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { useAplikasi } from '../src/state/store.ts';
import type { Snapshot } from '../src/state/store.ts';

const persistence = vi.hoisted(() => ({ save: vi.fn(async()=>undefined) }));
vi.mock('../src/db/database.ts', () => ({ db: { formDrafts: { get: vi.fn(async () => undefined), put: vi.fn(async () => undefined), delete: vi.fn(async () => undefined) } } }));
vi.mock('../src/state/autoSave.ts',()=>({persistensiAktif:()=>({simpan:persistence.save})}));

import KartuKK from '../src/ui/screens/KartuKK.tsx';

const snapshot:Snapshot={
 settings:{namaLingkungan:'Test',daftarKUB:['KUB 1','KUB 2'],tahunStatistik:2026,tanggalAcuan:'31/12/2026'},
 umat:[],kk:[{id:'KK-1',nomorKK:'001',namaKepalaKeluarga:'Maria',alamat:'Jalan Lama',KUB:'KUB 1',rtRw:'01/02',kodePos:'70000',desaKelurahan:'Desa Lama',kecamatan:'Kecamatan Lama',kabupatenKota:'Kota Lama',provinsi:'Kalimantan Selatan',tanggalDikeluarkan:'01/01/2020',lampiran:[]}],
 peristiwa:[],riwayat:[],audit:[],penanda:[],keputusanDuplikat:[],indeksUndo:0,
};
describe('KartuKK family-level editor',()=>{
 beforeEach(()=>{useAplikasi.getState().muatDariSnapshot(snapshot);persistence.save.mockClear();});
 afterEach(()=>{cleanup();});
 it('edits all family-owned address and registry fields independently of member profiles',async()=>{
  render(<KartuKK id="KK-1"/>);
  fireEvent.click(screen.getByRole('button',{name:'Edit Data KK'}));
  fireEvent.change(screen.getByLabelText('RT/RW'),{target:{value:'03/04'}});
  fireEvent.change(screen.getByLabelText('Kode Pos'),{target:{value:'70111'}});
  fireEvent.change(screen.getByLabelText('Desa/Kelurahan'),{target:{value:'Desa Baru'}});
  fireEvent.change(screen.getByLabelText('Kecamatan'),{target:{value:'Kecamatan Baru'}});
  fireEvent.change(screen.getByLabelText('Kabupaten/Kota'),{target:{value:'Banjarmasin'}});
  fireEvent.change(screen.getByLabelText('Provinsi'),{target:{value:'Kalimantan Selatan'}});
  fireEvent.change(screen.getByLabelText('Tanggal Dikeluarkan'),{target:{value:'02/02/2026'}});
  fireEvent.change(screen.getByLabelText('Basis/Stasi'),{target:{value:'Stasi Baru'}});
  fireEvent.change(screen.getByLabelText('Telp/HP'),{target:{value:'08123456789'}});
  fireEvent.change(screen.getByLabelText('Email'),{target:{value:'keluarga@example.test'}});
  fireEvent.change(screen.getByLabelText('Status Perkawinan'),{target:{value:'Keduanya Katolik'}});
  fireEvent.change(screen.getByLabelText('Tanggal Input'),{target:{value:'03/03/2026'}});
  fireEvent.change(screen.getByLabelText('Keterangan'),{target:{value:'Sudah diverifikasi'}});
  fireEvent.click(screen.getByRole('button',{name:'Simpan'}));
  await waitFor(()=>expect(useAplikasi.getState().kk[0].rtRw).toBe('03/04'));
  expect(useAplikasi.getState().kk[0]).toEqual(expect.objectContaining({
   kodePos:'70111',desaKelurahan:'Desa Baru',kecamatan:'Kecamatan Baru',
   kabupatenKota:'Banjarmasin',provinsi:'Kalimantan Selatan',tanggalDikeluarkan:'02/02/2026',basisStasi:'Stasi Baru',telp:'08123456789',email:'keluarga@example.test',statusPerkawinan:'Keduanya Katolik',tanggalInput:'03/03/2026',keterangan:'Sudah diverifikasi',
  }));
  expect(persistence.save).toHaveBeenCalledTimes(1);
 });
 it('rejects a duplicate family-card number without changing the selected family',async()=>{
  const state=useAplikasi.getState();
  state.tambahKk({id:'',nomorKK:'002',namaKepalaKeluarga:'Petrus',alamat:'Jalan Lain',KUB:'KUB 2',lampiran:[]});
  render(<KartuKK id="KK-1"/>);
  fireEvent.click(screen.getByRole('button',{name:'Edit Data KK'}));
  fireEvent.change(screen.getByLabelText(/Nomor KK/),{target:{value:'002'}});
  fireEvent.click(screen.getByRole('button',{name:'Simpan'}));
  expect(useAplikasi.getState().kk.find(k=>k.id==='KK-1')?.nomorKK).toBe('001');
  expect(persistence.save).not.toHaveBeenCalled();
 });
});
