// ============================================================================
// Beranda / Pusat Kendali — antrean tindakan nyata untuk satu petugas.
// Angka dan item diturunkan dari state lokal serta ringkasan API dokumen.
// ============================================================================

import { useAplikasi, penandaDariState, umatDenganStatus } from '../../state/store.ts';
import { useEffect, useMemo, useState } from 'react';

type DocumentSummary = { total:number; open:number; approved:number; rejected:number; unlinked:number; link_pending:number; storage_unverified:number };

type WorkItem = {
  id: string;
  title: string;
  detail: string;
  count: number;
  href: string;
  priority: number;
  action: string;
};

export default function Home() {
  const [documents,setDocuments] = useState<DocumentSummary | null>(null);
  const [documentError,setDocumentError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/source-documents?action=center&limit=1&offset=0',{credentials:'same-origin',signal:controller.signal})
      .then(async response => {
        const body=await response.json();
        if(!response.ok) throw new Error(body.error || 'Ringkasan dokumen tidak tersedia.');
        setDocuments(body.summary || null);
      })
      .catch(error => {
        if (error instanceof Error && error.name === 'AbortError') return;
        setDocumentError(error instanceof Error ? error.message : String(error));
      });
    return () => controller.abort();
  },[]);

  const st = useAplikasi();
  const umat = umatDenganStatus(st);
  const kk = st.kk;
  const peristiwa = st.peristiwa;
  const penanda = penandaDariState(st).filter(p => p.aktif);
  const aktif = umat.filter((u) => u.status === 'Aktif').length;
  const tidakAktif = umat.length - aktif;
  const perluDilengkapi = penanda.filter((p) => p.jenis === 'Perlu dilengkapi').length;
  const perluKonfirmasi = penanda.filter((p) => p.jenis === 'Perlu konfirmasi').length;

  const workItems = useMemo<WorkItem[]>(() => {
    const items: WorkItem[] = [];
    if (perluKonfirmasi) items.push({id:'confirm',title:'Data perlu konfirmasi',detail:'Periksa perbedaan data sebelum mengubah data utama.',count:perluKonfirmasi,href:'#/penanda/Perlu%20konfirmasi',priority:1,action:'Periksa data'});
    if (documents?.open) items.push({id:'documents',title:'Dokumen menunggu pemeriksaan',detail:'Buka sumber dokumen dan tentukan status verifikasinya.',count:documents.open,href:'#/document-center',priority:2,action:'Buka dokumen'});
    if (documents?.unlinked) items.push({id:'unlinked',title:'Dokumen belum terhubung ke Umat',detail:'Periksa kandidat relasi; jangan menyetujui kecocokan otomatis.',count:documents.unlinked,href:'#/document-center',priority:3,action:'Tautkan dokumen'});
    if (perluDilengkapi) items.push({id:'incomplete',title:'Data Umat perlu dilengkapi',detail:'Lengkapi kolom penting berdasarkan bukti yang tersedia.',count:perluDilengkapi,href:'#/penanda/Perlu%20dilengkapi',priority:4,action:'Lengkapi data'});
    if (documents?.link_pending) items.push({id:'links',title:'Relasi dokumen menunggu review',detail:'Konfirmasi peran dan identitas Umat yang terkait.',count:documents.link_pending,href:'#/document-center',priority:5,action:'Review relasi'});
    if (documents?.storage_unverified) items.push({id:'storage',title:'Scan belum terverifikasi di penyimpanan',detail:'Periksa status penyimpanan dan lakukan retry bila tersedia.',count:documents.storage_unverified,href:'#/document-center',priority:6,action:'Periksa scan'});
    return items.sort((a,b)=>a.priority-b.priority);
  },[documents,perluKonfirmasi,perluDilengkapi]);

  const totalActionable = workItems.reduce((sum,item)=>sum+item.count,0);
  const statusSimpan = st.statusSimpan === 'tersimpan' ? 'Perubahan lokal tersimpan' :
    st.statusSimpan === 'menyimpan' ? 'Menyimpan perubahan…' :
    st.statusSimpan === 'ada-perubahan' ? 'Ada perubahan belum tersimpan' :
    st.statusSimpan === 'gagal' ? 'Penyimpanan gagal' : 'Status penyimpanan belum berubah';
  const kartu = (judul: string, nilai: string, keterangan: string) => (
    <div className="stat">
      <div className="stat__label">{judul}</div>
      <div className="stat__value tabular">{nilai}</div>
      <div className="stat__note">{keterangan}</div>
    </div>
  );

  return (
    <div className="work-home">
      <section className="work-home__welcome">
        <div>
          <p className="work-home__eyebrow">PUSAT KENDALI PETUGAS</p>
          <h2 className="work-home__title">Pekerjaan yang perlu ditangani</h2>
          <p className="muted">Satu tempat untuk melanjutkan input, pemeriksaan dokumen, koreksi, dan pelaporan.</p>
        </div>
        <div className="work-home__status" role="status">
          <span className={st.statusSimpan === 'gagal' ? 'work-home__status-dot work-home__status-dot--error' : 'work-home__status-dot'} />
          <span>{statusSimpan}</span>
          {st.terakhirTersimpan && <small>Terakhir: {new Date(st.terakhirTersimpan).toLocaleTimeString()}</small>}
          {st.galatSimpan && <small className="text-danger">{st.galatSimpan}</small>}
        </div>
      </section>

      <section className="work-home__quick" aria-label="Aksi cepat">
        <a className="work-home__quick-link work-home__quick-link--primary" href="#/umat">+ Data Umat</a>
        <a className="work-home__quick-link" href="#/kk">Data Keluarga</a>
        <a className="work-home__quick-link" href="#/document-center">Tambah / cari dokumen</a>
        <a className="work-home__quick-link" href="#/peristiwa">Catat peristiwa</a>
        <a className="work-home__quick-link" href="#/ekspor">Ekspor laporan</a>
      </section>

      <section className="work-home__queue card">
        <div className="card__header">
          <div>
            <h3 className="card__title">Antrean tindakan</h3>
            <p className="muted">Daftar ini berasal dari penanda aktif dan ringkasan dokumen yang tersedia.</p>
          </div>
          <span className="work-home__queue-total tabular">{totalActionable} <small>indikator</small></span>
        </div>
        <div className="card__body">
          {documentError && <p role="status" className="msg-warn">Ringkasan dokumen tidak dapat dimuat: {documentError}</p>}
          {!documents && !documentError && <p className="muted">Memuat antrean dokumen… Data Umat dan penanda lokal tetap tersedia.</p>}
          {workItems.length > 0 ? (
            <div className="work-home__task-list">
              {workItems.map(item => (
                <article className="work-home__task" key={item.id}>
                  <div className="work-home__task-count tabular">{item.count}</div>
                  <div className="work-home__task-copy">
                    <h4>{item.title}</h4>
                    <p>{item.detail}</p>
                  </div>
                  <a className="btn btn--secondary btn--sm" href={item.href}>{item.action}</a>
                </article>
              ))}
            </div>
          ) : documents ? (
            <div className="work-home__empty">
              <strong>Tidak ada tindakan tertunda dari indikator yang tersedia.</strong>
              <p className="muted">Petugas dapat melanjutkan input data, pencarian, atau pemeriksaan rutin.</p>
            </div>
          ) : null}
        </div>
      </section>

      <section className="card">
        <div className="card__header"><h3 className="card__title">Ringkasan data lingkungan</h3></div>
        <div className="card__body">
          <div className="summary-grid">
            {kartu('Umat', String(umat.length), 'Data umat tersimpan')}
            {kartu('Keluarga (KK)', String(kk.length), 'KK tercatat')}
            {kartu('Jiwa Aktif', String(aktif), 'Status = Aktif')}
            {kartu('Nonaktif', String(tidakAktif), 'Meninggal / pindah')}
            {kartu('Peristiwa', String(peristiwa.length), 'Catatan peristiwa')}
            {kartu('Perlu dilengkapi', String(perluDilengkapi), 'Penanda aktif')}
            {kartu('Perlu konfirmasi', String(perluKonfirmasi), 'Penanda aktif')}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card__header"><h3 className="card__title">Kualitas data & bukti dokumen</h3></div>
        <div className="card__body">
          <div className="summary-grid">
            {kartu('Umat tanpa KK', String(umat.filter(u => !u.idKK).length), 'Periksa relasi keluarga')}
            {kartu('Identitas inti belum lengkap', String(umat.filter(u => !u.tanggalLahir || !u.jenisKelamin || !u.KUB || !u.agama).length), 'Periksa sumber bukti')}
            {kartu('KK tanpa anggota', String(kk.filter(k => !umat.some(u => u.idKK === k.id)).length), 'Periksa daftar keluarga')}
            {kartu('Dokumen tanpa relasi', documents ? String(documents.unlinked) : '—', 'Belum memiliki relasi Umat')}
            {kartu('Relasi menunggu review', documents ? String(documents.link_pending) : '—', 'Usulan relasi belum disahkan')}
            {kartu('Scan belum terverifikasi', documents ? String(documents.storage_unverified) : '—', 'Status penyimpanan')}
            {kartu('Antrean review dokumen', documents ? String(documents.open) : '—', 'Menunggu pemeriksaan')}
          </div>
          <div className="cluster" style={{marginTop:12}}>
            <a className="btn btn--secondary" href="#/document-center">Document Center</a>
            <a className="btn btn--secondary" href="#/ocr-review">Pemeriksaan OCR</a>
            <a className="btn btn--secondary" href="#/rekonsiliasi">Rekonsiliasi konflik</a>
          </div>
          <p className="muted">OCR dan hasil impor adalah usulan. Perubahan pada data utama tetap memerlukan pemeriksaan petugas.</p>
        </div>
      </section>

      <section className="card">
        <div className="card__header"><h3 className="card__title">Aktivitas terakhir</h3><a href="#/perubahan">Lihat riwayat</a></div>
        <div className="card__body">
          <ul className="warning-list">
            {[...st.audit].reverse().slice(0,8).map(e => (
              <li key={e.id} className="warning-list__item">
                <span className="muted tabular">{new Date(e.waktu).toLocaleString()}</span>
                <span>{e.aksi} · {e.entitas}</span>
                <span className="mono muted">{e.idEntitas}</span>
              </li>
            ))}
            {st.audit.length === 0 && <li className="warning-list__item muted">Belum ada perubahan tercatat.</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
