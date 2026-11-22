import { useEffect, useState } from 'react';

type ScanItem = {
  dokumenId: string;
  namaFile: string;
  kub: string;
  kategori: string | null;
  mimeType: string | null;
  ukuran: number | null;
  url: string;
};

function ukuran(bytes: number | null) {
  if (!bytes || bytes <= 0) return '';
  return bytes >= 1024 * 1024 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.ceil(bytes / 1024) + ' KB';
}

export default function UmatScanEvidence({ idUmat }: { idUmat: string }) {
  const [state, setState] = useState<{ key: string; status: 'loading' | 'ready' | 'error'; items: ScanItem[] }>({
    key: idUmat, status: 'loading', items: [],
  });

  useEffect(() => {
    const controller = new AbortController();
    setState({ key: idUmat, status: 'loading', items: [] });
    fetch(`/api/source-documents?umatId=${encodeURIComponent(idUmat)}`, {
      credentials: 'same-origin',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async response => {
        if (!response.ok) throw new Error('Gagal memuat dokumen scan.');
        return response.json();
      })
      .then((payload: { items?: ScanItem[] }) => {
        if (!controller.signal.aborted) setState({
          key: idUmat, status: 'ready', items: Array.isArray(payload.items) ? payload.items : [],
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key: idUmat, status: 'error', items: [] });
      });
    return () => controller.abort();
  }, [idUmat]);

  const current = state.key === idUmat ? state : null;
  return (
    <section id="dokumen-scan-umat" className="detail-section" aria-label="Dokumen scan terverifikasi">
      <div className="detail-section__header">
        <div>
          <div className="detail-section__title">Scan Dokumen Umat</div>
          <div className="muted">Hanya scan yang sudah terhubung ke Umat ini dan terverifikasi di penyimpanan private.</div>
        </div>
      </div>
      <div className="detail-section__body">
        {!current || current.status === 'loading' ? <p className="muted">Memuat scan terverifikasi…</p> :
          current.status === 'error' ? <p className="msg-error" role="status">Scan tidak dapat dimuat. Periksa koneksi atau hak akses petugas.</p> :
          current.items.length === 0 ? <p className="muted">Belum ada scan terverifikasi yang dikaitkan ke Umat ini. Dokumen yang masih menunggu pencocokan tetap diperiksa melalui antrean OCR — Needs Review.</p> :
          <div className="stack" style={{ gap: 16 }}>
            {current.items.map(item => (
              <article key={item.dokumenId} className="card">
                <div className="card__header">
                  <div className="card__title">{item.namaFile}</div>
                  <div className="card__subtitle">{item.kategori || 'Dokumen'} · {item.kub} · {ukuran(item.ukuran) || 'Ukuran tidak tersedia'}</div>
                </div>
                <div className="card__body">
                  {item.mimeType?.startsWith('image/') ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Buka scan ${item.namaFile}`}>
                      <img src={item.url} alt={`Pratinjau scan ${item.namaFile}`} loading="lazy"
                        style={{ display: 'block', maxWidth: '100%', maxHeight: 620, objectFit: 'contain', margin: '0 auto', border: '1px solid var(--color-border)', borderRadius: 8 }} />
                    </a>
                  ) : item.mimeType === 'application/pdf' ? (
                    <iframe title={`Pratinjau scan ${item.namaFile}`} src={item.url}
                      style={{ width: '100%', height: 620, border: '1px solid var(--color-border)', borderRadius: 8 }} />
                  ) : <p className="muted">Pratinjau inline tidak tersedia untuk format ini.</p>}
                  <div className="cluster" style={{ marginTop: 8, justifyContent: 'flex-end' }}>
                    <a className="btn btn--secondary btn--sm" href={item.url} target="_blank" rel="noopener noreferrer">Buka ukuran penuh</a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        }
        <p className="muted" style={{ fontSize: '0.75rem' }}>Akses dicatat untuk audit. Tautan scan bersifat sementara dan tidak disimpan sebagai URL permanen.</p>
      </div>
    </section>
  );
}
