import { useCallback, useEffect, useState } from 'react';
import type { AplikasiState } from '../../state/store.ts';

type Match = {
  match_id: string; id_umat: string; peran: string; dasar_pencocokan: string; status_review: string;
  catatan: string | null; reviewed_by: string | null; reviewed_at: string | null; nama: string;
  jenis_kelamin: string; tanggal_lahir: string; umat_kub: string; id_kk: string | null;
  nomor_kk: string | null; nama_kepala_keluarga: string | null; alamat_keluarga: string | null; keluarga_kub: string | null;
};
type Document = {
  dokumen_id: string; source_path: string; mime_type: string | null; file_size_bytes: number | null;
  kub: string; kategori_folder: string; kategori_terbaca: string | null; status_pipeline: string;
  document_status: string; notes: string | null; storage_verified: boolean;
};
type Payload = { document: Document; matches: Match[]; previewUrl: string | null };

export default function DocumentWorkspace({ dokumenId, st, onBack }: {
  dokumenId: string; st: AplikasiState; onBack: () => void;
}) {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [personId, setPersonId] = useState('');
  const [role, setRole] = useState('SUBJEK');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/source-documents?action=workspace&fileId=' + encodeURIComponent(dokumenId), { credentials: 'same-origin' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Gagal memuat workspace.');
      setData(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally { setLoading(false); }
  }, [dokumenId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const addLink = async () => {
    if (!personId) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/source-documents?action=link', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dokumenId, idUmat: personId, peran: role }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Pengaitan gagal.');
      setMessage(body.created ? 'Usulan pengaitan ditambahkan ke antrean review.' : 'Relasi ini sudah ada; statusnya tidak diubah.');
      await load();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : String(cause));
    } finally { setBusy(false); }
  };

  if (loading) return <section className="page-card page-card--wide document-workspace-page">
    <button className="btn btn--ghost" onClick={onBack}>← Kembali</button>
    <p className="muted" role="status">Memuat ruang kerja dokumen…</p>
  </section>;
  if (error || !data) return <section className="page-card page-card--wide document-workspace-page">
    <button className="btn btn--ghost" onClick={onBack}>← Kembali</button>
    <div role="alert" className="msg-error">{error || 'Dokumen tidak ditemukan.'}</div>
    <button className="btn btn--secondary" onClick={() => void load()}>Coba lagi</button>
  </section>;

  const document = data.document;
  const fileName = document.source_path.split('/').pop() || document.source_path;

  return <section className="page-card page-card--wide document-workspace-page">
    <div className="document-workspace__topbar">
      <button className="btn btn--ghost" onClick={onBack}>← Kembali ke Document Center</button>
      <a className="btn btn--secondary" href="#/ocr-review">Buka antrean pemeriksaan OCR</a>
    </div>
    <header className="document-workspace__header">
      <div><p className="work-home__eyebrow">RUANG KERJA BUKTI</p><h2>{fileName}</h2>
        <p className="muted">{document.kub} · {document.kategori_folder} · {document.kategori_terbaca || 'Belum diklasifikasi'}</p></div>
      <span className={`status-pill status-pill--${document.document_status.toLowerCase().replaceAll('_', '-')}`}>{document.document_status}</span>
    </header>

    <div className="document-workspace">
      <article className="card document-workspace__preview">
        <div className="card__header"><div><h3 className="card__title">Dokumen sumber (bukti asli)</h3>
          <p className="card__subtitle">{document.storage_verified ? 'Preview dari penyimpanan private terverifikasi.' : 'Preview dikunci sampai file asli terverifikasi.'}</p></div></div>
        <div className="card__body document-workspace__preview-body">
          {!data.previewUrl ? <div role="status" className="msg-warn">Scan belum terverifikasi di penyimpanan private. Pratinjau dikunci.</div> :
            document.mime_type?.startsWith('image/') ? <img className="document-workspace__image" src={data.previewUrl} alt="Scan dokumen sumber" /> :
            document.mime_type === 'application/pdf' ? <iframe className="document-workspace__pdf" title={'Scan dokumen ' + fileName} src={data.previewUrl} /> :
            <a className="btn btn--secondary" href={data.previewUrl} target="_blank" rel="noopener noreferrer">Buka scan asli</a>}
        </div>
      </article>

      <div className="document-workspace__details">
        <article className="card">
          <div className="card__header"><h3 className="card__title">Umat yang terkait ({data.matches.length})</h3></div>
          <div className="card__body">
            {data.matches.length === 0 ? <p className="muted">Belum ada relasi Umat. Tambahkan usulan pengaitan di bawah.</p> :
              <div className="document-workspace__match-list">{data.matches.map(match => <article className="document-workspace__match" key={match.match_id}>
                <div><strong>{match.nama}</strong><p className="muted">{match.id_umat} · {match.peran} · {match.status_review}</p></div>
                <p className="muted">KUB {match.umat_kub || '—'} · Lahir {match.tanggal_lahir || '—'}</p>
                {match.id_kk ? <p className="muted">Keluarga: {match.nama_kepala_keluarga || match.nomor_kk || match.id_kk} · {match.alamat_keluarga || ''}</p> : <p className="muted">Belum terhubung ke keluarga.</p>}
                <div className="cluster">
                  {match.id_kk && <a href={'#/kk/' + encodeURIComponent(match.id_kk)} target="_blank" rel="noopener noreferrer">Buka editor keluarga ↗</a>}
                  <a href={'#/umat/' + encodeURIComponent(match.id_umat)} target="_blank" rel="noopener noreferrer">Buka editor data Umat ↗</a>
                </div>
              </article>)}</div>}
          </div>
        </article>

        <article className="card">
          <div className="card__header"><h3 className="card__title">Ajukan relasi Umat</h3></div>
          <div className="card__body stack--tight">
            <label className="field" htmlFor="workspace-person"><span className="field__label">Pilih Umat canonical</span>
              <select className="field__control" id="workspace-person" value={personId} onChange={event => setPersonId(event.target.value)}>
                <option value="">Pilih Umat…</option>
                {st.umat.map(person => <option key={person.id} value={person.id}>{person.nama} — {person.id} ({person.KUB})</option>)}
              </select>
            </label>
            <label className="field" htmlFor="workspace-role"><span className="field__label">Peran dalam dokumen</span>
              <select className="field__control" id="workspace-role" value={role} onChange={event => setRole(event.target.value)}>
                <option value="SUBJEK">Subjek</option><option value="KEPALA_KELUARGA">Kepala keluarga</option>
                <option value="ANGGOTA_KELUARGA">Anggota keluarga</option><option value="PASANGAN">Pasangan</option>
                <option value="SAKSI">Saksi</option><option value="LAINNYA">Lainnya</option>
              </select>
            </label>
            <button className="btn btn--primary" disabled={!personId || busy} onClick={() => void addLink()}>{busy ? 'Menyimpan…' : 'Ajukan pengaitan'}</button>
            {message && <p role="status" className="msg-info">{message}</p>}
            <p className="muted">Pengaitan baru berstatus menunggu pemeriksaan. Data canonical tidak berubah sampai petugas menyetujui relasi.</p>
          </div>
        </article>
      </div>
    </div>
  </section>;
}
