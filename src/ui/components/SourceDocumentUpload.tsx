import { useState } from 'react';
import { ocrKk } from '../../ocr/ocr-service.ts';
import { buatLampiranDariFile } from '../../utils/attachment-compression.ts';
import { uploadSourceDocumentForUmat } from '../../utils/source-document-intake.ts';

type Props = { idUmat: string; onUploaded?: () => void };
type Category = 'KTP' | 'KK' | 'KARTU_BAPTIS' | 'KOMUNI_PERTAMA' | 'KRISMA' | 'PERKAWINAN' | 'LAINNYA';

export default function SourceDocumentUpload({ idUmat, onUploaded }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<Category>('LAINNYA');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const upload = async () => {
    if (!file) { setMessage('Pilih scan terlebih dahulu.'); return; }
    setBusy(true);
    setMessage('');
    try {
      const attachment = await buatLampiranDariFile(file, {
        kategoriDokumen: category,
        sumberData: 'UNGGAH',
        catatanVerifikasi: 'Scan menunggu pemeriksaan petugas.',
      });
      let ocr: { rawText?: string; confidence?: number; failed?: boolean } | null = null;
      if (attachment.tipe.startsWith('image/') && attachment.data) {
        try {
          const compressed = new File([attachment.data], attachment.nama, { type: attachment.tipe });
          const result = await ocrKk.recognize(compressed);
          ocr = { rawText: result.rawText, confidence: Math.round(result.confidence * 10000) / 100 };
        } catch {
          ocr = { failed: true };
        }
      }
      const result = await uploadSourceDocumentForUmat(idUmat, attachment, category, ocr);
      setMessage(result.alreadyCompleted
        ? 'Scan dengan checksum identik sudah tersimpan. Tidak dibuat salinan kedua.'
        : ocr?.failed
          ? 'Scan tersimpan dan checksum terverifikasi; OCR gagal dan masuk antrean tindak lanjut.'
          : ocr
            ? 'Scan tersimpan; OCR ' + (ocr.rawText?.trim() ? 'selesai' : 'kosong') + '. Hasil dan pengaitan tetap menunggu verifikasi petugas.'
            : 'Scan tersimpan dan checksum terverifikasi. PDF menunggu OCR/manual review.');
      setFile(null);
      const input = document.getElementById('new-umat-source-scan') as HTMLInputElement | null;
      if (input) input.value = '';
      onUploaded?.();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal mengunggah scan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="detail-section" aria-label="Unggah scan umat">
      <div className="detail-section__header">
        <div>
          <div className="detail-section__title">Tambah Scan Dokumen Umat</div>
          <div className="muted">Gambar dikompresi sebelum diunggah. Scan asli yang tersimpan diverifikasi dengan SHA-256.</div>
        </div>
      </div>
      <div className="detail-section__body">
        <div className="form-grid form-grid--2">
          <label className="field">
            <span className="field__label">Kategori dokumen</span>
            <select className="field__control" value={category} onChange={event => setCategory(event.target.value as Category)} disabled={busy}>
              <option value="KTP">KTP</option>
              <option value="KK">Kartu Keluarga</option>
              <option value="KARTU_BAPTIS">Kartu/Surat Baptis</option>
              <option value="KOMUNI_PERTAMA">Komuni Pertama</option>
              <option value="KRISMA">Krisma</option>
              <option value="PERKAWINAN">Perkawinan</option>
              <option value="LAINNYA">Lainnya</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">Pilih scan (maks. 100 MB sebelum kompresi)</span>
            <input id="new-umat-source-scan" className="field__control" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={event => setFile(event.target.files?.[0] ?? null)} disabled={busy} />
          </label>
        </div>
        {file && <p className="muted">File: {file.name} · {(file.size / 1048576).toFixed(2)} MB sebelum kompresi</p>}
        <div className="cluster">
          <button type="button" className="btn btn--primary" onClick={() => void upload()} disabled={busy || !file}>
            {busy ? 'Kompresi, OCR, dan unggah…' : 'Simpan Scan ke Neon'}
          </button>
        </div>
        {message && <p role="status" className={message.includes('tersimpan') ? 'msg-ok' : 'msg-info'}>{message}</p>}
      </div>
    </section>
  );
}
