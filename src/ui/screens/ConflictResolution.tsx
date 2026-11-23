import { useCallback, useEffect, useState } from 'react';
import { useAplikasi, type Snapshot } from '../../state/store.ts';
import { persistensiDexie } from '../../state/persistence.ts';
import { persistensiNeon, simpanSnapshotRekonsiliasi, tetapkanRevisionRekonsiliasi } from '../../state/remotePersistence.ts';
import { konflikPersistensiTerselesaikan } from '../../state/autoSave.ts';

type Loaded = { local: Snapshot | null; server: Snapshot; revision: number };

function ringkasan(s: Snapshot | null) {
  if (!s) return 'Belum ada snapshot lokal tersimpan.';
  return `${s.umat.length} Umat · ${s.kk.length} KK · ${s.peristiwa.length} peristiwa · ${s.audit.length} entri audit`;
}

export default function ConflictResolution() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const [local, remote] = await Promise.all([persistensiDexie.muat(), persistensiNeon.muatUntukRekonsiliasi()]);
      setLoaded({ local, server: remote.snapshot, revision: remote.revision });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  const pilihServer = async () => {
    if (!loaded) return;
    setBusy(true); setError('');
    try {
      tetapkanRevisionRekonsiliasi(loaded.revision);
      useAplikasi.getState().muatDariSnapshot(loaded.server);
      await persistensiDexie.simpan(loaded.server);
      konflikPersistensiTerselesaikan();
      setMessage('Snapshot server dipilih. Salinan lokal sebelumnya tidak dihapus dari proses review ini; perubahan berikutnya akan tersimpan ke server.');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const pilihLokal = async () => {
    if (!loaded?.local) return;
    setBusy(true); setError('');
    try {
      await simpanSnapshotRekonsiliasi(loaded.local, loaded.revision);
      useAplikasi.getState().muatDariSnapshot(loaded.local);
      konflikPersistensiTerselesaikan();
      setMessage('Snapshot lokal berhasil dikirim dengan compare-and-swap. Jika server berubah selama proses, konflik tetap harus ditinjau ulang.');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return <section className="page-card">
    <p className="lead">Pilih satu snapshot secara sadar. Tidak ada penggabungan otomatis karena perubahan lokal dan server dapat saling bertentangan.</p>
    {error && <p role="alert" className="msg-error">{error}</p>}
    {message && <p role="status" className="msg-info">{message}</p>}
    {busy && <p>Memeriksa atau menyimpan snapshot…</p>}
    {loaded && <>
      <div className="card"><div className="card__body">
        <h2>Snapshot server · revision {loaded.revision}</h2>
        <p>{ringkasan(loaded.server)}</p>
        <button className="btn btn--secondary" disabled={busy} onClick={() => void pilihServer()}>Gunakan snapshot server</button>
      </div></div>
      <div className="card"><div className="card__body">
        <h2>Snapshot lokal</h2>
        <p>{ringkasan(loaded.local)}</p>
        <button className="btn btn--primary" disabled={busy || !loaded.local} onClick={() => void pilihLokal()}>Kirim snapshot lokal ke server</button>
      </div></div>
    </>}
    <div className="cluster"><button className="btn btn--ghost" disabled={busy} onClick={() => void load()}>Periksa ulang versi terbaru</button></div>
  </section>;
}
