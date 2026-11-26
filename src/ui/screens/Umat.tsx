// ============================================================================
// Layar Umat — daftar, pencarian, tambah, detail + linimasa peristiwa (Fase 3)
// ============================================================================

import { useEffect, useState } from 'react';
import { useAplikasi, snapshotDari, sinkronkanPeristiwa } from '../../state/store.ts';
import { persistensiAktif } from '../../state/autoSave.ts';
import { gotoRute } from '../router.ts';


import type { Umat, Lampiran } from '../../engine/types.ts';
import PersonLink from '../components/PersonLink.tsx';
import Field from '../components/Field.tsx';
import { buatLampiranDariFile } from '../../utils/attachment-compression.ts';
import { uploadSourceDocumentForUmat } from '../../utils/source-document-intake.ts';
import { statusEfektifUmat } from '../../engine/status.ts';
import { useFormDraft } from '../../state/formDrafts.ts';

export default function Umat({ idUmat }: { idUmat?: string } = {}) {
  const st = useAplikasi();
  const [cari, setCari] = useState('');
  const [detailId, setDetailId] = useState<string | null>(idUmat ?? null);
  const [form, setForm] = useState<{
    show: boolean; nama: string; jenisKelamin: string; tanggalLahir: string; agama: string;
    alamat: string; KUB: string; idKK: string; basisStasi: string; pendidikan: string;
    pekerjaan: string; golonganDarah: string; nik: string; telp: string; email: string; keterangan: string;
  }>({
    show: false, nama: '', jenisKelamin: 'Laki-laki', tanggalLahir: '', agama: 'Katolik',
    alamat: '', KUB: '', idKK: '', basisStasi: '', pendidikan: '', pekerjaan: '',
    golonganDarah: '', nik: '', telp: '', email: '', keterangan: '',
  });
  const { draftReady, draftRestored, clearDraft } = useFormDraft('form:umat:new', form, setForm, form.show);
  const [pesan, setPesan] = useState('');
  const [scanBaru, setScanBaru] = useState<File[]>([]);
  const [scanPrepared, setScanPrepared] = useState<Lampiran[]>([]);
  const [scanPreview, setScanPreview] = useState<string[]>([]);
  const [kategoriScan, setKategoriScan] = useState<'KTP' | 'KK' | 'KARTU_BAPTIS' | 'KOMUNI_PERTAMA' | 'KRISMA' | 'PERKAWINAN' | 'LAINNYA'>('KTP');
  const { draftRestored: scanDraftRestored, clearDraft: clearScanDraft } = useFormDraft('form:umat:new:scans', scanPrepared, setScanPrepared, form.show, scanPrepared.length > 0);
  const { clearDraft: clearCategoryDraft } = useFormDraft('form:umat:new:category', kategoriScan, setKategoriScan, form.show, scanPrepared.length > 0);
  useEffect(() => () => { scanPreview.forEach(url => URL.revokeObjectURL(url)); }, [scanPreview]);

  const daftarKUB = st.settings?.daftarKUB ?? [];
  const kkList = st.kk;

  const bukaForm = () => {
    setScanBaru([]); setScanPrepared([]); setScanPreview([]); setKategoriScan('KTP');
    setForm({
      show: true, nama: '', jenisKelamin: 'Laki-laki', tanggalLahir: '', agama: 'Katolik',
      alamat: '', KUB: '', idKK: '', basisStasi: '', pendidikan: '', pekerjaan: '',
      golonganDarah: '', nik: '', telp: '', email: '', keterangan: '',
    });
  };

  const daftar = st.umat.filter((u) =>
    u.nama.toLowerCase().includes(cari.toLowerCase()) ||
    u.id.toLowerCase().includes(cari.toLowerCase()) ||
    u.KUB.toLowerCase().includes(cari.toLowerCase())
  );

  const tambahUmat = async () => {
    if (!form.nama.trim()) { setPesan('Nama wajib diisi.'); return; }
    if (!form.KUB) { setPesan('KUB wajib dipilih.'); return; }
    try {
      if (scanBaru.length && scanPrepared.length !== scanBaru.length) throw new Error('Semua hasil kompresi scan harus siap sebelum menyimpan. Pilih ulang dokumen yang belum selesai.');
      if (scanPrepared.length > 20) throw new Error('Maksimal 20 scan per pendaftaran. Tambahkan sisanya setelah profil Umat tersimpan.');
      const lampiran = scanPrepared.map(item => ({
        ...item,
        kategoriDokumen: kategoriScan,
        sumberData: 'UNGGAH' as const,
        statusVerifikasi: 'MENUNGGU' as const,
        catatanVerifikasi: 'Dokumen umat baru menunggu pemeriksaan petugas.',
      }));
      const u: Umat = {
        id: '', idKK: form.idKK, nama: form.nama.trim(), jenisKelamin: form.jenisKelamin as 'Laki-laki' | 'Perempuan',
        tanggalLahir: form.tanggalLahir, agama: form.agama, status: 'Aktif', KUB: form.KUB, alamat: form.alamat, basisStasi: form.basisStasi,
        pendidikan: form.pendidikan, pekerjaan: form.pekerjaan, golonganDarah: form.golonganDarah,
        nik: form.nik, telp: form.telp, email: form.email, keterangan: form.keterangan, lampiran,
      };
      st.tambahUmat(u);
      const createdId = useAplikasi.getState().umat.at(-1)?.id ?? '';
      try { await persistensiAktif().simpan(snapshotDari(useAplikasi.getState())); }
      catch (saveError) {
        setForm(current => ({ ...current, show: false }));
        setScanBaru([]); setScanPrepared([]); setScanPreview([]);
        setPesan(`Umat ${createdId} sudah ditambahkan ke data sesi; sinkronisasi penyimpanan belum terkonfirmasi: ${saveError instanceof Error ? saveError.message : String(saveError)}. Jangan kirim ulang; periksa status simpan.`);
        return;
      }
      await Promise.all([clearDraft(), clearScanDraft(), clearCategoryDraft()]);
      setForm({
        show: false, nama: '', jenisKelamin: 'Laki-laki', tanggalLahir: '', agama: 'Katolik',
        alamat: '', KUB: '', idKK: '', basisStasi: '', pendidikan: '', pekerjaan: '',
        golonganDarah: '', nik: '', telp: '', email: '', keterangan: '',
      });
      let uploadedScans = 0;
      let metadataCleanupFailed = false;
      const failedScans: Array<{ item: Lampiran; reason: string }> = [];
      for (const item of lampiran) {
        try {
          await uploadSourceDocumentForUmat(createdId, item, kategoriScan);
          uploadedScans += 1;
        } catch (error) {
          failedScans.push({ item, reason: error instanceof Error ? error.message : String(error) });
        }
      }
      if (failedScans.length) {
        st.ubahUmat(createdId, {
          lampiran: failedScans.map(({ item, reason }) => ({
            ...item,
            storageStatus: 'FAILED' as const,
            storageError: reason,
          })),
        });
        try { await persistensiAktif().simpan(snapshotDari(useAplikasi.getState())); }
        catch { metadataCleanupFailed = true; }
      } else if (lampiran.length) {
        // The audited source-document registry now owns these scans. Remove
        // duplicate generic lampiran metadata while retaining the private
        // source object and its pending human-review relationship.
        st.ubahUmat(createdId, { lampiran: [] });
        try { await persistensiAktif().simpan(snapshotDari(useAplikasi.getState())); }
        catch { metadataCleanupFailed = true; }
      }
      setScanBaru([]); setScanPrepared([]); setScanPreview([]);
      if (!lampiran.length) {
        setPesan('Umat ' + form.nama + ' ditambahkan.');
      } else if (failedScans.length) {
        setPesan(`Umat ${createdId} tersimpan. ${uploadedScans}/${lampiran.length} scan berhasil masuk antrean dokumen privat; ${failedScans.length} scan gagal dan tetap tersimpan lokal. Buka Kartu Umat untuk mengunggah ulang scan yang tertunda.${metadataCleanupFailed ? ' Sinkronisasi metadata lampiran tertunda; jangan buat ulang Umat ini.' : ''}`);
      } else {
        setPesan(`Umat ${createdId} dan ${uploadedScans} scan berhasil disimpan ke penyimpanan privat. Semua dokumen menunggu verifikasi petugas; OCR tidak wajib.${metadataCleanupFailed ? ' Pembersihan metadata lampiran lokal belum tersinkron; jangan buat ulang Umat ini.' : ''}`);
      }
      setTimeout(() => setPesan(''), 8000);
    } catch (err) {
      setPesan('Gagal menyimpan umat/scan: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  const hapus = (id: string) => {
    if (!confirm(`Hapus umat ${id}?`)) return;
    st.hapusUmat(id);
    setDetailId(null);
  };

  const ubahKK = (id: string, idKK: string) => {
    st.ubahUmat(id, { idKK });
  };

  return (
    <div className="page-card page-card--wide">
      <div className="cluster" style={{ marginBottom: 14, gap: 8 }}>
        <input
          className="field__control"
          type="search"
          aria-label="Cari Umat berdasarkan nama, ID, atau KUB"
          placeholder="Cari nama, ID, atau KUB…"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          style={{ width: 260 }}
        />
        <button className="btn btn--primary" onClick={bukaForm}>
          Tambah Umat
        </button>
        <span className="muted">{daftar.length} dari {st.umat.length} umat ditampilkan</span>
      </div>

      {form.show && (draftRestored || scanDraftRestored) && <p className="msg-info" role="status">Draft Umat dan scan sebelumnya dipulihkan dari IndexedDB perangkat ini. Periksa kembali lampiran sebelum menyimpan.</p>}
      {form.show && !draftReady && <p className="muted" role="status">Memeriksa draft tersimpan…</p>}
      {form.show && (
        <div className="card">
          <div className="card__header">
            <div className="card__title">Tambah Umat Baru</div>
          </div>
          <div className="card__body">
            <div className="form-grid form-grid--2">
              <Field label="Nama lengkap" required>
                <input
                  className="field__control"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Nama lengkap"
                />
              </Field>
              <Field label="Jenis Kelamin">
                <select className="field__control" value={form.jenisKelamin} onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as 'Laki-laki' | 'Perempuan' })}>
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </Field>
              <Field label="Tanggal Lahir">
                <input
                  className="field__control"
                  type="text"
                  value={form.tanggalLahir}
                  onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                  placeholder="dd/MM/yyyy"
                />
              </Field>
              <Field label="Agama">
                <select className="field__control" value={form.agama} onChange={(e) => setForm({ ...form, agama: e.target.value })}>
                  {['Katolik', 'Kristen Lain', 'Islam', 'Hindu', 'Buddha', 'Konghucu', 'Lain-lain'].map((agama) => <option key={agama} value={agama}>{agama}</option>)}
                </select>
              </Field>
              <Field label="KUB" required>
                <select className="field__control" value={form.KUB} onChange={(e) => setForm({ ...form, KUB: e.target.value })}>
                  <option value="">-- Pilih KUB --</option>
                  {daftarKUB.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </Field>
              <Field label="KK">
                <select className="field__control" value={form.idKK} onChange={(e) => setForm({ ...form, idKK: e.target.value })}>
                  <option value="">-- Tidak ada KK --</option>
                  {kkList.map((k) => <option key={k.id} value={k.id}>{k.id} · {k.namaKepalaKeluarga}</option>)}
                </select>
              </Field>
              <Field label="Basis/Stasi">
                <input className="field__control" value={form.basisStasi} onChange={(e) => setForm({ ...form, basisStasi: e.target.value })} />
              </Field>
              <Field label="Pendidikan Terakhir">
                <input className="field__control" value={form.pendidikan} onChange={(e) => setForm({ ...form, pendidikan: e.target.value })} />
              </Field>
              <Field label="Profesi">
                <input className="field__control" value={form.pekerjaan} onChange={(e) => setForm({ ...form, pekerjaan: e.target.value })} />
              </Field>
              <Field label="Golongan Darah">
                <input className="field__control" value={form.golonganDarah} onChange={(e) => setForm({ ...form, golonganDarah: e.target.value })} placeholder="A/B/AB/O" />
              </Field>
              <Field label="NIK (opsional)">
                <input className="field__control" value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })} />
              </Field>
              <Field label="Telp/HP">
                <input className="field__control" value={form.telp} onChange={(e) => setForm({ ...form, telp: e.target.value })} />
              </Field>
              <Field label="Email">
                <input className="field__control" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
              <Field label="Keterangan">
                <input className="field__control" value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} />
              </Field>
              <Field label="Scan dokumen umat baru (opsional)" className="field--full">
                <select className="field__control" value={kategoriScan} onChange={e => setKategoriScan(e.target.value as typeof kategoriScan)}>
                  <option value="KTP">KTP</option><option value="KK">Kartu Keluarga</option>
                  <option value="KARTU_BAPTIS">Kartu Baptis</option><option value="KOMUNI_PERTAMA">Komuni Pertama</option>
                  <option value="KRISMA">Krisma</option><option value="PERKAWINAN">Perkawinan</option><option value="LAINNYA">Lainnya</option>
                </select>
                <input className="field__control" type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={async e => {
                    const files=Array.from(e.target.files ?? []);
                    setScanBaru(files); setScanPrepared([]); setScanPreview([]); setPesan('');
                    if (!files.length) return;
                    try {
                      if (files.length > 20) throw new Error('Maksimal 20 scan per pendaftaran. Tambahkan sisanya setelah profil Umat tersimpan.');
                      const prepared: Lampiran[] = [];
                      // Process sequentially to avoid decoding many large scans at once.
                      for (const file of files) {
                        prepared.push(await buatLampiranDariFile(file, {
                          kategoriDokumen: kategoriScan, sumberData: 'UNGGAH',
                          catatanVerifikasi: 'Dokumen umat baru menunggu pemeriksaan petugas.',
                        }));
                      }
                      const total = prepared.reduce((sum,item)=>sum+item.ukuran,0);
                      if (total > 40 * 1024 * 1024) throw new Error('Total turunan seluruh scan melebihi 40 MB. Bagi unggahan menjadi beberapa tahap.');
                      setScanPrepared(prepared);
                      setScanPreview(prepared.filter(item=>item.tipe.startsWith('image/')&&item.data).map(item=>URL.createObjectURL(new Blob([item.data!],{type:item.tipe}))));
                      setPesan(`${prepared.length} turunan scan siap. Semua file pada pilihan ini memakai kategori ${kategoriScan}; periksa pratinjau sebelum menyimpan.`);
                    } catch (error) {
                      setScanBaru([]); setScanPrepared([]); setScanPreview([]);
                      setPesan(error instanceof Error ? error.message : String(error));
                    }
                  }} />
                <small className="muted">Gambar sumber hingga 100 MB dikompresi otomatis menjadi lampiran maksimal 2 MB. PDF tidak dikompresi dan dibatasi 2 MB. OCR tidak wajib; hasil tetap menunggu verifikasi petugas.</small>
                {scanPreview.map((url,index) => <img key={url} src={url} alt={`Pratinjau scan umat baru ${index+1}`} style={{ maxWidth:'100%', maxHeight:220, objectFit:'contain', marginRight:8 }} />)}
                {scanBaru.length > 0 && <small className="muted">{scanBaru.length} file sumber ({(scanBaru.reduce((sum,file)=>sum+file.size,0)/1024/1024).toFixed(2)} MB) · {scanPrepared.length} turunan siap ({(scanPrepared.reduce((sum,item)=>sum+item.ukuran,0)/1024/1024).toFixed(2)} MB)</small>}
              </Field>
              <Field label="Alamat" className="field--full">
                <input
                  className="field__control"
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  placeholder="Alamat"
                />
              </Field>
            </div>
            <div className="cluster" style={{ marginTop: 10 }}>
              <button className="btn btn--primary" onClick={tambahUmat}>
                Simpan
              </button>
              <button className="btn btn--ghost" onClick={() => setForm({ ...form, show: false })}>
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
      {pesan && <p role="status" className="msg-ok">{pesan}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nama</th>
              <th>JK</th>
              <th>KUB</th>
              <th>KK</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {daftar.map((u) => (
              <tr
                key={u.id}
                style={{ cursor: 'pointer' }}
                onClick={() => gotoRute({ layar: 'umat', id: u.id })}
              >

                <td className="mono tabular">{u.id}</td>
                <td><PersonLink id={u.id} nama={u.nama ?? '(tanpa nama)'}>{u.nama || '(tanpa nama)'}</PersonLink></td>
                <td>{u.jenisKelamin}</td>
                <td>{u.KUB || '—'}</td>
                <td>{u.idKK || '—'}</td>
                <td><span className="badge badge--status">{statusEfektifUmat(u, st.statusAdministratifById[u.id] ?? null)}</span></td>
                <td className="cluster" style={{ gap: 4 }}>
                  <select
                    className="field__control"
                    style={{ fontSize: '0.75rem', padding: '2px 6px', minHeight: 'auto' }}
                    value={u.idKK}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => { e.stopPropagation(); ubahKK(u.id, e.target.value); }}
                  >
                    <option value="">—</option>
                    {kkList.map((k) => <option key={k.id} value={k.id}>{k.id}</option>)}
                  </select>
                  <button
                    className="btn btn--ghost btn--sm"
                    onClick={(e) => { e.stopPropagation(); hapus(u.id); }}
                  >
                    Hapus
                  </button>

                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {daftar.length === 0 && <p className="muted" style={{ textAlign: 'center', padding: 16 }}>Tidak ada umat yang cocok.</p>}
      </div>

      {detailId && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card__header">
            <div className="card__title">Detail Umat</div>
            <button className="btn btn--ghost btn--sm" onClick={() => setDetailId(null)}>
              Tutup
            </button>
          </div>
          <div className="card__body">
            <KartuDetail id={detailId} />
          </div>
        </div>
      )}
    </div>
  );
}

function KartuDetail({ id }: { id: string }) {
  const st = useAplikasi();
  const u = st.umat.find((x) => x.id === id);
  const [adminStatus, setAdminStatus] = useState<{ status: 'AKTIF' | 'NONAKTIF'; kategori_alasan: string; alasan: string; tanggal_efektif: string } | null>(null);
  const [adminHistory, setAdminHistory] = useState<Array<{ aksi: string; actor: string; created_at: string; sebelum: unknown; sesudah: unknown }>>([]);
  const [adminForm, setAdminForm] = useState({ status: 'AKTIF', kategoriAlasan: 'KEPUTUSAN ADMINISTRATIF', alasan: '', tanggalEfektif: new Date().toISOString().slice(0, 10) });
  const [adminLoading, setAdminLoading] = useState(true);
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminMessage, setAdminMessage] = useState('');
  useEffect(() => {
    let active = true;
    fetch(`/api/umat-status?idUmat=${encodeURIComponent(id)}`, { credentials: 'same-origin' })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Status administratif belum tersedia.');
        if (!active) return;
        setAdminStatus(data.current);
        useAplikasi.getState().setStatusAdministratif(id, data.current ? { status: data.current.status, kategoriAlasan: data.current.kategori_alasan, alasan: data.current.alasan, tanggalEfektif: String(data.current.tanggal_efektif).slice(0,10), updatedBy: data.current.updated_by, updatedAt: data.current.updated_at } : null);
        setAdminHistory(data.history || []);
        if (data.current) setAdminForm({
          status: data.current.status,
          kategoriAlasan: data.current.kategori_alasan,
          alasan: data.current.alasan,
          tanggalEfektif: String(data.current.tanggal_efektif).slice(0, 10),
        });
        setAdminMessage('');
      })
      .catch(error => { if (active) setAdminMessage(error instanceof Error ? error.message : String(error)); })
      .finally(() => { if (active) setAdminLoading(false); });
    return () => { active = false; };
  }, [id]);
  const simpanStatusAdministratif = async () => {
    if (!adminForm.alasan.trim()) { setAdminMessage('Alasan wajib diisi.'); return; }
    setAdminSaving(true); setAdminMessage('');
    try {
      const response = await fetch('/api/umat-status', {
        method: 'PATCH', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': crypto.randomUUID() },
        body: JSON.stringify({ idUmat: id, status: adminForm.status, kategoriAlasan: adminForm.kategoriAlasan, alasan: adminForm.alasan, tanggalEfektif: adminForm.tanggalEfektif }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal menyimpan status administratif.');
      const refreshed = await fetch(`/api/umat-status?idUmat=${encodeURIComponent(id)}`, { credentials: 'same-origin' });
      const latest = await refreshed.json();
      if (!refreshed.ok) throw new Error(latest.error || 'Status tersimpan, tetapi riwayat gagal dimuat.');
      setAdminStatus(latest.current);
      st.setStatusAdministratif(id, latest.current ? { status: latest.current.status, kategoriAlasan: latest.current.kategori_alasan, alasan: latest.current.alasan, tanggalEfektif: String(latest.current.tanggal_efektif).slice(0,10), updatedBy: latest.current.updated_by, updatedAt: latest.current.updated_at } : null);
      setAdminHistory(latest.history || []);
      setAdminMessage(data.idempotent ? 'Status sudah tercatat.' : 'Status administratif tersimpan dan riwayat tercatat.');
    } catch (error) { setAdminMessage(error instanceof Error ? error.message : String(error)); }
    finally { setAdminSaving(false); }
  };
  if (!u) return null;
  const peristiwa = st.peristiwa.filter((p) => p.idUmat === id).sort((a, b) => (b.tanggal ?? '').localeCompare(a.tanggal ?? ''));

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="cluster muted" style={{ gap: 12, flexWrap: 'wrap' }}>
        <span><b>{u.id}</b></span> ·
        <span>{u.jenisKelamin}</span> ·
        <span>{u.KUB || '—'}</span> ·
        <span>KK {u.idKK || '—'}</span>
      </div>
      <div className="muted">Lahir: {u.tanggalLahir || '—'} · Agama: {u.agama || '—'} · Alamat: {u.alamat || '—'}</div>
      <div className="muted">Status hasil peristiwa: <b>{u.status}</b></div>
      <section className="card" style={{ padding: 12, marginTop: 8 }}>
        <div className="card__title">Status administratif</div>
        <p className="muted">Terpisah dari status hasil peristiwa. Perubahan tidak menghapus atau mengubah riwayat sakramen/kependudukan.</p>
        {adminLoading ? <p className="muted">Memuat status administratif…</p> : (
          <>
            <p className="muted">Status saat ini: <b>{adminStatus?.status === 'NONAKTIF' ? 'Nonaktif' : adminStatus?.status === 'AKTIF' ? 'Aktif' : 'Belum ditetapkan'}</b>
              {adminStatus?.tanggal_efektif ? ` · Efektif ${adminStatus.tanggal_efektif}` : ''}
            </p>
            <div className="grid-form">
              <Field label="Status administratif">
                <select className="field__control" value={adminForm.status} onChange={e => setAdminForm({ ...adminForm, status: e.target.value })}>
                  <option value="AKTIF">Aktif</option>
                  <option value="NONAKTIF">Nonaktif</option>
                </select>
              </Field>
              <Field label="Kategori alasan">
                <select className="field__control" value={adminForm.kategoriAlasan} onChange={e => setAdminForm({ ...adminForm, kategoriAlasan: e.target.value })}>
                  <option value="KEPUTUSAN ADMINISTRATIF">Keputusan administratif</option>
                  <option value="PINDAH LINGKUNGAN">Pindah lingkungan</option>
                  <option value="KOREKSI DATA">Koreksi data</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </Field>
              <Field label="Tanggal efektif">
                <input className="field__control" type="date" value={adminForm.tanggalEfektif} onChange={e => setAdminForm({ ...adminForm, tanggalEfektif: e.target.value })} />
              </Field>
              <Field label="Alasan / catatan" className="field--full">
                <textarea className="field__control" rows={2} maxLength={1000} value={adminForm.alasan} onChange={e => setAdminForm({ ...adminForm, alasan: e.target.value })} />
              </Field>
            </div>
            <button className="btn btn--primary" disabled={adminSaving || adminLoading} onClick={() => void simpanStatusAdministratif()}>
              {adminSaving ? 'Menyimpan…' : 'Simpan status administratif'}
            </button>
          </>
        )}
        {adminMessage && <p className="muted" role="status">{adminMessage}</p>}
        {adminHistory.length > 0 && (
          <details style={{ marginTop: 8 }}>
            <summary>Riwayat perubahan ({adminHistory.length})</summary>
            <ul className="warning-list">
              {adminHistory.map(item => <li key={item.aksi + item.created_at}><b>{item.aksi}</b> · {item.actor} · {new Date(item.created_at).toLocaleString('id-ID')}</li>)}
            </ul>
          </details>
        )}
      </section>

      <div className="muted" style={{ fontWeight: 600, marginTop: 10, marginBottom: 6, borderBottom: '1px solid var(--color-border)', paddingBottom: 4 }}>
        Linimasa Peristiwa
      </div>
      {peristiwa.length === 0 ? (
        <p className="muted">Belum ada peristiwa.</p>
      ) : (
        <ul className="warning-list" style={{ paddingLeft: 0, listStyle: 'none' }}>
          {peristiwa.map((p) => {
            const sinkron = sinkronkanPeristiwa(p, st);
            return (
              <li key={p.id} className="warning-list__item">
                <span className="muted">{p.jenis}</span> ·
                <span className="muted">{p.tanggal || '(belum ada tanggal)'}</span> ·
                <span className="muted">{sinkron.nama}</span> ·
                <span className="muted">{p.keterangan || '—'}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
