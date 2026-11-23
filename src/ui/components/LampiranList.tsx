// ============================================================================
// LampiranList — upload, daftar, dan unduh scan file (KTP, KK, Kartu Baptis, dll.)
// File disimpan sebagai Blob di IndexedDB (Dexie), bekerja offline.
// ============================================================================

import { useEffect, useState } from 'react';
import { getUser } from '../../auth/auth.ts';
import { useAplikasi } from '../../state/store.ts';
import type { Lampiran } from '../../engine/types.ts';
import { uploadPrivateAttachment, downloadPrivateAttachment } from '../../utils/private-storage.ts';
import { buatLampiranDariFile } from '../../utils/attachment-compression.ts';
import { uploadSourceDocumentForUmat } from '../../utils/source-document-intake.ts';
import Field from './Field.tsx';

export interface LampiranListProps {
  entitas: 'umat' | 'kk';
  idEntitas: string;
  lampiran: Lampiran[];
  onUploaded?: () => void;
}

export default function LampiranList({ entitas, idEntitas, lampiran, onUploaded }: LampiranListProps) {
  const st = useAplikasi();
  const [memuat, setMemuat] = useState(false);
  const [pesan, setPesan] = useState('');
  const [kategori, setKategori] = useState<'KTP' | 'KK' | 'KARTU_BAPTIS' | 'KOMUNI_PERTAMA' | 'KRISMA' | 'PERKAWINAN' | 'LAINNYA'>('LAINNYA');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const previewItem = lampiran.find(item => item.id === previewId);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const togglePreview = async (item: Lampiran) => {
    if (previewId === item.id) {
      setPreviewId(null);
      setPreviewUrl('');
      return;
    }
    setMemuat(true); setPesan('');
    try {
      const blob = item.data ? new Blob([item.data], { type: item.tipe }) : await downloadPrivateAttachment(item);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url); setPreviewId(item.id);
    } catch (error) {
      setPesan(error instanceof Error ? error.message : 'Pratinjau scan gagal dimuat.');
    } finally { setMemuat(false); }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setMemuat(true);
    setPesan('');
    try {
      if (entitas === 'umat') {
        const prepared = await buatLampiranDariFile(f, { kategoriDokumen: kategori, sumberData: 'UNGGAH', catatanVerifikasi: 'Scan menunggu pemeriksaan petugas.' });
        const result = await uploadSourceDocumentForUmat(idEntitas, prepared, kategori);
        setPesan(result.alreadyCompleted ? 'Scan identik sudah terdaftar; tidak dibuat salinan kedua.' : 'Scan tersimpan pada antrean dokumen privat dan menunggu verifikasi petugas.');
        onUploaded?.();
      } else {
        await st.unggahLampiran(entitas, idEntitas, f, { kategoriDokumen: kategori, sumberData: 'UNGGAH' });
        const owner = useAplikasi.getState()[entitas].find(item => item.id === idEntitas);
        const saved = owner?.lampiran?.[owner.lampiran.length - 1];
        setPesan(saved?.storageStatus === 'VERIFIED'
          ? 'Lampiran tersimpan dan terverifikasi di private object storage.'
          : 'Lampiran tersimpan lokal; upload private storage tertunda. Gunakan Coba sinkronkan setelah koneksi tersedia.');
      }
      e.target.value = '';
    } catch (err) {
      setPesan(err instanceof Error ? err.message : 'Gagal mengunggah lampiran.');
    } finally {
      setMemuat(false);
    }
  };

  const hapus = async (id: string) => {
    setMemuat(true); setPesan('');
    try { await st.hapusLampiran(entitas, idEntitas, id); setPesan('Lampiran dan objek private storage dihapus.'); }
    catch (error) { setPesan(error instanceof Error ? error.message : 'Gagal menghapus lampiran.'); }
    finally { setMemuat(false); }
  };

  const unduh = async (l: Lampiran) => {
    setMemuat(true); setPesan('');
    try {
      const blob = l.data ? new Blob([l.data], { type: l.tipe }) : await downloadPrivateAttachment(l);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = l.nama;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch (error) { setPesan(error instanceof Error ? error.message : 'Gagal mengunduh lampiran.'); }
    finally { setMemuat(false); }
  };

  const retryStorage = async (l: Lampiran) => {
    setMemuat(true); setPesan('');
    try {
      if (entitas === 'umat') {
        const result = await uploadSourceDocumentForUmat(idEntitas, l, l.kategoriDokumen ?? 'LAINNYA');
        await st.hapusLampiran('umat', idEntitas, l.id);
        setPesan(result.alreadyCompleted ? 'Scan sudah terdaftar pada antrean dokumen; metadata lokal dibersihkan.' : 'Scan berhasil didaftarkan pada antrean dokumen privat; verifikasi petugas masih diperlukan.');
        onUploaded?.();
      } else {
        const verified = await uploadPrivateAttachment(l);
        st.perbaruiStatusStorageLampiran(entitas, idEntitas, l.id, {
          storageKey: verified.storageKey, storageStatus: 'VERIFIED', storageVerifiedAt: verified.storageVerifiedAt, storageError: undefined,
        });
        setPesan('Lampiran berhasil disinkronkan dan diverifikasi di private storage.');
      }
    } catch (error) {
      if (entitas === 'kk') st.perbaruiStatusStorageLampiran(entitas, idEntitas, l.id, { storageStatus: 'FAILED', storageError: error instanceof Error ? error.message : 'Upload gagal.' });
      setPesan(error instanceof Error ? error.message : 'Upload private storage gagal.');
    } finally { setMemuat(false); }
  };

  const formatUkuran = (b: number): string => {
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="card">
      <div className="card__header">
        <div className="card__title">Lampiran Scan</div>
        <div className="card__subtitle">
          KTP, KK, Kartu Baptis, dan dokumen pendukung lainnya.
        </div>
      </div>
      <div className="card__body">
        <Field label="Kategori dokumen">
          <select className="field__control" value={kategori} onChange={(e) => setKategori(e.target.value as typeof kategori)} disabled={memuat}>
            <option value="KTP">KTP</option>
            <option value="KK">Kartu Keluarga</option>
            <option value="KARTU_BAPTIS">Surat/Kartu Baptis</option>
            <option value="KOMUNI_PERTAMA">Komuni Pertama</option>
            <option value="KRISMA">Krisma</option>
            <option value="PERKAWINAN">Perkawinan</option>
            <option value="LAINNYA">Lainnya</option>
          </select>
        </Field>
        <Field label="Pilih file untuk diunggah">
          <input
            className="field__control"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={handleFile}
            disabled={memuat}
          />
        </Field>
        <p className="muted" style={{ fontSize: '0.75rem' }}>Batas 2 MB per file dan 225 MB total binary lampiran lokal per snapshot aplikasi. Binary lokal tetap tersedia offline; metadata cloud hanya menandai storage VERIFIED setelah ukuran, MIME, dan SHA-256 cocok.</p>

        {pesan && <p className={pesan.includes('berhasil') ? 'msg-ok' : 'msg-error'} role="status">{pesan}</p>}

        {lampiran.length === 0 ? (
          <p className="muted" style={{ textAlign: 'center', padding: 16 }}>
            Belum ada lampiran scan.
          </p>
        ) : (
          <ul className="warning-list" style={{ maxHeight: 300, overflowY: 'auto' }}>
            {lampiran.map((l) => (
              <li key={l.id} className="warning-list__item">
                <div className="cluster" style={{ gap: 6 }}>
                  <span className="mono tabular muted">{l.nama}</span>
                  <span className="muted">{formatUkuran(l.ukuran)}</span>
                  <span className="badge badge--neutral" style={{ fontSize: '0.75rem' }}>
                    {l.tipe}
                  </span>
                  <span className="muted" style={{ fontSize: '0.75rem' }}>
                    {l.kategoriDokumen ?? 'LAINNYA'} · {l.statusVerifikasi ?? 'MENUNGGU'}
                    {l.confidenceOcr != null ? ` · OCR ${l.confidenceOcr.toFixed(1)}%` : ''}
                  </span>
                  {l.sha256 && <span className="muted mono" style={{ fontSize: '0.7rem' }}>SHA-256 {l.sha256.slice(0, 12)}…</span>}
                  <span className="muted" style={{ fontSize: '0.7rem' }}>Storage: {l.storageStatus ?? 'PENDING'}</span>
                  {l.storageStatus !== 'VERIFIED' && l.data && <button className="btn btn--ghost btn--sm" disabled={memuat} onClick={() => retryStorage(l)}>Coba sinkronkan</button>}
                  {l.statusVerifikasi !== 'TERVERIFIKASI' && (
                    <button className="btn btn--ghost btn--sm" onClick={() => st.perbaruiLampiran(entitas, idEntitas, l.id, {
                      statusVerifikasi: 'TERVERIFIKASI',
                      diverifikasiOleh: getUser() ?? 'admin',
                      diverifikasiPada: new Date().toISOString(),
                      catatanVerifikasi: 'Diverifikasi manual.',
                    })}>Verifikasi</button>
                  )}
                  {l.statusVerifikasi !== 'PERLU_REVISI' && (
                    <button className="btn btn--ghost btn--sm" onClick={() => st.perbaruiLampiran(entitas, idEntitas, l.id, {
                      statusVerifikasi: 'PERLU_REVISI',
                      diverifikasiOleh: getUser() ?? 'admin',
                      diverifikasiPada: new Date().toISOString(),
                      catatanVerifikasi: 'Perlu pemeriksaan ulang.',
                    })}>Perlu revisi</button>
                  )}
                  {!l.data && l.storageStatus !== 'VERIFIED' && <span className="muted" role="note">Berkas tidak tersedia di perangkat ini</span>}
                  {(l.data || l.storageStatus === 'VERIFIED') && (l.tipe.startsWith('image/') || l.tipe === 'application/pdf') && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      aria-expanded={previewId === l.id}
                      onClick={() => togglePreview(l)}
                    >
                      {previewId === l.id ? 'Tutup pratinjau' : 'Pratinjau'}
                    </button>
                  )}
                  <div className="cluster" style={{ gap: 4, marginLeft: 'auto' }}>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() => unduh(l)}
                      disabled={!l.data && l.storageStatus !== 'VERIFIED'}
                    >
                      Unduh
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() => hapus(l.id)}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {previewItem && previewUrl && (
          <section className="card" aria-label={`Pratinjau ${previewItem.nama}`} style={{ marginTop: 12 }}>
            <div className="card__header">
              <div className="card__title">Pratinjau: {previewItem.nama}</div>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setPreviewId(null); setPreviewUrl(''); }}>Tutup</button>
            </div>
            <div className="card__body">
              {previewItem.tipe.startsWith('image/') ? (
                <img src={previewUrl} alt={`Scan ${previewItem.nama}`} style={{ display: 'block', maxWidth: '100%', maxHeight: 680, objectFit: 'contain', margin: '0 auto' }} />
              ) : (
                <iframe title={`Scan ${previewItem.nama}`} src={previewUrl} style={{ width: '100%', height: 680, border: '1px solid var(--color-border)', borderRadius: 8 }} />
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
