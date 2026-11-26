import { useCallback, useEffect, useState } from 'react';
import type { AplikasiState } from '../../state/store.ts';

type ReviewField = { id: string; field_key: string; confidence_percent: number | null; review_status: string; normalized_value: string | null };
type ReviewMatch = { id: string; peran: string; status_review: string; dasar_pencocokan: string; id_umat: string };
type ReviewProposal = { id: string; jenis_peristiwa: string; tanggal: string | null; status_review: string; id_umat: string; id_umat_pasangan: string | null };
type QueueCursor = { createdAt: string; id: string };
type OcrRun = { ocr_status: string; mean_confidence: number | null; char_count: number; raw_text: string | null; duplicate_of_dokumen_id: string | null; engine: string; processed_at: string };
type Item = {
  dokumen_id: string; source_path: string; mime_type: string | null; file_size_bytes: number | null; kub: string; kategori_folder: string;
  kategori_terbaca: string | null; status_pipeline: string; document_status: string; storage_verified: boolean;
  notes: string | null; fields: ReviewField[]; matches: ReviewMatch[]; proposals: ReviewProposal[]; ocr_run: OcrRun | null;
};

export default function OcrNeedsReview({ st }: { st: AplikasiState }) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('OPEN');
  const [nextCursor, setNextCursor] = useState<QueueCursor | null>(null);
  const [fieldTargets, setFieldTargets] = useState<Record<string, string>>({});
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setItems([]);
    setNextCursor(null);
    try {
      const params = new URLSearchParams({ status: filter, limit: '100' });
      const response = await fetch(`/api/ocr-review?${params.toString()}`, { credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat antrean.');
      setItems(data.items || []);
      setNextCursor(data.nextCursor || null);
      setMessage('');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); return false; }
    finally { setLoading(false); }
  }, [filter]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        status: filter, limit: '100',
        beforeCreatedAt: nextCursor.createdAt, beforeId: nextCursor.id,
      });
      const response = await fetch(`/api/ocr-review?${params.toString()}`, { credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat halaman berikutnya.');
      setItems(current => [...current, ...(data.items || [])]);
      setNextCursor(data.nextCursor || null);
      setMessage('');
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); }
    finally { setLoadingMore(false); }
  };

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  const act = async (type: string, id: string, action: string, extra: Record<string, unknown> = {}) => {
    const key = type + ':' + id;
    setBusy(key); setMessage('');
    try {
      const response = await fetch('/api/ocr-review', {
        method: 'PATCH', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': crypto.randomUUID() },
        body: JSON.stringify({ type, id, action, ...extra }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Perubahan gagal.');
      const successMessage = data.conflict
        ? 'Konflik terdeteksi. Nilai canonical dipertahankan; proposal dipindahkan ke Perlu Konfirmasi.'
        : data.canonicalChanged
          ? 'Disetujui dan diterapkan hanya pada field canonical yang sebelumnya kosong.'
          : 'Review tersimpan.';
      const reloaded = await load();
      if (reloaded) setMessage(successMessage);
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(''); }
  };

  const patchLocal = (docId: string, kind: 'fields'|'matches'|'proposals', id: string, key: string, value: string) => {
    const updateRows = <T extends { id: string }>(rows: T[]): T[] =>
      rows.map(row => row.id === id ? ({ ...row, [key]: value } as T) : row);
    setItems(current => current.map(doc => {
      if (doc.dokumen_id !== docId) return doc;
      if (kind === 'fields') return { ...doc, fields: updateRows(doc.fields) };
      if (kind === 'matches') return { ...doc, matches: updateRows(doc.matches) };
      return { ...doc, proposals: updateRows(doc.proposals) };
    }));
  };

  return <section className="page-card page-card--wide">
    <p className="lead">Antrean ini hanya memuat dokumen yang belum disahkan atau masih memiliki relasi yang belum pasti. Dokumen yang sudah dipetakan dari sumber verifikasi dan lolos pemeriksaan penyimpanan tidak diminta untuk ditinjau ulang. Untuk kandidat yang belum pasti, periksa hanya hubungan dokumen–Umat yang perlu dikonfirmasi; OCR tetap merupakan usulan dan tidak menimpa data canonical.</p>
    <div className="cluster">
      <label htmlFor="ocr-filter">Status antrean</label>
      <select id="ocr-filter" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="OPEN">Terbuka</option><option value="ALL">Semua</option>
        <option value="PENDING">Menunggu</option><option value="NEEDS_CONFIRMATION">Perlu Konfirmasi</option>
        <option value="APPROVED">Disetujui</option><option value="REJECTED">Ditolak</option>
      </select>
      <button className="btn btn--secondary" onClick={() => void load()} disabled={loading}>Muat ulang</button>
    </div>
    {message && <p role="status" className="msg-info">{message}</p>}
    {loading ? <p>Memuat antrean…</p> : items.length === 0 ? <div className="empty-state"><h2 className="empty-state__title">Tidak ada dokumen pada filter ini</h2></div> :
      items.map(doc => <article className="card" key={doc.dokumen_id}>
        <div className="card__header">
          <div className="card__title">{doc.source_path}</div>
          <div className="card__subtitle">{doc.kub} · Folder: {doc.kategori_folder} · Terbaca: {doc.kategori_terbaca || 'Belum diklasifikasi'} · {doc.status_pipeline}</div>
        </div>
        <div className="card__body">
          <div className="cluster" style={{ alignItems: 'center', marginBottom: 12 }}>
            <b>Status pemeriksaan dokumen: {doc.document_status}</b>
            {!doc.storage_verified && <p role="status" className="msg-info">Scan asli belum terverifikasi di penyimpanan private. Persetujuan, penolakan, koreksi field, dan pengaitan dikunci sampai file asli tersimpan dan checksum terverifikasi.</p>}
            <button className="btn btn--primary" disabled={!!busy || doc.document_status === 'APPROVED' || !doc.storage_verified} onClick={() => void act('DOCUMENT', doc.dokumen_id, 'APPROVE', { note: 'Dokumen diperiksa manual; tidak ada hasil OCR yang disetujui.' })}>Setujui pemeriksaan manual</button>
            <button className="btn btn--ghost" disabled={!!busy || doc.document_status === 'NEEDS_CONFIRMATION'} onClick={() => void act('DOCUMENT', doc.dokumen_id, 'NEEDS_CONFIRMATION', { note: 'Dokumen memerlukan konfirmasi manual.' })}>Perlu konfirmasi</button>
            <button className="btn btn--danger" disabled={!!busy || doc.document_status === 'REJECTED' || !doc.storage_verified} onClick={() => void act('DOCUMENT', doc.dokumen_id, 'REJECT', { note: 'Dokumen ditolak setelah pemeriksaan manual.' })}>Tolak dokumen</button>
          </div>
          <details className="card" style={{ marginBottom: 16 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600, padding: 8 }}>Lihat scan dokumen asli untuk verifikasi manual</summary>
            <div className="card__body">
              {!doc.storage_verified ? (
                <p role="status" className="msg-info">Scan asli belum tersedia untuk pratinjau karena penyimpanan private belum terverifikasi.</p>
              ) : doc.mime_type?.startsWith('image/') ? (
                <img
                  src={`/api/source-documents?fileId=${encodeURIComponent(doc.dokumen_id)}`}
                  alt={`Scan asli ${doc.source_path.split('/').pop()}`}
                  loading="lazy"
                  style={{ display: 'block', maxWidth: '100%', maxHeight: 680, objectFit: 'contain', margin: '0 auto', border: '1px solid var(--color-border)', borderRadius: 8 }}
                />
              ) : doc.mime_type === 'application/pdf' ? (
                <iframe
                  title={`Scan asli ${doc.source_path.split('/').pop()}`}
                  src={`/api/source-documents?fileId=${encodeURIComponent(doc.dokumen_id)}`}
                  style={{ width: '100%', height: 680, border: '1px solid var(--color-border)', borderRadius: 8 }}
                />
              ) : (
                <a className="btn btn--secondary" href={`/api/source-documents?fileId=${encodeURIComponent(doc.dokumen_id)}`} target="_blank" rel="noopener noreferrer">Buka file scan asli</a>
              )}
              <p className="muted">Berkas sumber hanya ditampilkan kepada petugas yang sudah login. Periksa nama, tanggal, dan isi dokumen sebelum menyetujui hasil OCR.</p>
            </div>
          </details>
          <details className="card" style={{ marginBottom: 16 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600, padding: 8 }}>Lihat hasil OCR mentah (Tesseract)</summary>
            {doc.ocr_run ? <>
              <p className="muted">Status: {doc.ocr_run.ocr_status} · Confidence: {doc.ocr_run.mean_confidence ?? '—'}% · Karakter: {doc.ocr_run.char_count} · Engine: {doc.ocr_run.engine}</p>
              {doc.ocr_run.duplicate_of_dokumen_id && <p className="muted">Konten identik; teks OCR dirujuk dari dokumen {doc.ocr_run.duplicate_of_dokumen_id}.</p>}
              {doc.ocr_run.raw_text?.trim() ? (
                <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 420, overflow: 'auto', padding: 12, border: '1px solid var(--color-border)', borderRadius: 8 }}>{doc.ocr_run.raw_text}</pre>
              ) : <p role="status" className="msg-info">Hasil OCR kosong. Dokumen wajib diperiksa dari scan asli.</p>}
              <p className="muted">Teks ini adalah hasil mesin dan belum diverifikasi. Jangan menyetujui atau mengubah data canonical hanya berdasarkan hasil OCR.</p>
            </> : <p className="muted">Belum ada hasil OCR batch yang tersimpan untuk dokumen ini.</p>}
          </details>
          <h3>{`Field OCR (${doc.fields.length})`}</h3>
          {doc.fields.length === 0 && <p className="muted">Belum ada kandidat field.</p>}
          {doc.fields.map((field) => <div className="card" key={field.id}>
            <div className="card__body">
              <b>{field.field_key}</b> · Confidence: {field.confidence_percent ?? '—'}% · Status: {field.review_status}
              <label htmlFor={`ocr-field-${field.id}`}>Nilai hasil OCR / koreksi</label>
              <input id={`ocr-field-${field.id}`} value={field.normalized_value || ''} onChange={e => patchLocal(doc.dokumen_id,'fields',field.id,'normalized_value',e.target.value)} />
              <label htmlFor={`ocr-target-${field.id}`}>Terapkan field ini ke Umat yang mana?</label>
              <select id={`ocr-target-${field.id}`} value={fieldTargets[field.id] ?? (doc.matches.filter(m => m.status_review === 'APPROVED').length === 1 ? doc.matches.find(m => m.status_review === 'APPROVED')!.id_umat : '')} onChange={e => setFieldTargets(current => ({ ...current, [field.id]: e.target.value }))}>
                <option value="">Pilih Umat yang menjadi subjek field</option>
                {doc.matches.filter(m => m.status_review === 'APPROVED').map(m => {
                  const person = st.umat.find(u => u.id === m.id_umat);
                  return <option key={m.id} value={m.id_umat}>{person ? `${person.nama} (${person.id})` : m.id_umat}</option>;
                })}
              </select>
              <div className="cluster">
                <button className="btn btn--secondary" disabled={!!busy || !doc.storage_verified} onClick={() => void act('FIELD',field.id,'CORRECT',{value:field.normalized_value || ''})}>Simpan koreksi</button>
                <button className="btn btn--primary" disabled={!!busy || field.review_status==='APPROVED' || !doc.storage_verified || !(fieldTargets[field.id] || doc.matches.some(m => m.status_review === 'APPROVED'))} onClick={() => void act('FIELD',field.id,'APPROVE',{idUmat:fieldTargets[field.id] || doc.matches.find(m => m.status_review === 'APPROVED')?.id_umat})}>Setujui & isi field kosong</button>
                <button className="btn btn--ghost" disabled={!!busy} onClick={() => void act('FIELD',field.id,'NEEDS_CONFIRMATION')}>Perlu konfirmasi</button>
                <button className="btn btn--danger" disabled={!!busy || !doc.storage_verified} onClick={() => void act('FIELD',field.id,'REJECT')}>Tolak</button>
              </div>
            </div>
          </div>)}
          <h3>{`Pengaitan Umat (${doc.matches.length})`}</h3>
          {doc.matches.map((match) => <div className="card" key={match.id}><div className="card__body">
            <b>{match.peran}</b> · Status: {match.status_review} · Dasar: {match.dasar_pencocokan}
            <label htmlFor={`match-${match.id}`}>Pilih Umat canonical</label>
            <select id={`match-${match.id}`} value={match.id_umat} onChange={e => patchLocal(doc.dokumen_id,'matches',match.id,'id_umat',e.target.value)}>
              {st.umat.map(u => <option key={u.id} value={u.id}>{u.id} — {u.nama} ({u.KUB})</option>)}
            </select>
            <button className="btn btn--primary" disabled={!!busy || !doc.storage_verified} onClick={() => void act('MATCH',match.id,'LINK',{idUmat:match.id_umat})}>Sahkan pengaitan</button>
            <button className="btn btn--ghost" disabled={!!busy} onClick={() => void act('MATCH',match.id,'NEEDS_CONFIRMATION')}>Perlu konfirmasi</button>
          </div></div>)}
          <h3>{`Proposal peristiwa (${doc.proposals.length})`}</h3>
          {doc.proposals.map((proposal) => <div className="card" key={proposal.id}><div className="card__body">
            <b>{proposal.jenis_peristiwa}</b> · {proposal.tanggal || 'Tanggal belum ada'} · Status: {proposal.status_review}
            <label htmlFor={`event-person-${proposal.id}`}>Umat utama</label>
            <select id={`event-person-${proposal.id}`} value={proposal.id_umat} onChange={e => patchLocal(doc.dokumen_id,'proposals',proposal.id,'id_umat',e.target.value)}>
              {st.umat.map(u => <option key={u.id} value={u.id}>{u.id} — {u.nama}</option>)}
            </select>
            {proposal.jenis_peristiwa.includes('PERKAWINAN') && <>
              <label htmlFor={`event-spouse-${proposal.id}`}>Pasangan</label>
              <select id={`event-spouse-${proposal.id}`} value={proposal.id_umat_pasangan || ''} onChange={e => patchLocal(doc.dokumen_id,'proposals',proposal.id,'id_umat_pasangan',e.target.value)}>
                <option value="">Pilih pasangan</option>
                {st.umat.map(u => <option key={u.id} value={u.id}>{u.id} — {u.nama}</option>)}
              </select>
            </>}
            <div className="cluster">
              <button className="btn btn--primary" disabled={!!busy || !doc.storage_verified} onClick={() => void act('EVENT_PROPOSAL',proposal.id,'APPROVE',{idUmat:proposal.id_umat,idUmatPasangan:proposal.id_umat_pasangan})}>Setujui peristiwa</button>
              <button className="btn btn--ghost" disabled={!!busy} onClick={() => void act('EVENT_PROPOSAL',proposal.id,'NEEDS_CONFIRMATION')}>Perlu konfirmasi</button>
              <button className="btn btn--danger" disabled={!!busy || !doc.storage_verified} onClick={() => void act('EVENT_PROPOSAL',proposal.id,'REJECT')}>Tolak</button>
            </div>
          </div></div>)}
        </div>
      </article>)
    }
    {nextCursor && <div className="cluster" style={{ justifyContent: 'center', marginTop: 16 }}>
      <button className="btn btn--secondary" onClick={() => void loadMore()} disabled={loadingMore}>
        {loadingMore ? 'Memuat…' : 'Muat 100 dokumen berikutnya'}
      </button>
    </div>}
    <p className="muted" style={{ textAlign: 'center' }}>Menampilkan {items.length} dokumen pada antrean ini.</p>
  </section>;
}
