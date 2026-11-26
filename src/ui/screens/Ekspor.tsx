// ============================================================================
// Layar Ekspor — unduh file Excel hasil tambal template (Fase 3/2)
// ============================================================================

import { useState } from 'react';
import { type AplikasiState } from '../../state/store.ts';
import { patchTemplate, summarizeExport } from '../../export/template-patcher';

export default function Ekspor({ st }: { st: AplikasiState }) {
  const [siap, setSiap] = useState(false);
  const [pesan, setPesan] = useState('');
  const umatExport = st.umat.map(person => ({ ...person, statusAdministratif: st.statusAdministratifById[person.id] ?? null }));
  const ringkasan = summarizeExport(umatExport, st.kk, st.peristiwa, st.riwayat);
  const jumlahPeristiwa = st.peristiwa.length + st.riwayat.filter((item) =>
    !st.peristiwa.some((event) => event.jenis === 'PINDAH ALAMAT' && event.idUmat === item.idUmat && event.tanggal === item.tanggal)
  ).length;

  const unduh = async () => {
    setSiap(false);
    setPesan('Menyiapkan file Excel…');
    try {
      const res = await fetch('/template/Form_Statistik_Umat.xlsx');
      if (!res.ok) throw new Error('Template tidak ditemukan di /template/Form_Statistik_Umat.xlsx');
      const buffer = await res.arrayBuffer();
      const out = await patchTemplate(buffer, umatExport, st.kk, {
        namaLingkungan: st.settings?.namaLingkungan ?? '',
        daftarKUB: st.settings?.daftarKUB ?? [],
        tahunStatistik: st.settings?.tahunStatistik ?? 2026,
        tanggalAcuan: st.settings?.tanggalAcuan ?? '31/12/2026',
      }, st.peristiwa, st.riwayat);
      const blob = new Blob([out as unknown as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const namaLingkunganFile = (st.settings?.namaLingkungan ?? 'lingkungan').replace(/[\\/:*?"<>|]/g, '_').trim() || 'lingkungan';
      a.download = 'Statistik_Umat_' + namaLingkunganFile + '_' + new Date().toISOString().slice(0, 10) + '.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setPesan('File Excel berhasil diunduh: ' + ringkasan.umat + ' Umat, ' + ringkasan.kk + ' KK, dan ' + ringkasan.sheets.reduce((sum, item) => sum + item.records, 0) + ' baris data pada worksheet terkait.');
      setSiap(true);
    } catch (err) {
      setPesan('Gagal mengekspor: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  const siapTombol = Boolean(st.settings?.namaLingkungan);

  return (
    <div className="page-card page-card--wide">
      <p className="lead">
        Ekspor mengisi DATA UMAT, DATA KK, seluruh sheet peristiwa yang relevan, dan REKAP. KRISMA diringkas di DATA UMAT kolom Q:R; PINDAH ALAMAT masuk ke MUTASI. Struktur 17 worksheet dan rumus template dipertahankan.
      </p>
      <div className="card">
        <div className="card__header">
          <div className="card__title">Ekspor Workbook Statistik</div>
          <div className="card__subtitle">Template resmi 17 worksheet dibaca dari <code>/template/Form_Statistik_Umat.xlsx</code>. Struktur, rumus, filter, dan validasi dipertahankan serta diperiksa sebelum ekspor.</div>
        </div>
        <div className="card__body">
          <div className="cluster muted" style={{ fontSize: '0.875rem' }}>
            <span>Umat: {st.umat.length}</span> ·
            <span>KK: {st.kk.length}</span> ·
            <span>Peristiwa: {jumlahPeristiwa}</span> ·
            <span>Lingkungan: {st.settings?.namaLingkungan || '—'}</span>
          </div>
        </div>
        <div className="card__body">
          <strong>Prakiraan isi workbook</strong>
          <div className="cluster" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            {ringkasan.sheets.map((item) => <span className="chip" key={item.name}>{item.name}: {item.records}</span>)}
          </div>
          {ringkasan.warnings.length > 0 && <div className="msg-info" style={{ marginTop: 12 }}>
            <strong>Catatan kelengkapan data</strong>
            <ul>{ringkasan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
          </div>}
        </div>
        <div className="card__footer">
          <button
            className="btn btn--primary"
            onClick={unduh}
            disabled={!siapTombol}
          >
            Unduh File Excel
          </button>
        </div>
      </div>
      {pesan && <p className={siap ? 'msg-ok' : 'msg-error'}>{pesan}</p>}
      <p className="muted">
        Catatan: sebelum ekspor, atur nama lingkungan di Pengaturan. Nama lingkungan ditulis ke REKAP LINGKUNGAN!A5 dan kolom Lingkungan di setiap sheet.
      </p>
    </div>
  );
}
