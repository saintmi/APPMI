import { useState } from 'react';
import { ocrKk } from '../../ocr/ocr-service.ts';

type Props = { idUmat: string; onUploaded?: () => void };
type Category = 'KTP' | 'KK' | 'KARTU_BAPTIS' | 'KOMUNI_PERTAMA' | 'KRISMA' | 'PERKAWINAN' | 'LAINNYA';

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
}
async function digest(file: File) {
  const bytes = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return { bytes, sha256: hex(hash) };
}
async function compressedScan(file: File): Promise<File> {
  if (file.type === 'application/pdf') {
    if (file.size > 2 * 1024 * 1024) throw new Error('PDF harus maksimal 2 MB; kompresi PDF belum dilakukan agar isi dokumen tidak berubah.');
    return file;
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Format scan harus JPEG, PNG, WebP, atau PDF.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Browser tidak dapat menyiapkan kompresi gambar.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(value => value ? resolve(value) : reject(new Error('Kompresi gambar gagal.')), 'image/jpeg', 0.84);
    });
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    const output = new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
    const selected = output.size < file.size ? output : file;
    if (selected.size > 2 * 1024 * 1024) throw new Error('Ukuran scan setelah kompresi masih melebihi 2 MB.');
    return selected;
  } finally {
    bitmap.close();
  }
}

export default function SourceDocumentUpload({ idUmat, onUploaded }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<Category>('LAINNYA');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const upload = async () => {
    if (!file) { setMessage('Pilih scan terlebih dahulu.'); return; }
    if (file.size > 20 * 1024 * 1024) { setMessage('File sumber terlalu besar untuk diproses di browser (maksimal 20 MB sebelum kompresi).'); return; }
    setBusy(true);
    setMessage('');
    try {
      const prepared = await compressedScan(file);
      const { sha256 } = await digest(prepared);
      let ocr: { rawText?: string; confidence?: number; failed?: boolean } | null = null;
      if (prepared.type.startsWith('image/')) {
        try {
          const result = await ocrKk.recognize(prepared);
          ocr = { rawText: result.rawText, confidence: Math.round(result.confidence * 10000) / 100 };
        } catch {
          ocr = { failed: true };
        }
      }
      const prepareResponse = await fetch('/api/source-documents-intake', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          action: 'prepare', umatId: idUmat, fileName: prepared.name,
          contentType: prepared.type, size: prepared.size, sha256, category,
        }),
      });
      const preparation = await prepareResponse.json();
      if (!prepareResponse.ok) throw new Error(preparation.error || 'Persiapan unggahan gagal.');
      const put = await fetch(preparation.uploadUrl, {
        method: 'PUT', headers: preparation.headers, body: prepared,
      });
      if (!put.ok) throw new Error('Neon Object Storage menolak unggahan (' + put.status + ').');
      const completeResponse = await fetch('/api/source-documents-intake', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          action: 'complete', umatId: idUmat, docId: preparation.docId,
          fileName: prepared.name, contentType: prepared.type, size: prepared.size, sha256, category, ocr,
        }),
      });
      const completed = await completeResponse.json();
      if (!completeResponse.ok) throw new Error(completed.error || 'Verifikasi unggahan gagal.');
      setMessage(completed.ocrStatus ? `Scan tersimpan; OCR: ${completed.ocrStatus}. Hasil dan pengaitan tetap menunggu verifikasi petugas.` : 'Scan tersimpan dan checksum terverifikasi. PDF menunggu OCR/manual review.');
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
    <section className="detail-section" aria-label="Unggah scan umat baru">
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
            <span className="field__label">Pilih scan (maks. 20 MB sebelum kompresi)</span>
            <input id="new-umat-source-scan" className="field__control" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={event => setFile(event.target.files?.[0] ?? null)} disabled={busy} />
          </label>
        </div>
        {file && <p className="muted">File: {file.name} · {(file.size / 1048576).toFixed(2)} MB sebelum kompresi</p>}
        <div className="cluster">
          <button type="button" className="btn btn--primary" onClick={() => void upload()} disabled={busy || !file}>
            {busy ? 'Kompresi dan unggah…' : 'Simpan Scan ke Neon'}
          </button>
        </div>
        {message && <p role="status" className={message.startsWith('Scan tersimpan') ? 'msg-ok' : 'msg-info'}>{message}</p>}
      </div>
    </section>
  );
}
