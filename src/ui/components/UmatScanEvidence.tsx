import { useEffect, useState } from 'react';

type ScanItem = {
  dokumenId: string;
  namaFile: string;
  kub: string;
  kategori: string | null;
  mimeType: string | null;
  ukuran: number | null;
  statusReview: 'APPROVED' | 'PENDING' | 'NEEDS_CONFIRMATION' | 'REJECTED';
  peran: string;
  dasarPencocokan: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  url: string | null;
  workspaceUrl: string;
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

  const current = state.key === idUmat ? state : { key: idUmat, status: 'loading' as const, items: [] };
  return (
    <section id="dokumen-scan-umat" className="detail-section" aria-label="Dokumen scan terverifikasi">
      <div className="detail-section__header">
        <div>
          <div className="detail-section__title">Scan Dokumen Umat</div>
          <div className="muted">Menampilkan scan yang sudah terhubung dan file-nya terverifikasi di penyimpanan private. Status relasi ditampilkan terpisah dari status integritas file.</div>
        </div>
        <a className="btn btn--secondary btn--sm" href="#/document-center">Cari / tautkan scan lain</a>
      </div>
      <div className="detail-section__body">
        {current.status === 'loading' ? <p className="muted">Memuat scan terverifikasi…</p> :
          current.status === 'error' ? <p className="msg-error" role="status">Scan tidak dapat dimuat. Periksa koneksi atau hak akses petugas.</p> :
          current.items.length === 0 ? <p className="muted">Belum ada scan yang terhubung ke Umat ini. Cari dokumen terkait melalui Document Center.</p> :
          <div className="stack" style={{ gap: 16 }}>
            {current.items.map(item => (
              <article key={item.dokumenId} className="card">
                <div className="card__header">
                  <div className="card__title">{item.namaFile}</div>
                  <div className="card__subtitle">{item.kategori || 'Dokumen'} · {item.kub} · {ukuran(item.ukuran) || 'Ukuran tidak tersedia'}</div>
                  <div className="cluster" style={{ gap: 6, marginTop: 6 }}>
                    <span className={item.statusReview === 'APPROVED' ? 'badge badge--complete' : 'badge badge--status'}>
                      {item.statusReview === 'APPROVED' ? 'Relasi disahkan' : item.statusReview === 'NEEDS_CONFIRMATION' ? 'Perlu konfirmasi' : item.statusReview === 'REJECTED' ? 'Relasi ditolak' : 'Menunggu pengesahan'}
                    </span>
                    <span className="muted">{item.peran}</span>
                  </div>
                </div>
                <div className="card__body">
                  {item.statusReview === 'APPROVED' && item.url ? <>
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
                  </> : <>
                    <p className="msg-info" role="status">File scan tersimpan dan checksum terverifikasi, tetapi relasi dokumen–umat ini belum disahkan. File tidak ditampilkan sebagai bukti resmi sampai relasi dikonfirmasi.</p>
                    <p className="muted">Dasar pencocokan: {item.dasarPencocokan || 'Belum dicatat'}.</p>
                    <a className="btn btn--secondary btn--sm" href={item.workspaceUrl}>Buka ruang kerja dokumen untuk meninjau relasi</a>
                  </>}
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
