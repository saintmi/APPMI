import { useEffect, useState } from 'react';

type BuktiSumber = {
  link_id: string;
  dokumen_id: string;
  source_path: string;
  kub: string;
  kategori_folder: string;
  kategori_terbaca: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  file_name: string;
  content_type: string | null;
  previewUrl: string | null;
};

export default function SourceDocumentEvidence({
  idUmat,
  idPeristiwa,
}: {
  idUmat: string;
  idPeristiwa: string;
}) {
  const [items, setItems] = useState<BuktiSumber[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    fetch(`/api/source-documents?umatId=${encodeURIComponent(idUmat)}&eventId=${encodeURIComponent(idPeristiwa)}`, {
      credentials: 'same-origin',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Gagal memuat bukti dokumen.');
        return response.json();
      })
      .then((payload: { items?: BuktiSumber[] }) => {
        if (controller.signal.aborted) return;
        setItems(Array.isArray(payload.items) ? payload.items : []);
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [idUmat, idPeristiwa]);

  if (status === 'loading') return <span className="muted">Memuat dokumen sumber…</span>;
  if (status === 'error') return <span className="muted">Dokumen sumber tidak dapat dimuat. Periksa akses atau koneksi.</span>;
  if (!items.length) return <span className="muted">Belum ada dokumen sumber yang ditautkan dan disetujui untuk peristiwa ini.</span>;

  return (
    <div className="cluster" style={{ gap: 6, flexWrap: 'wrap' }}>
      {items.map((item) => (
        <a
          key={item.link_id}
          className="btn btn--ghost btn--sm"
          href={item.previewUrl || undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!item.previewUrl}
          onClick={(event) => { if (!item.previewUrl) event.preventDefault(); }}
          title={`KUB ${item.kub} · ${item.kategori_terbaca || item.kategori_folder}`}
        >
          ↗ {item.file_name || item.source_path}
        </a>
      ))}
    </div>
  );
}
