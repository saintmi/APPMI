// ============================================================================
// Layar Beranda — ringkasan jiwa, KK, penanda (Fase 4)
// ============================================================================

import { useAplikasi, penandaDariState, umatDenganStatus } from '../../state/store.ts';
import { useEffect, useState } from 'react';

type DocumentSummary = { total:number; open:number; approved:number; rejected:number; unlinked:number; link_pending:number; storage_unverified:number };

export default function Home() {
  const [documents,setDocuments] = useState<DocumentSummary | null>(null);
  const [documentError,setDocumentError] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch('/api/source-documents?action=center&limit=1&offset=0',{credentials:'same-origin'})
        .then(async response => { const body=await response.json(); if(!response.ok) throw new Error(body.error || 'Ringkasan dokumen tidak tersedia.'); setDocuments(body.summary || null); })
        .catch(error => setDocumentError(error instanceof Error ? error.message : String(error)));
    },0);
    return () => window.clearTimeout(timer);
  },[]);
  const st = useAplikasi();
  const umat = umatDenganStatus(st);
  const kk = st.kk;
  const peristiwa = st.peristiwa;
  const penanda = penandaDariState(st);
  const aktif = umat.filter((u) => u.status === 'Aktif').length;
  const tidakAktif = umat.length - aktif;
  const perluDilengkapi = penanda.filter((p) => p.jenis === 'Perlu dilengkapi' && p.aktif).length;
  const perluKonfirmasi = penanda.filter((p) => p.jenis === 'Perlu konfirmasi' && p.aktif).length;

  const kartu = (judul: string, nilai: string, keterangan: string) => (
    <div className="stat">
      <div className="stat__label">{judul}</div>
      <div className="stat__value tabular">{nilai}</div>
      <div className="stat__note">{keterangan}</div>
    </div>
  );

  return (
    <div className="page-card">
      <div className="summary-grid">
        {kartu('Umat', String(umat.length), 'Data umat tersimpan')}
        {kartu('Keluarga (KK)', String(kk.length), 'KK tercatat')}
        {kartu('Jiwa Aktif', String(aktif), 'Status = Aktif')}
        {kartu('Non Aktif', String(tidakAktif), 'Meninggal / pindah')}
        {kartu('Peristiwa', String(peristiwa.length), 'Catatan peristiwa')}
        {kartu('Perlu Dilengkapi', String(perluDilengkapi), 'Kolom penting kosong')}
        {kartu('Perlu Konfirmasi', String(perluKonfirmasi), 'Data saling berselisih')}
      </div>


      <div className="card" style={{ marginTop: 16 }}>
        <div className="card__header">
          <div className="card__title">Kualitas Data & Bukti Dokumen</div>
        </div>
        <div className="card__body">
          <div className="summary-grid">
            {kartu('Umat tanpa KK', String(umat.filter(u => !u.idKK).length), 'Periksa relasi keluarga')}
            {kartu('Umat belum lengkap', String(umat.filter(u => !u.tanggalLahir || !u.jenisKelamin || !u.KUB || !u.agama).length), 'Identitas inti masih kosong')}
            {kartu('KK tanpa anggota', String(kk.filter(k => !umat.some(u => u.idKK === k.id)).length), 'Periksa daftar keluarga')}
            {kartu('Dokumen tanpa relasi', documents ? String(documents.unlinked) : '—', 'Belum memiliki usulan pengaitan Umat')}
            {kartu('Relasi menunggu review', documents ? String(documents.link_pending) : '—', 'Usulan Umat belum disahkan petugas')}
            {kartu('Scan belum terverifikasi', documents ? String(documents.storage_unverified) : '—', 'Periksa integritas penyimpanan')}
            {kartu('Antrean review dokumen', documents ? String(documents.open) : '—', 'Menunggu pemeriksaan atau konfirmasi')}
          </div>
          {documentError && <p role="status" className="msg-info">{documentError}</p>}
          <div className="cluster" style={{ marginTop: 12 }}>
            <a className="btn btn--secondary" href="#/document-center">Buka Document Center</a>
            <a className="btn btn--secondary" href="#/ocr-review">Buka antrean pemeriksaan</a>
            <a className="btn btn--secondary" href="#/rekonsiliasi">Buka rekonsiliasi konflik</a>
          </div>
          <p className="muted">Angka ini adalah indikator kelengkapan dan antrean, bukan keputusan otomatis. Verifikasi perubahan data melalui scan sumber dan pemeriksaan petugas.</p>
        </div>
      </div>

      <div className="card">
        <div className="card__header">
          <div className="card__title">Perubahan Terkini</div>
        </div>
        <div className="card__body">
          <div className="table-wrap--scroll-y">
            <ul className="warning-list">
              {[...st.audit].reverse().slice(0, 10).map((e) => (
                <li key={e.id} className="warning-list__item">
                  <span className="muted tabular" style={{ fontSize: '0.75rem', marginRight: 8 }}>
                    {new Date(e.waktu).toLocaleString()}
                  </span>
                  <span className="muted">{e.aksi}</span>
                  <span className="muted">{e.entitas}</span>
                  <span className="mono muted" style={{ marginLeft: 6 }}>{e.idEntitas}</span>
                </li>
              ))}
              {st.audit.length === 0 && (
                <li className="warning-list__item" style={{ color: 'var(--color-text-subtle)', textAlign: 'center' }}>
                  Belum ada perubahan.
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
