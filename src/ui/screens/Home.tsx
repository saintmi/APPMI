// ============================================================================
// Pusat Kendali — meja kerja satu petugas dengan banyak pekerjaan.
// Semua indikator berasal dari state aplikasi atau ringkasan registry dokumen.
// Draft dan proses latar tidak direkayasa: panel hanya ditambahkan bila tersedia
// sumber resume/job yang dapat dipulihkan dan diverifikasi.
// ============================================================================
import { useEffect, useState } from 'react';
import { useAplikasi, penandaDariState, umatDenganStatus } from '../../state/store.ts';

type DocumentSummary = {
  total: number; open: number; approved: number; rejected: number;
  unlinked: number; link_pending: number; storage_unverified: number;
};
type WorkItem = {
  id: string; title: string; detail: string; count: number;
  href: string; priority: number; action: string;
};

export default function Home() {
  const [documents, setDocuments] = useState<DocumentSummary | null>(null);
  const [documentError, setDocumentError] = useState('');
  const [documentLoading, setDocumentLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setDocumentLoading(true);
    setDocumentError('');
    void fetch('/api/source-documents?action=center&limit=1&offset=0', {
      credentials: 'same-origin', signal: controller.signal,
    }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Ringkasan dokumen tidak tersedia.');
      setDocuments(body.summary || null);
    }).catch(error => {
      if (error instanceof Error && error.name === 'AbortError') return;
      setDocumentError(error instanceof Error ? error.message : String(error));
    }).finally(() => {
      if (!controller.signal.aborted) setDocumentLoading(false);
    });
    return () => controller.abort();
  }, [refreshKey]);

  const st = useAplikasi();
  const umat = umatDenganStatus(st);
  const aktif = umat.filter(person => person.status === 'Aktif').length;
  const tidakAktif = umat.length - aktif;
  const penanda = penandaDariState(st).filter(item => item.aktif);
  const perluDilengkapi = penanda.filter(item => item.jenis === 'Perlu dilengkapi').length;
  const perluKonfirmasi = penanda.filter(item => item.jenis === 'Perlu konfirmasi').length;
  const umatTanpaKK = umat.filter(person => !person.idKK).length;
  const identitasBelumLengkap = umat.filter(person =>
    !person.tanggalLahir || !person.jenisKelamin || !person.KUB || !person.agama
  ).length;
  const kkTanpaAnggota = st.kk.filter(family => !umat.some(person => person.idKK === family.id)).length;

  const workItems: WorkItem[] = [];
  if (perluKonfirmasi > 0) workItems.push({
    id: 'confirm', title: 'Data perlu konfirmasi',
    detail: 'Periksa perbedaan data dan bukti sebelum mengubah data utama.',
    count: perluKonfirmasi, href: '#/penanda/Perlu%20konfirmasi', priority: 1, action: 'Periksa data',
  });
  if (documents?.open) workItems.push({
    id: 'documents', title: 'Dokumen menunggu pemeriksaan',
    detail: 'Periksa dokumen sumber dan tentukan status verifikasinya.',
    count: documents.open, href: '#/ocr-review', priority: 2, action: 'Buka antrean',
  });
  if (documents?.unlinked) workItems.push({
    id: 'unlinked', title: 'Dokumen belum terhubung ke Umat',
    detail: 'Tinjau kandidat relasi di Document Center; jangan menyetujui kecocokan otomatis.',
    count: documents.unlinked, href: '#/document-center', priority: 3, action: 'Tautkan dokumen',
  });
  if (perluDilengkapi > 0) workItems.push({
    id: 'incomplete', title: 'Data Umat perlu dilengkapi',
    detail: 'Lengkapi data berdasarkan sumber bukti yang dapat diperiksa.',
    count: perluDilengkapi, href: '#/penanda/Perlu%20dilengkapi', priority: 4, action: 'Lengkapi data',
  });
  if (documents?.link_pending) workItems.push({
    id: 'links', title: 'Relasi dokumen menunggu pemeriksaan',
    detail: 'Konfirmasi identitas Umat dan perannya pada dokumen.',
    count: documents.link_pending, href: '#/ocr-review', priority: 5, action: 'Review relasi',
  });
  if (documents?.storage_unverified) workItems.push({
    id: 'storage', title: 'Scan belum terverifikasi',
    detail: 'Periksa status penyimpanan private sebelum melakukan review.',
    count: documents.storage_unverified, href: '#/document-center', priority: 6, action: 'Periksa scan',
  });
  workItems.sort((a, b) => a.priority - b.priority);
  const totalIndicators = workItems.reduce((sum, item) => sum + item.count, 0);

  const saveStatus = st.statusSimpan === 'tersimpan' ? 'Tersimpan' :
    st.statusSimpan === 'menyimpan' ? 'Menyimpan perubahan…' :
    st.statusSimpan === 'ada-perubahan' ? 'Ada perubahan belum tersimpan' :
    st.statusSimpan === 'gagal' ? 'Penyimpanan gagal' : 'Belum ada perubahan baru';
  const saveTone = st.statusSimpan === 'gagal' ? 'error' :
    st.statusSimpan === 'ada-perubahan' ? 'pending' : 'ok';

  const metrics = [
    { label: 'Umat terdaftar', value: umat.length, note: 'Data Umat pada sesi aktif' },
    { label: 'Keluarga (KK)', value: st.kk.length, note: 'Data keluarga tercatat' },
    { label: 'Jiwa aktif', value: aktif, note: 'Status Umat = Aktif' },
    { label: 'Peristiwa', value: st.peristiwa.length, note: 'Catatan peristiwa' },
  ];
  const quality = [
    { label: 'Umat tanpa KK', value: umatTanpaKK, href: '#/umat', note: 'Periksa relasi keluarga' },
    { label: 'Identitas inti belum lengkap', value: identitasBelumLengkap, href: '#/penanda/Perlu%20dilengkapi', note: 'Periksa data dan bukti' },
    { label: 'KK tanpa anggota', value: kkTanpaAnggota, href: '#/kk', note: 'Periksa daftar keluarga' },
    { label: 'Dokumen tanpa relasi', value: documents?.unlinked ?? null, href: '#/document-center', note: 'Belum memiliki relasi Umat' },
    { label: 'Relasi menunggu review', value: documents?.link_pending ?? null, href: '#/ocr-review', note: 'Usulan relasi belum disahkan' },
    { label: 'Scan belum terverifikasi', value: documents?.storage_unverified ?? null, href: '#/document-center', note: 'Status penyimpanan private' },
  ];

  return (
    <div className="work-home">
      <section className="work-home__hero" aria-labelledby="work-home-title">
        <div className="work-home__hero-copy">
          <p className="work-home__eyebrow">MEJA KERJA PETUGAS</p>
          <h1 id="work-home-title">Pusat Kendali</h1>
          <p className="work-home__intro">
            Mulai pekerjaan baru, tangani pemeriksaan yang tertunda, dan pantau kondisi data lingkungan.
          </p>
        </div>
        <div className={`work-home__save work-home__save--${saveTone}`} role="status" aria-live="polite">
          <span className="work-home__save-indicator" aria-hidden="true" />
          <span className="work-home__save-copy">
            <strong>{saveStatus}</strong>
            <small>{st.terakhirTersimpan ? `Terakhir disimpan ${new Date(st.terakhirTersimpan).toLocaleString()}` : 'Status penyimpanan sesi'}</small>
            {st.galatSimpan && <small className="text-danger">{st.galatSimpan}</small>}
          </span>
        </div>
      </section>

      <section className="work-home__section" aria-labelledby="work-home-actions">
        <div className="work-home__section-heading">
          <div><h2 id="work-home-actions">Mulai pekerjaan</h2><p className="muted">Akses langsung ke pekerjaan yang paling sering dilakukan.</p></div>
        </div>
        <div className="work-home__quick">
          <a className="work-home__quick-link work-home__quick-link--primary" href="#/umat">
            <span className="work-home__quick-symbol" aria-hidden="true">＋</span>
            <span><strong>Tambah / cari Umat</strong><small>Data individu dan scan pendukung</small></span>
          </a>
          <a className="work-home__quick-link" href="#/document-center">
            <span className="work-home__quick-symbol" aria-hidden="true">▤</span>
            <span><strong>Dokumen & scan</strong><small>Telusuri bukti dan relasinya</small></span>
          </a>
          <a className="work-home__quick-link" href="#/kk">
            <span className="work-home__quick-symbol" aria-hidden="true">⌂</span>
            <span><strong>Data keluarga</strong><small>KK dan anggota keluarga</small></span>
          </a>
          <a className="work-home__quick-link" href="#/peristiwa">
            <span className="work-home__quick-symbol" aria-hidden="true">▦</span>
            <span><strong>Catat peristiwa</strong><small>Sakramen dan perubahan data</small></span>
          </a>
        </div>
        <div className="work-home__secondary-actions">
          <a href="#/rekap">Lihat rekap statistik</a>
          <span aria-hidden="true">·</span>
          <a href="#/ekspor">Ekspor workbook Excel</a>
          <span aria-hidden="true">·</span>
          <a href="#/impor">Impor data</a>
        </div>
      </section>

      <section className="card work-home__queue" aria-labelledby="work-home-queue">
        <div className="card__header work-home__panel-header">
          <div><h2 className="card__title" id="work-home-queue">Pekerjaan yang perlu ditangani</h2>
            <p className="card__subtitle">Antrean ini berasal dari penanda aktif dan ringkasan registry dokumen.</p></div>
          <div className="work-home__queue-total"><strong className="tabular">{totalIndicators}</strong><span>indikator aktif*</span></div>
        </div>
        <div className="card__body">
          {documentError && <div role="alert" className="msg-error work-home__load-error">
            Ringkasan dokumen gagal dimuat: {documentError}
            <button className="btn btn--secondary btn--sm" onClick={() => setRefreshKey(value => value + 1)}>Coba lagi</button>
          </div>}
          {workItems.length > 0 ? <div className="work-home__task-list">
            {workItems.map(item => <article className="work-home__task" key={item.id}>
              <div className="work-home__task-count tabular">{item.count}</div>
              <div className="work-home__task-copy"><h3>{item.title}</h3><p>{item.detail}</p></div>
              <a className="btn btn--secondary" href={item.href}>{item.action}<span aria-hidden="true"> →</span></a>
            </article>)}
          </div> : documentLoading ? <p className="muted" role="status">Memuat indikator dokumen. Penanda lokal tetap diperiksa.</p> :
            documentError ? <p className="muted">Antrean dokumen belum dapat dipastikan karena ringkasan gagal dimuat.</p> :
            <div className="work-home__empty"><strong>Tidak ada tindakan tertunda dari indikator yang tersedia.</strong>
              <p className="muted">Petugas dapat melanjutkan input, pencarian, atau pemeriksaan rutin.</p></div>}
          <p className="work-home__footnote">*Jumlah indikator bukan jumlah record unik; satu dokumen atau Umat dapat muncul pada lebih dari satu kategori.</p>
        </div>
      </section>

      <section className="work-home__section" aria-labelledby="work-home-summary">
        <div className="work-home__section-heading"><div><h2 id="work-home-summary">Ringkasan data</h2><p className="muted">Gambaran singkat data pada sesi aktif.</p></div>
          <span className="work-home__secondary-number">{tidakAktif} Umat nonaktif</span>
        </div>
        <div className="work-home__metrics">
          {metrics.map(metric => <article className="work-home__metric" key={metric.label}>
            <span>{metric.label}</span><strong className="tabular">{metric.value}</strong><small>{metric.note}</small>
          </article>)}
        </div>
      </section>

      <section className="work-home__section" aria-labelledby="work-home-quality">
        <div className="work-home__section-heading"><div><h2 id="work-home-quality">Kualitas data & bukti</h2><p className="muted">Indikator untuk menemukan data yang perlu diperiksa lebih lanjut.</p></div></div>
        <div className="work-home__quality-grid">
          {quality.map(item => <a className="work-home__quality-item" href={item.href} key={item.label}>
            <span>{item.label}</span><strong className="tabular">{item.value === null ? (documentLoading ? '…' : '—') : item.value}</strong><small>{item.note}</small>
          </a>)}
        </div>
        {documentError && <p className="muted work-home__quality-note">Angka terkait dokumen tidak tersedia karena ringkasan registry gagal dimuat.</p>}
        <div className="work-home__secondary-actions">
          <a href="#/ocr-review">Pemeriksaan OCR</a><span aria-hidden="true">·</span>
          <a href="#/rekonsiliasi">Rekonsiliasi konflik</a><span aria-hidden="true">·</span>
          <a href="#/duplikat">Pemeriksaan duplikat</a>
        </div>
        <p className="muted work-home__quality-note">Hasil OCR dan impor adalah usulan. Data canonical hanya berubah melalui tindakan petugas yang eksplisit.</p>
      </section>

      <section className="card work-home__activity" aria-labelledby="work-home-activity">
        <div className="card__header work-home__panel-header"><div><h2 className="card__title" id="work-home-activity">Aktivitas terakhir</h2><p className="card__subtitle">Riwayat perubahan terbaru pada sesi ini.</p></div><a href="#/perubahan">Lihat seluruh riwayat →</a></div>
        <div className="card__body">
          {st.audit.length ? <ol className="work-home__activity-list">
            {[...st.audit].reverse().slice(0, 8).map(entry => <li key={entry.id}>
              <time dateTime={entry.waktu}>{new Date(entry.waktu).toLocaleString()}</time>
              <span><strong>{entry.aksi}</strong> · {entry.entitas}</span>
              <span className="mono muted">{entry.idEntitas}</span>
            </li>)}
          </ol> : <p className="muted">Belum ada perubahan tercatat pada sesi ini.</p>}
        </div>
      </section>
    </div>
  );
}
