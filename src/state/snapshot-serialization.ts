import type { Snapshot } from './store.ts';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(value: string): ArrayBuffer {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

export function toSerializable(snapshot: Snapshot): unknown {
  return JSON.parse(JSON.stringify(snapshot, (_key, value: unknown) => {
    if (value instanceof ArrayBuffer) {
      return { __type: 'ArrayBuffer', data: arrayBufferToBase64(value) };
    }
    return value;
  }));
}

export function fromSerializable(raw: unknown): Snapshot {
  const parsed: unknown = JSON.parse(JSON.stringify(raw), (_key, value: unknown) => {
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

export function serializeSnapshot(snapshot: Snapshot): string {
  return JSON.stringify(toSerializable(snapshot));
}

export function deserializeSnapshot(serialized: string): Snapshot {
  return fromSerializable(JSON.parse(serialized));
}


function metadataOnlyAttachment<T extends { data?: unknown; storageStatus?: 'PENDING' | 'VERIFIED' | 'FAILED' }>(attachment: T) {
  const metadata = { ...attachment };
  delete metadata.data;
  return { ...metadata, sumber: attachment.storageStatus === 'VERIFIED' ? 'private-storage' as const : 'metadata-only' as const };
}

/**
 * Cloud snapshots keep attachment metadata only. Binary payloads remain in
 * IndexedDB until a verified private object-storage upload path is configured.
 * The legacy serializer above remains lossless for local/export use.
 */
export function toRemoteSerializable(snapshot: Snapshot): unknown {
  const withoutBinary: Snapshot = {
    ...snapshot,
    umat: snapshot.umat.map((item) => ({
      ...item,
      lampiran: (item.lampiran ?? []).map(metadataOnlyAttachment),
    })),
    kk: snapshot.kk.map((item) => ({
      ...item,
      lampiran: (item.lampiran ?? []).map(metadataOnlyAttachment),
    })),
  };
  return toSerializable(withoutBinary);
}
