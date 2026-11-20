import type { Snapshot } from '../state/store.ts';
import { getToken } from '../auth/auth.ts';

let revision: number | null = null;

export interface SnapshotKonflikServer {
  snapshot: Snapshot;
  revision: number;
}

export class StateConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StateConflictError';
  }
}

function readRevision(res: Response): number | null {
  const raw = res.headers.get('ETag');
  if (raw === null) return null;
  const value = Number(raw.replace(/^"|"$/g, ''));
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function toSerializable(s: Snapshot): unknown {
  const clone: unknown = JSON.parse(JSON.stringify(s, (_key, value: unknown) => {
    if (value instanceof ArrayBuffer) return { __type: 'ArrayBuffer', data: arrayBufferToBase64(value) };
    return value;
  }));
  return clone;
}

function fromSerializable(raw: unknown): Snapshot {
  const text = JSON.stringify(raw);
  const parsed: unknown = JSON.parse(text, (_key, value: unknown) => {
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if (record.__type === 'ArrayBuffer' && typeof record.data === 'string') {
        return base64ToArrayBuffer(record.data);
      }
    }
    return value;
  });
  return parsed as Snapshot;
}

async function bacaSnapshotServer(): Promise<SnapshotKonflikServer> {
  const res = await fetch('/api/state', { headers: authHeaders(), credentials: 'include' });
  if (res.status === 204) {
    const emptyRevision = readRevision(res);
    if (emptyRevision === null) throw new Error('Versi data server tidak tersedia. Snapshot konflik tidak dapat dibandingkan.');
    return {
      snapshot: { settings: null, umat: [], kk: [], peristiwa: [], riwayat: [], audit: [], penanda: [], keputusanDuplikat: [], indeksUndo: -1 },
      revision: emptyRevision,
    };
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Gagal membaca versi server (${res.status}).`);
  }
  const body = await res.json();
  const serverRevision = readRevision(res) ?? (Number.isSafeInteger(body.revision) ? body.revision : null);
  if (serverRevision === null || !Number.isSafeInteger(serverRevision) || serverRevision < 0) {
    throw new Error('Versi data server tidak tersedia. Snapshot konflik tidak dapat dibandingkan.');
  }
  return { snapshot: fromSerializable(body.data), revision: serverRevision };
}

export const persistensiNeon = {
  async muat(): Promise<Snapshot | null> {
    const res = await fetch('/api/state', { headers: authHeaders(), credentials: 'include' });
    if (res.status === 204 || res.status === 404) {
      revision = readRevision(res) ?? 0;
      return null;
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Gagal memuat data backend (${res.status}).`);
    }
    const body = await res.json();
    revision = readRevision(res) ?? (Number.isSafeInteger(body.revision) ? body.revision : null);
    if (revision === null) throw new Error('Versi data backend tidak tersedia. Muat ulang aplikasi.');
    return fromSerializable(body.data);
  },

  /**
   * Membaca snapshot dan revision terbaru untuk layar rekonsiliasi.
   * Sengaja tidak mengubah revision penulis aktif dan tidak menyimpan apa pun.
   */
  async muatUntukRekonsiliasi(): Promise<SnapshotKonflikServer> {
    return bacaSnapshotServer();
  },

  async simpan(s: Snapshot): Promise<void> {
    if (revision === null) throw new Error('Versi data belum dimuat. Muat ulang aplikasi sebelum menyimpan.');
    const expectedRevision = revision;
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': String(expectedRevision), ...authHeaders() },
      credentials: 'include',
      body: JSON.stringify({ data: toSerializable(s) }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (res.status === 409) {
        revision = null;
        throw new StateConflictError(err.error || 'Data berubah di perangkat lain. Simpanan lokal perlu ditinjau.');
      }
      throw new Error(err.error || `Gagal menyimpan data backend (${res.status}).`);
    }
    revision = readRevision(res) ?? expectedRevision + 1;
  },
};


/**
 * Menyimpan snapshot pilihan pengguna setelah layar rekonsiliasi membaca
 * revision server terbaru. CAS tetap aktif; writer lain akan menghasilkan 409.
 */
export async function simpanSnapshotRekonsiliasi(
  snapshot: Snapshot,
  revisionServer: number,
): Promise<void> {
  if (!Number.isSafeInteger(revisionServer) || revisionServer < 0) {
    throw new Error('Revision server untuk rekonsiliasi tidak valid.');
  }
  revision = revisionServer;
  await persistensiNeon.simpan(snapshot);
}


/** Mengadopsi revision server setelah pengguna secara eksplisit memilih snapshot server. */
export function tetapkanRevisionRekonsiliasi(revisionServer: number): void {
  if (!Number.isSafeInteger(revisionServer) || revisionServer < 0) {
    throw new Error('Revision server untuk rekonsiliasi tidak valid.');
  }
  revision = revisionServer;
}
