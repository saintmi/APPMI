import { useCallback, useEffect, useState } from 'react';
import DocumentWorkspace from './DocumentWorkspace.tsx';
import type { AplikasiState } from '../../state/store.ts';

type Item = {
  dokumen_id: string; source_path: string; mime_type: string | null;
  file_size_bytes: number | null; kub: string | null; kategori_folder: string | null;
  kategori_terbaca: string | null; status_pipeline: string | null;
  document_status: string; storage_verified: boolean; match_count: number;
  event_proposal_count: number; field_count: number;
};
type Summary = {
  total: number; open: number; approved: number; rejected: number;
  unlinked: number; link_pending: number; storage_unverified: number;
};
const STATUS: Record<string, string> = {
  PENDING: 'Menunggu pemeriksaan', NEEDS_CONFIRMATION: 'Perlu konfirmasi',
  APPROVED: 'Disetujui', REJECTED: 'Ditolak',
};
function size(value: number | null) {
  if (!value || value < 1) return 'Ukuran tidak diketahui';
  return value < 1048576 ? (value / 1024).toFixed(0) + ' KB' : (value / 1048576).toFixed(1) + ' MB';
}
function readSession(key: string, fallback: string) {
  try { return sessionStorage.getItem(key) || fallback; } catch { return fallback; }
}

export default function DocumentCenter({ st, documentId }: { st: AplikasiState; documentId?: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [q, setQ] = useState(() => readSession('appmi.documentCenter.q', ''));
  const [status, setStatus] = useState(() => readSession('appmi.documentCenter.status', 'ALL'));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(() => Number(readSession('appmi.documentCenter.offset', '0')) || 0);
  const [hasMore, setHasMore] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const selectedDocId = documentId || '';

  useEffect(() => {
    try {
      sessionStorage.setItem('appmi.documentCenter.q', q);
      sessionStorage.setItem('appmi.documentCenter.status', status);
      sessionStorage.setItem('appmi.documentCenter.offset', String(offset));
    } catch { /* session storage may be disabled */ }
  }, [q, status, offset]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ q, status, limit: '100', offset: String(offset) });
      const response = await fetch('/api/source-documents?action=center&' + params, { credentials: 'same-origin' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Gagal memuat dokumen.');
      setItems(current => offset === 0 ? (body.items || []) : [...current, ...(body.items || [])]);
      setSummary(body.summary || null);
      setHasMore(Boolean(body.hasMore));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, [q, status, offset]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 250);
    return () => window.clearTimeout(timer);
  }, [load, refreshKey]);

  if (selectedDocId) return <DocumentWorkspace
    dokumenId={selectedDocId} st={st}
    onBack={() => { window.location.hash = '#/document-center'; }}
  />;

  const summaries = summary ? [
    { label: 'Seluruh dokumen', value: summary.total },
    { label: 'Perlu tindakan', value: summary.open },
    { label: 'Belum terhubung', value: summary.unlinked },
    { label: 'Relasi menunggu', value: summary.link_pending },
    { label: 'Storage belum diverifikasi', value: summary.storage_unverified },
    { label: 'Disetujui', value: summary.approved },
  ] : [];

  return <section className="page-card page-card--wide document-center">
    <div className="document-center__intro">
      <div><h2>Ruang kerja dokumen & bukti</h2>
        <p className="muted">Telusuri scan sumber, periksa status penyimpanan, dan buka satu dokumen untuk meninjau relasinya dengan Umat. Prioritaskan dokumen yang belum terhubung atau relasinya belum disahkan; dokumen yang sudah disahkan tidak perlu ditinjau ulang tanpa alasan.</p></div>
      <a className="btn btn--primary" href="#/umat">Tambah scan melalui data Umat</a>
    </div>

    {summary && <section className="document-center__summary" aria-label="Ringkasan registry dokumen">
      {summaries.map(item => <article className="document-center__metric" key={item.label}>
        <span>{item.label}</span><strong className="tabular">{item.value}</strong>
      </article>)}
    </section>}

    <section className="card document-center__filters" aria-label="Pencarian dan filter dokumen">
      <div className="card__body document-center__toolbar">
        <label className="field document-center__search" htmlFor="document-search">
          <span className="field__label">Cari dokumen</span>
          <input className="field__control" id="document-search" type="search" value={q}
            onChange={event => { setQ(event.target.value); setOffset(0); setItems([]); }}
            placeholder="Nama file, ID, KUB, atau kategori…" />
        </label>
        <label className="field document-center__status" htmlFor="document-status">
          <span className="field__label">Status pemeriksaan</span>
          <select className="field__control" id="document-status" value={status}
            onChange={event => { setStatus(event.target.value); setOffset(0); setItems([]); }}>
            <option value="ALL">Semua status</option>
            <option value="PENDING">Menunggu</option>
            <option value="NEEDS_CONFIRMATION">Perlu konfirmasi</option>
            <option value="APPROVED">Disetujui</option>
            <option value="REJECTED">Ditolak</option>
          </select>
        </label>
        <button className="btn btn--secondary document-center__refresh" onClick={() => {
          setItems([]); setOffset(0); setRefreshKey(value => value + 1);
        }} disabled={loading}>Muat ulang</button>
      </div>
    </section>

    <div className="document-center__list-heading">
      <h2>Daftar dokumen</h2>
      <span className="muted">{items.length} ditampilkan{summary ? ` dari ${summary.total} dokumen dalam registry` : ''}</span>
    </div>

    {error && <div role="alert" className="msg-error document-center__error">
      <span>Dokumen gagal dimuat: {error}</span>
      <button className="btn btn--secondary btn--sm" onClick={() => setRefreshKey(value => value + 1)}>Coba lagi</button>
    </div>}
    {loading && items.length === 0 ? <p className="muted" role="status">Memuat daftar dokumen…</p> :
      !loading && !error && items.length === 0 ? <div className="empty-state">
        <h2 className="empty-state__title">Tidak ada dokumen yang cocok</h2>
        <p className="empty-state__body">Ubah kata pencarian atau filter status. Hasil kosong berbeda dari kegagalan memuat data.</p>
      </div> : <div className="document-center__list">
        {items.map(doc => <article className="card document-card" key={doc.dokumen_id}>
          <div className="card__body">
            <div className="document-card__heading">
              <div className="document-card__identity">
                <h3>{doc.source_path.split('/').pop() || doc.source_path}</h3>
                <p className="muted">{doc.kub || 'KUB belum diisi'} · {doc.kategori_folder || 'Folder tanpa kategori'} · {size(doc.file_size_bytes)}</p>
              </div>
              <span className={`status-pill status-pill--${doc.document_status.toLowerCase().replaceAll('_', '-')}`}>
                {STATUS[doc.document_status] || doc.document_status}
              </span>
            </div>
            <div className="document-card__facts">
              <span className={doc.storage_verified ? 'status-text status-text--ok' : 'status-text status-text--warning'}>
                {doc.storage_verified ? 'Scan terverifikasi' : 'Scan belum terverifikasi'}
              </span>
              <span>Jenis: {doc.kategori_terbaca || 'Belum diklasifikasi'}</span>
              <span>{doc.match_count} relasi Umat</span>
              <span>{doc.event_proposal_count} proposal peristiwa</span>
              <span>{doc.field_count} field OCR</span>
            </div>
            <div className="document-card__actions">
              <button className="btn btn--primary" onClick={() => { window.location.hash = '#/document-center/' + encodeURIComponent(doc.dokumen_id); }}>Buka workspace</button>
              <a className="btn btn--secondary" href={'#/document-center/' + encodeURIComponent(doc.dokumen_id)} target="_blank" rel="noopener noreferrer">Buka di tab baru</a>
              {doc.storage_verified
                ? <a className="btn btn--ghost" href={'/api/source-documents?fileId=' + encodeURIComponent(doc.dokumen_id)} target="_blank" rel="noopener noreferrer">Buka scan asli ↗</a>
                : <span className="muted">Preview dikunci sampai storage terverifikasi.</span>}
            </div>
            <details className="document-card__metadata">
              <summary>Detail teknis dokumen</summary>
              <p className="muted mono">ID: {doc.dokumen_id} · Pipeline: {doc.status_pipeline || '—'}</p>
            </details>
          </div>
        </article>)}
      </div>}

    {hasMore && <div className="document-center__pagination">
      <button className="btn btn--secondary" onClick={() => setOffset(value => value + 100)} disabled={loading}>Muat 100 dokumen berikutnya</button>
    </div>}
    <p className="document-center__footnote">Ringkasan mencakup seluruh registry; daftar mengikuti pencarian, status, dan paginasi yang dipilih. Relasi dan status storage merupakan pemeriksaan yang berbeda.</p>
  </section>;
}
