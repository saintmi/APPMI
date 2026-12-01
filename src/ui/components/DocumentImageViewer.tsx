import { useEffect, useRef, useState } from 'react';

const DB = 'appmi-document-preview-cache';
const STORE = 'images';
const LIMIT = 40 * 1024 * 1024;
const TTL = 7 * 24 * 60 * 60 * 1000;
type Entry = { key: string; blob: Blob; bytes: number; at: number; expires: number };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function readCache(key: string): Promise<Blob | null> {
  const db = await openDb();
  try {
    const entry = await new Promise<Entry | undefined>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result as Entry | undefined);
      request.onerror = () => reject(request.error);
    });
    if (!entry) return null;
    if (entry.expires <= Date.now()) { await removeCache(key); return null; }
    return entry.blob;
  } finally { db.close(); }
}
async function removeCache(key: string) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function writeCache(key: string, blob: Blob) {
  if (blob.size > 8 * 1024 * 1024) throw new Error('Hasil lebih dari 8 MB; tidak disimpan ke cache.');
  const db = await openDb();
  try {
    const entries = await new Promise<Entry[]>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as Entry[]);
      request.onerror = () => reject(request.error);
    });
    const others = entries.filter(entry => entry.key !== key && entry.expires > Date.now()).sort((a, b) => a.at - b.at);
    let used = others.reduce((sum, entry) => sum + entry.bytes, 0);
    const evict: string[] = [];
    for (const entry of others) {
      if (used + blob.size <= LIMIT) break;
      used -= entry.bytes;
      evict.push(entry.key);
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      entries.filter(entry => entry.expires <= Date.now()).forEach(entry => store.delete(entry.key));
      evict.forEach(keyToDelete => store.delete(keyToDelete));
      store.put({ key, blob, bytes: blob.size, at: Date.now(), expires: Date.now() + TTL } satisfies Entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export default function DocumentImageViewer({ src, documentId }: { src: string; documentId: string }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [enhance, setEnhance] = useState(false);
  const [contrast, setContrast] = useState(165);
  const [brightness, setBrightness] = useState(115);
  const [rotation, setRotation] = useState(0);
  const [cachedUrl, setCachedUrl] = useState<string | null>(null);
  const [showCache, setShowCache] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const cacheKey = 'document:' + documentId;

  useEffect(() => {
    let active = true;
    void readCache(cacheKey).then(blob => {
      if (active && blob) {
        setCachedUrl(URL.createObjectURL(blob));
        setMessage('Peningkatan lokal tersedia di perangkat ini.');
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [cacheKey]);
  useEffect(() => () => { if (cachedUrl) URL.revokeObjectURL(cachedUrl); }, [cachedUrl]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const saveLocal = async () => {
    const image = imageRef.current;
    if (!image?.complete || !image.naturalWidth) { setMessage('Tunggu scan selesai dimuat.'); return; }
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas tidak didukung browser.');
      context.filter = `grayscale(1) contrast(${contrast}%) brightness(${brightness}%)`;
      context.drawImage(image, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(result => result ? resolve(result) : reject(new Error('Gagal membuat cache lokal.')), 'image/webp', 0.88);
      });
      await writeCache(cacheKey, blob);
      const nextUrl = URL.createObjectURL(blob);
      setCachedUrl(previous => { if (previous) URL.revokeObjectURL(previous); return nextUrl; });
      setShowCache(true);
      setMessage('Disimpan hanya di cache perangkat. File asli server tidak berubah.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal menyimpan cache lokal.');
    } finally { setBusy(false); }
  };

  const style = {
    transform: `scale(${zoom}) rotate(${rotation}deg)`,
    filter: enhance && !showCache ? `grayscale(1) contrast(${contrast}%) brightness(${brightness}%)` : 'none',
  };

  return <>
    <div className="document-viewer">
      <div className="document-viewer__inline-toolbar">
        <span className="muted">Scan asli · peningkatan hanya di perangkat ini.</span>
        <button className="btn btn--primary btn--sm" type="button" onClick={() => setOpen(true)}>⤢ Buka pembaca detail</button>
      </div>
      <button type="button" className="document-viewer__image-button" aria-label="Perbesar scan dokumen" onClick={() => setOpen(true)}>
        <img className="document-workspace__image" src={src} alt="Scan dokumen sumber" />
      </button>
    </div>
    {open && <div className="document-viewer__overlay" role="dialog" aria-modal="true" aria-label="Pembaca detail dokumen"
      onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="document-viewer__panel">
        <header className="document-viewer__header"><strong>Pembaca detail dokumen</strong><span className="muted">Asli tidak diubah atau diunggah ulang.</span></header>
        <div className="document-viewer__controls">
          <div className="cluster">
            <button type="button" className="btn btn--secondary btn--sm" aria-label="Perkecil" onClick={() => setZoom(value => Math.max(0.5, value - 0.25))}>−</button>
            <output>{Math.round(zoom * 100)}%</output>
            <button type="button" className="btn btn--secondary btn--sm" aria-label="Perbesar" onClick={() => setZoom(value => Math.min(4, value + 0.25))}>＋</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setRotation(value => (value + 90) % 360)}>Putar 90°</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEnhance(value => !value)}>{enhance ? 'Tampilan normal' : 'Perjelas tulisan'}</button>
            <button type="button" className="btn btn--ghost btn--sm" disabled={!cachedUrl} onClick={() => setShowCache(value => !value)}>{showCache ? 'Lihat asli' : 'Lihat cache lokal'}</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(false)}>Tutup ✕</button>
          </div>
          {enhance && <div className="document-viewer__adjust">
            <label>Kontras <input aria-label="Kontras" type="range" min="100" max="250" step="5" value={contrast} onChange={event => setContrast(Number(event.target.value))} /> {contrast}%</label>
            <label>Kecerahan <input aria-label="Kecerahan" type="range" min="70" max="180" step="5" value={brightness} onChange={event => setBrightness(Number(event.target.value))} /> {brightness}%</label>
            <button type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={() => void saveLocal()}>{busy ? 'Menyimpan lokal…' : 'Simpan hasil ke cache perangkat'}</button>
          </div>}
          {message && <p role="status">{message}</p>}
        </div>
        <div className="document-viewer__canvas">
          <img ref={imageRef} src={showCache && cachedUrl ? cachedUrl : src} alt="Detail scan dokumen" style={style} />
        </div>
        <footer className="document-viewer__footer">
          <span className="muted">Batas cache 40 MB · per gambar 8 MB · kedaluwarsa 7 hari.</span>
          <div className="cluster">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setZoom(1); setRotation(0); setEnhance(false); setShowCache(false); }}>Reset</button>
            {cachedUrl && <button type="button" className="btn btn--ghost btn--sm" onClick={() => {
              void removeCache(cacheKey);
              URL.revokeObjectURL(cachedUrl);
              setCachedUrl(null); setShowCache(false);
              setMessage('Cache lokal dihapus. Scan asli tetap aman.');
            }}>Hapus cache</button>}
          </div>
        </footer>
      </section>
    </div>}
  </>;
}
