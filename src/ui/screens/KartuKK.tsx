// ============================================================================
// Kartu KK — halaman detail satu keluarga, rute #/kk/:id (Fase 8 Â§4.10)
// ============================================================================

import { useState } from 'react';
import { useAplikasi, snapshotDari } from '../../state/store.ts';
import { persistensiAktif } from '../../state/autoSave.ts';
import PersonLink from '../components/PersonLink.tsx';
import Field from '../components/Field.tsx';
import MemberPicker from '../components/MemberPicker.tsx';
import LampiranList from '../components/LampiranList.tsx';
import { useFormDraft } from '../../state/formDrafts.ts';
import { parseTanggal } from '../../engine/tanggal.ts';



export default function KartuKK({ id }: { id: string }) {
  const st = useAplikasi();
  const kk = st.kk.find((k) => k.id === id);
  const [tambahOpen, setTambahOpen] = useState(false);
  const [editKKOpen, setEditKK] = useState(false);

  if (!kk) {
    return (
      <div className="page-card">
        <div className="empty-state">
          <h2 className="empty-state__title">Keluarga tidak ditemukan</h2>
          <p className="empty-state__body">KK dengan ID {id} tidak ada dalam data lingkungan.</p>
          <div className="cluster">
            <button className="btn btn--primary" onClick={() => (window.location.hash = '#/kk')}>
              Kembali ke Daftar KK
            </button>
          </div>
        </div>
      </div>
    );
  }

  const anggotaDasar = st.umat.filter((u) => u.idKK === id);
  const kepalaUmat = anggotaDasar.find((u) => u.nama === kk!.namaKepalaKeluarga);
  const headMale = kepalaUmat?.jenisKelamin === 'Laki-laki';
  function peranAnggota(u: typeof anggotaDasar[number]): number {
    if (u.nama === kk!.namaKepalaKeluarga || /kepala/i.test(u.statusHubunganKeluarga || '')) return 0;

    const hub = (u.statusHubunganKeluarga || '').toLowerCase();
    if (/istri|suami|pasangan/.test(hub)) return 1;
    if (headMale && u.jenisKelamin === 'Perempuan' && !/anak|child/.test(hub)) return 1;
    if (!headMale && u.jenisKelamin === 'Laki-laki' && !/anak|child/.test(hub)) return 1;
    return 2;
  }
  const anggota = [...anggotaDasar].sort((a, b) => {
    const ra = peranAnggota(a);
    const rb = peranAnggota(b);
    if (ra !== rb) return ra - rb;
    if (ra === 2) {
      const pa = parseTanggal(a.tanggalLahir);
      const pb = parseTanggal(b.tanggalLahir);
      if (pa && pb) {
        if (pa.y !== pb.y) return pa.y - pb.y;
        if (pa.m !== pb.m) return pa.m - pb.m;
        return pa.d - pb.d;
      }
      return (a.nama || '').localeCompare(b.nama || '');
    }
    return 0;
  });



  const hapusKK = async () => {
    const ya = await st.mintaKonfirmasi({
      judul: 'Hapus KK ini?',
      pesan: `KK ${kk.id} dan anggotanya akan dihapus. Anggota yang terhapus akan kehilangan tautan KK.`,
      labelKonfirmasi: 'Ya, hapus',
      tone: 'berbahaya',
    });
    if (!ya) return;
    st.hapusKk(kk.id);
    await persistensiAktif().simpan(snapshotDari(st));
    st.tampilkanPesan('KK dihapus.', 'ok');
    window.location.hash = '#/kk';
  };

  const simpanKK = async (patch: { nomorKK: string; namaKepalaKeluarga: string; alamat: string; KUB: string; rtRw?: string; kodePos?: string; desaKelurahan?: string; kecamatan?: string; kabupatenKota?: string; provinsi?: string; tanggalDikeluarkan?: string; basisStasi?: string; telp?: string; email?: string; statusPerkawinan?: string; tanggalInput?: string; keterangan?: string }) => {
    if (!patch.nomorKK.trim() || !patch.namaKepalaKeluarga.trim() || !patch.KUB) {
      st.tampilkanPesan('Nomor KK, nama kepala keluarga, dan KUB wajib diisi.', 'galat');
      return false;
    }
    const duplicate = st.kk.find(item => item.id !== kk.id && item.nomorKK.trim().toLowerCase() === patch.nomorKK.trim().toLowerCase());
    if (duplicate) {
      st.tampilkanPesan('Nomor KK sudah digunakan oleh keluarga ' + duplicate.id + '.', 'galat');
      return false;
    }
    st.ubahKk(kk.id, patch);
    await persistensiAktif().simpan(snapshotDari(useAplikasi.getState()));
    st.tampilkanPesan('Data KK disimpan.', 'ok');
    setEditKK(false);
    return true;
  };


  return (
    <div className="page-card">
      <div className="detail-header">
        <div>
          <h1 className="detail-header__title">Kartu Keluarga</h1>
          <div className="detail-header__meta">
            <span>ID {kk.id}</span>
            <span>Nomor KK: {kk.nomorKK || '—'}</span>
            <span>KUB: {kk.KUB || '—'}</span>
            <span>Anggota: {anggota.length}</span>
          </div>
          <div className="muted">Alamat: {kk.alamat || '—'}</div>
        </div>
        <div className="cluster" style={{ gap: 6 }}>
          <button className="btn btn--primary" onClick={() => setTambahOpen(true)}>
            + Tambah Anggota
          </button>
          <button className="btn btn--ghost" onClick={() => setEditKK(true)}>
            Edit Data KK
          </button>
          <button className="btn btn--ghost" onClick={() => window.print()}>
            Cetak/Preview PDF
          </button>


          <button className="btn btn--danger" onClick={hapusKK}>
            Hapus KK
          </button>
        </div>
      </div>

      <div className="detail-section">
        <div className="detail-section__header">
          <div className="detail-section__title">Data Keluarga (Kartu Keluarga)</div>
        </div>
        <div className="detail-section__body">
          <div className="form-grid form-grid--2">
            <div><span className="muted">ID KK</span><div className="mono tabular">{kk.id}</div></div>
            <div><span className="muted">Nomor KK</span><div className="mono tabular">{kk.nomorKK || '—'}</div></div>
            <div><span className="muted">Nama Kepala Keluarga</span><div>{kk.namaKepalaKeluarga || '—'}</div></div>
            <div><span className="muted">KUB</span><div>{kk.KUB || '—'}</div></div>
            <div className="field--full"><span className="muted">Alamat</span><div>{kk.alamat || '—'}</div></div>
            <div><span className="muted">RT/RW</span><div>{kk.rtRw || '—'}</div></div>
            <div><span className="muted">Kode Pos</span><div>{kk.kodePos || '—'}</div></div>
            <div><span className="muted">Desa/Kelurahan</span><div>{kk.desaKelurahan || '—'}</div></div>
            <div><span className="muted">Kecamatan</span><div>{kk.kecamatan || '—'}</div></div>
            <div><span className="muted">Kabupaten/Kota</span><div>{kk.kabupatenKota || '—'}</div></div>
            <div><span className="muted">Provinsi</span><div>{kk.provinsi || '—'}</div></div>
            <div><span className="muted">Tanggal Dikeluarkan</span><div>{kk.tanggalDikeluarkan || '—'}</div></div>
          </div>
        </div>
      </div>


      <div className="detail-section">
        <div className="detail-section__header">
          <div className="detail-section__title">Metadata Scan</div>
        </div>
        <div className="detail-section__body">
          <div className="form-grid form-grid--3">
            <div><span className="muted">File Sumber</span><div>{kk.fileSumber || kk.namaFileScan || '—'}</div></div>
            <div><span className="muted">Confidence OCR</span><div>{kk.confidenceOcr !== undefined ? `${Math.round(kk.confidenceOcr * 100)}%` : '—'}</div></div>
            <div className="field--full"><span className="muted">Catatan Verifikasi</span><div>{kk.catatanVerifikasi || '—'}</div></div>
          </div>
        </div>
      </div>

      <div className="detail-section">
        <div className="detail-section__header">
          <div className="detail-section__title">Anggota Keluarga</div>
        </div>
        <div className="detail-section__body">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Lengkap</th>
                  <th>NIK</th>
                  <th>JK</th>
                  <th>Tempat Lahir</th>
                  <th>Tanggal Lahir</th>
                  <th>Agama</th>
                  <th>Pendidikan</th>
                  <th>Pekerjaan</th>
                  <th>Gol. Darah</th>
                  <th>Status Perkawinan</th>
                  <th>Tgl. Kawin</th>
                  <th>Status Hubungan</th>
                  <th>Kewarganegaraan</th>
                  <th>Nama Ayah</th>
                  <th>Nama Ibu</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {anggota.map((u, index) => (
                  <tr key={u.id}>
                    <td>{index + 1}</td>
                    <td>
                      <PersonLink id={u.id} nama={u.nama ?? '(tanpa nama)'}>{u.nama || '(tanpa nama)'}</PersonLink>
                    </td>
                    <td className="mono tabular">{u.nik || '—'}</td>
                    <td>{u.jenisKelamin}</td>
                    <td>{u.tempatLahir || '—'}</td>
                    <td>{u.tanggalLahir || '—'}</td>
                    <td>{u.agama || '—'}</td>
                    <td>{u.pendidikan || '—'}</td>
                    <td>{u.pekerjaan || '—'}</td>
                    <td>{u.golonganDarah || '—'}</td>
                    <td>{u.statusPerkawinan || '—'}</td>
                    <td>{u.tanggalPerkawinan || '—'}</td>
                    <td>{u.statusHubunganKeluarga || '—'}</td>
                    <td>{u.kewarganegaraan || '—'}</td>
                    <td>{u.namaAyah || '—'}</td>
                    <td>{u.namaIbu || '—'}</td>
                    <td><span className="badge badge--status">{u.status}</span></td>
                    <td>
                      <button className="btn btn--ghost btn--sm" onClick={() => (window.location.hash = `#/umat/${u.id}`)}>
                        Buka
                      </button>
                    </td>
                  </tr>
                ))}
                {anggota.length === 0 && (
                  <tr><td colSpan={18} style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>Belum ada anggota.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="detail-section">
        <div className="detail-section__header">
          <div className="detail-section__title">Lampiran</div>
        </div>
        <div className="detail-section__body">
          <LampiranList entitas="kk" idEntitas={kk.id} lampiran={kk.lampiran ?? []} />
        </div>
      </div>

      {tambahOpen && (
        <MemberPicker idKK={kk.id} onClose={() => setTambahOpen(false)} onSelesai={() => st.tampilkanPesan('Anggota ditambahkan.', 'ok')} />
      )}
      {editKKOpen && (
        <EditKKForm kk={kk} daftarKUB={st.settings?.daftarKUB ?? []} onSelesai={simpanKK} onClose={() => setEditKK(false)} />
      )}

    </div>
  );
}

type FamilyPatch = { nomorKK: string; namaKepalaKeluarga: string; alamat: string; KUB: string; rtRw: string; kodePos: string; desaKelurahan: string; kecamatan: string; kabupatenKota: string; provinsi: string; tanggalDikeluarkan: string; basisStasi: string; telp: string; email: string; statusPerkawinan: string; tanggalInput: string; keterangan: string };

function EditKKForm({ kk, daftarKUB, onSelesai, onClose }: { kk: { id: string; nomorKK: string; namaKepalaKeluarga: string; alamat: string; KUB: string; rtRw?: string; kodePos?: string; desaKelurahan?: string; kecamatan?: string; kabupatenKota?: string; provinsi?: string; tanggalDikeluarkan?: string; basisStasi?: string; telp?: string; email?: string; statusPerkawinan?: string; tanggalInput?: string; keterangan?: string }; daftarKUB: string[]; onSelesai: (p: FamilyPatch) => Promise<boolean>; onClose: () => void }) {

  const [form, setForm] = useState<FamilyPatch>({
    nomorKK: kk.nomorKK, namaKepalaKeluarga: kk.namaKepalaKeluarga, alamat: kk.alamat, KUB: kk.KUB,
    rtRw: kk.rtRw ?? '', kodePos: kk.kodePos ?? '', desaKelurahan: kk.desaKelurahan ?? '',
    kecamatan: kk.kecamatan ?? '', kabupatenKota: kk.kabupatenKota ?? '', provinsi: kk.provinsi ?? '',
    tanggalDikeluarkan: kk.tanggalDikeluarkan ?? '', basisStasi: kk.basisStasi ?? '', telp: kk.telp ?? '', email: kk.email ?? '',
    statusPerkawinan: kk.statusPerkawinan ?? '', tanggalInput: kk.tanggalInput ?? '', keterangan: kk.keterangan ?? '',
  });
  const { draftRestored, clearDraft } = useFormDraft('form:kk:edit:' + kk.id, form, setForm);
  const tutup = async () => { await clearDraft(); onClose(); };
  const simpan = async () => { if (await onSelesai(form)) await clearDraft(); };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card__header">
        <div className="card__title">Edit Data KK</div>
        <button className="btn btn--ghost btn--sm" onClick={() => void tutup()}>
          Tutup
        </button>
      </div>
      <div className="card__body">
        {draftRestored && <p className="msg-info" role="status">Draft perubahan KK dipulihkan dari perangkat ini.</p>}
        <div className="form-grid form-grid--2">
          <Field label="Nomor KK" htmlFor="kk-edit-nomor" required>
            <input id="kk-edit-nomor" className="field__control" value={form.nomorKK} onChange={(e) => setForm({ ...form, nomorKK: e.target.value })} />
          </Field>
          <Field label="Kepala Keluarga" htmlFor="kk-edit-head" required>
            <input id="kk-edit-head" className="field__control" value={form.namaKepalaKeluarga} onChange={(e) => setForm({ ...form, namaKepalaKeluarga: e.target.value })} />
          </Field>
          <Field label="Alamat" htmlFor="kk-edit-address" className="field--full">
            <input id="kk-edit-address" className="field__control" value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} />
          </Field>
          <Field label="KUB" htmlFor="kk-edit-kub">
            <select id="kk-edit-kub" className="field__control" value={form.KUB} onChange={(e) => setForm({ ...form, KUB: e.target.value })}>
              <option value="">-- Pilih KUB --</option>
              {daftarKUB.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>

          </Field>
          <Field label="RT/RW" htmlFor="kk-edit-rtrw"><input id="kk-edit-rtrw" className="field__control" value={form.rtRw} onChange={e => setForm({ ...form, rtRw:e.target.value })} /></Field>
          <Field label="Kode Pos" htmlFor="kk-edit-postcode"><input id="kk-edit-postcode" className="field__control" value={form.kodePos} onChange={e => setForm({ ...form, kodePos:e.target.value })} /></Field>
          <Field label="Desa/Kelurahan" htmlFor="kk-edit-village"><input id="kk-edit-village" className="field__control" value={form.desaKelurahan} onChange={e => setForm({ ...form, desaKelurahan:e.target.value })} /></Field>
          <Field label="Kecamatan" htmlFor="kk-edit-district"><input id="kk-edit-district" className="field__control" value={form.kecamatan} onChange={e => setForm({ ...form, kecamatan:e.target.value })} /></Field>
          <Field label="Kabupaten/Kota" htmlFor="kk-edit-city"><input id="kk-edit-city" className="field__control" value={form.kabupatenKota} onChange={e => setForm({ ...form, kabupatenKota:e.target.value })} /></Field>
          <Field label="Provinsi" htmlFor="kk-edit-province"><input id="kk-edit-province" className="field__control" value={form.provinsi} onChange={e => setForm({ ...form, provinsi:e.target.value })} /></Field>
          <Field label="Tanggal Dikeluarkan" htmlFor="kk-edit-issued"><input id="kk-edit-issued" className="field__control" value={form.tanggalDikeluarkan} onChange={e => setForm({ ...form, tanggalDikeluarkan:e.target.value })} placeholder="dd/MM/yyyy" /></Field>
          <Field label="Basis/Stasi" htmlFor="kk-edit-base"><input id="kk-edit-base" className="field__control" value={form.basisStasi} onChange={e => setForm({ ...form, basisStasi:e.target.value })} /></Field>
          <Field label="Telp/HP" htmlFor="kk-edit-phone"><input id="kk-edit-phone" className="field__control" value={form.telp} onChange={e => setForm({ ...form, telp:e.target.value })} /></Field>
          <Field label="Email" htmlFor="kk-edit-email"><input id="kk-edit-email" type="email" className="field__control" value={form.email} onChange={e => setForm({ ...form, email:e.target.value })} /></Field>
          <Field label="Status Perkawinan" htmlFor="kk-edit-marital"><select id="kk-edit-marital" className="field__control" value={form.statusPerkawinan} onChange={e => setForm({ ...form, statusPerkawinan:e.target.value })}><option value="">— Belum diisi —</option>{['Keduanya Katolik','Katolik dan Katekumen','Katolik dan Kristen Lain','Katolik dan Non-Kristen'].map(value=><option key={value} value={value}>{value}</option>)}</select></Field>
          <Field label="Tanggal Input" htmlFor="kk-edit-created"><input id="kk-edit-created" className="field__control" value={form.tanggalInput} onChange={e => setForm({ ...form, tanggalInput:e.target.value })} placeholder="dd/MM/yyyy" /></Field>
          <Field label="Keterangan" htmlFor="kk-edit-note"><input id="kk-edit-note" className="field__control" value={form.keterangan} onChange={e => setForm({ ...form, keterangan:e.target.value })} /></Field>
        </div>
        <div className="cluster" style={{ marginTop: 10 }}>
          <button className="btn btn--primary" onClick={() => void simpan()}>
            Simpan
          </button>
          <button className="btn btn--ghost" onClick={() => void tutup()}>
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}

