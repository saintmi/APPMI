import { useEffect, useState } from 'react';

type BuktiSumber = {
  dokumenId: string;
  namaFile: string;
  sourcePath: string;
  kub: string;
  kategori: string | null;
  mimeType: string | null;
  ukuran: number | null;
  url: string;
};

function formatUkuran(bytes: number | null) {
  if (!bytes || bytes <= 0) return '';
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1) + ' MB'
    : Math.ceil(bytes / 1024) + ' KB';
}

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

  if (status === 'loading') return <span className="muted">Memuat scan arsip…</span>;
  if (status === 'error') return <span className="muted">Scan arsip tidak dapat dimuat. Periksa koneksi atau hak akses.</span>;
  if (!items.length) return <span className="muted">Belum ada scan arsip yang dikaitkan melalui hasil verifikasi dokumen.</span>;

  return (
    <div className="stack" style={{ gap: 6 }}>
      {items.map((item) => (
        <div key={item.dokumenId} className="cluster" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <a
            className="btn btn--primary btn--sm"
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka scan asli setelah relasi Umat dan peristiwa disetujui"
          >
            <span aria-hidden="true">↗ </span>Buka scan
          </a>
          <span className="muted">{item.namaFile}</span>
          <span className="muted">{item.kategori || 'Dokumen'} · {item.kub}{formatUkuran(item.ukuran) ? ' · ' + formatUkuran(item.ukuran) : ''}</span>
        </div>
      ))}
    </div>
  );
}
