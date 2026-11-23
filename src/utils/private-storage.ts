import type { Lampiran } from '../engine/types.ts';

type StorageAction = 'upload' | 'download' | 'verify' | 'delete';

async function requestStorage(action: StorageAction, attachment: Lampiran): Promise<Record<string, unknown>> {
  const response = await fetch('/api/storage/presign', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action,
      objectId: attachment.id,
      contentType: attachment.tipe,
      sha256: attachment.sha256,
      expectedSize: attachment.ukuran,
    }),
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Storage request gagal (${response.status}).`);
  return data;
}

export async function uploadPrivateAttachment(attachment: Lampiran): Promise<Lampiran> {
  if (!attachment.data) throw new Error('Binary lampiran tidak tersedia pada perangkat ini.');
  if (!attachment.sha256 || !/^[a-f0-9]{64}$/i.test(attachment.sha256)) throw new Error('SHA-256 lampiran tidak valid.');
  const signed = await requestStorage('upload', attachment);
  if (typeof signed.url !== 'string' || typeof signed.key !== 'string') throw new Error('URL upload private storage tidak valid.');
  const put = await fetch(signed.url, {
    method: 'PUT',
    headers: signed.requiredHeaders as Record<string,string>,
    body: new Blob([attachment.data], { type: attachment.tipe }),
  });
  if (!put.ok) throw new Error(`Upload object storage gagal (${put.status}).`);
  const verified = await requestStorage('verify', attachment);
  if (verified.verified !== true || verified.key !== signed.key) throw new Error('Object storage belum terverifikasi.');
  return {
    ...attachment,
    storageKey: signed.key,
    storageStatus: 'VERIFIED',
    storageVerifiedAt: new Date().toISOString(),
    storageError: undefined,
  };
}

export async function downloadPrivateAttachment(attachment: Lampiran): Promise<Blob> {
  if (attachment.storageStatus !== 'VERIFIED') throw new Error('Lampiran belum terverifikasi di private object storage.');
  const signed = await requestStorage('download', attachment);
  if (typeof signed.url !== 'string') throw new Error('URL unduh private storage tidak valid.');
  const response = await fetch(signed.url);
  if (!response.ok) throw new Error(`Unduh object storage gagal (${response.status}).`);
  const blob = await response.blob();
  if (blob.size !== attachment.ukuran) throw new Error('Ukuran lampiran unduhan tidak cocok dengan metadata.');
  if (attachment.sha256 && globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
    if (hash.toLowerCase() !== attachment.sha256.toLowerCase()) throw new Error('SHA-256 lampiran unduhan tidak cocok.');
  }
  return blob;
}

export async function deletePrivateAttachment(attachment: Lampiran): Promise<void> {
  if (attachment.storageStatus !== 'VERIFIED') return;
  await requestStorage('delete', attachment);
}
