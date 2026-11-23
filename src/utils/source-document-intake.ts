import type { Lampiran } from '../engine/types.ts';

type IntakeResult = { docId: string; alreadyCompleted: boolean };

async function responseJson(response: Response): Promise<Record<string, unknown>> {
  return response.json().catch(() => ({})) as Promise<Record<string, unknown>>;
}

/**
 * Upload a locally compressed Umat scan into the audited source-document
 * registry. The server derives a stable document ID from Umat + SHA-256, so
 * repeating this operation after a timeout is safe.
 */
export async function uploadSourceDocumentForUmat(
  umatId: string,
  attachment: Lampiran,
  category: string = attachment.kategoriDokumen ?? 'LAINNYA',
  ocr: { rawText?: string; confidence?: number; failed?: boolean } | null = null,
): Promise<IntakeResult> {
  if (!umatId.trim()) throw new Error('ID Umat wajib tersedia sebelum scan diunggah.');
  if (!attachment.data || !attachment.sha256) throw new Error('Binary atau SHA-256 scan tidak tersedia.');
  const metadata = {
    umatId,
    fileName: attachment.nama,
    contentType: attachment.tipe,
    size: attachment.ukuran,
    sha256: attachment.sha256,
    category,
  };
  const prepareResponse = await fetch('/api/source-documents-intake', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ action: 'prepare', ...metadata }),
  });
  const preparation = await responseJson(prepareResponse);
  if (!prepareResponse.ok) {
    throw new Error(typeof preparation.error === 'string' ? preparation.error : 'Persiapan unggahan scan gagal.');
  }
  if (preparation.alreadyCompleted === true && typeof preparation.docId === 'string') {
    return { docId: preparation.docId, alreadyCompleted: true };
  }
  if (typeof preparation.docId !== 'string' || typeof preparation.uploadUrl !== 'string' ||
      !preparation.headers || typeof preparation.headers !== 'object') {
    throw new Error('Respons persiapan unggahan scan tidak lengkap.');
  }

  const put = await fetch(preparation.uploadUrl, {
    method: 'PUT',
    headers: preparation.headers as Record<string, string>,
    body: new Blob([attachment.data], { type: attachment.tipe }),
  });
  if (!put.ok) throw new Error('Object storage menolak scan (' + put.status + ').');

  const completeResponse = await fetch('/api/source-documents-intake', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      action: 'complete',
      ...metadata,
      docId: preparation.docId,
      ocr,
    }),
  });
  const completed = await responseJson(completeResponse);
  if (!completeResponse.ok || completed.storageVerified !== true) {
    throw new Error(typeof completed.error === 'string' ? completed.error : 'Verifikasi dan registrasi scan gagal.');
  }
  return { docId: preparation.docId, alreadyCompleted: false };
}
