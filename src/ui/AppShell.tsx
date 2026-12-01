// ============================================================================
// App Shell — sidebar, top bar, dan area konten tunggal (Fase 8 §4.4–4.8)
// ============================================================================

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAplikasi, type AplikasiState } from '../state/store.ts';
import { parseRute, gotoRute, judulRute, type Rute } from './router.ts';
import { logout } from '../auth/auth.ts';
import { MENU, itemAktif, penandaBadge } from './nav.ts';
import { installUnsavedChangesWarning } from './navigation-guards.ts';
import { focusFirstElement, installFocusTrap } from './focus-trap.ts';
import PageHeader from './components/PageHeader.tsx';
import GlobalSearch from './components/GlobalSearch.tsx';
import SaveStatus from './components/SaveStatus.tsx';
import Toast from './components/Toast.tsx';
import ConfirmDialog from './components/ConfirmDialog.tsx';
import UndoPanel from './components/UndoPanel.tsx';
import Home from './screens/Home.tsx';
import Settings from './screens/Settings.tsx';
import Umat from './screens/Umat.tsx';
import KartuUmat from './screens/KartuUmat.tsx';
import Kk from './screens/Kk.tsx';
import KartuKK from './screens/KartuKK.tsx';
import Peristiwa from './screens/Peristiwa.tsx';
import Rekap from './screens/Rekap.tsx';
import Ekspor from './screens/Ekspor.tsx';
import Cadangan from './screens/Cadangan.tsx';
import Perubahan from './screens/Perubahan.tsx';
import Penanda from './screens/Penanda.tsx';
import Duplikat from './screens/Duplikat.tsx';
import Impor from './screens/Impor.tsx';
import ModeTabel from './screens/ModeTabel.tsx';
import OcrNeedsReview from './screens/OcrNeedsReview.tsx';
import DocumentCenter from './screens/DocumentCenter.tsx';
import ConflictResolution from './screens/ConflictResolution.tsx';

export default function AppShell() {
  const st = useAplikasi();
  const [rute, setRute] = useState<Rute>(() => parseRute(window.location.hash));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compactNavigation, setCompactNavigation] = useState(
    () => window.matchMedia('(max-width: 1099px)').matches,
  );
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpenRef = useRef(false);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1099px)');
    const update = () => {
      setCompactNavigation(media.matches);
      if (!media.matches) setDrawerOpen(false);
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!drawerOpen || !compactNavigation || !sidebarRef.current) {
      if (drawerWasOpenRef.current && compactNavigation) menuButtonRef.current?.focus();
      drawerWasOpenRef.current = false;
      return;
    }
    drawerWasOpenRef.current = true;
    focusFirstElement(sidebarRef.current);
    return installFocusTrap(sidebarRef.current, () => setDrawerOpen(false));
  }, [drawerOpen, compactNavigation]);

  useEffect(() => {
    const onHash = () => setRute(parseRute(window.location.hash));
    window.addEventListener('hashchange', onHash);
    onHash();
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawerOpen) setDrawerOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onEsc);
    };
  }, [drawerOpen]);

  useEffect(() => installUnsavedChangesWarning(window, () => useAplikasi.getState().statusSimpan), []);

  const siap = st.settings !== null;

  const breadcrumbs: { label: string; rute?: Rute }[] = [];
  if (rute.layar !== 'beranda') breadcrumbs.push({ label: 'Beranda', rute: { layar: 'beranda' } });
  if (rute.layar === 'umat' || rute.layar === 'kk' || rute.layar === 'peristiwa' || rute.layar === 'penanda') {
    const induk: Rute =
      rute.layar === 'umat' ? { layar: 'umat' } :
      rute.layar === 'kk' ? { layar: 'kk' } :
      rute.layar === 'peristiwa' ? { layar: 'peristiwa' } : { layar: 'penanda' };
    breadcrumbs.push({ label: judulSingkat(induk), rute: induk });
  }
  if (rute.id) breadcrumbs.push({ label: rute.id });
  if (rute.jenis) breadcrumbs.push({ label: rute.jenis });

  const layar = layarDariRute(rute, st);

  return (
    <div className="app-shell">
      <a href="#konten-utama" className="skip-link">
        Lewati ke konten utama
      </a>

      <aside
        ref={sidebarRef}
        id="sidebar"
        className="app-sidebar"
        data-open={drawerOpen ? 'true' : 'false'}
        aria-label="Navigasi utama"
        role={compactNavigation && drawerOpen ? 'dialog' : undefined}
        aria-modal={compactNavigation && drawerOpen ? true : undefined}
        aria-hidden={compactNavigation && !drawerOpen ? true : undefined}
        inert={compactNavigation && !drawerOpen}
      >
        <div className="app-sidebar__brand">
          <div className="app-sidebar__brand-mark">A</div>
          <div>
            <div className="app-sidebar__brand-label">APPMI</div>
            <div className="app-sidebar__brand-env">
              {st.settings?.namaLingkungan || '—'} · {st.settings?.tahunStatistik ?? 2026}
            </div>
          </div>
        </div>
        <nav className="app-sidebar__nav nav" aria-label="Menu petugas">
          {MENU.map((grup) => (
            <div key={grup.label} className="nav__group">
              <div className="nav__group-label">{grup.label}</div>
              {grup.items.map((item) => {
                const aktif = itemAktif(item, rute);
                return (
                  <button
                    key={item.label}
                    type="button"
                    className={`nav__item ${aktif ? 'nav__item--active' : ''}`}
                    aria-current={aktif ? 'page' : undefined}
                    onClick={() => {
                      gotoRute(item.rute);
                      setDrawerOpen(false);
                    }}
                  >
                    {item.label}
                    {item.rute.layar === 'penanda' && (
                      <span className="nav__badge">{penandaBadge(st.penanda)[item.rute.jenis ?? ''] ?? 0}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="app-sidebar__footer">
          <div>Umat <b>{st.umat.length}</b> · KK <b>{st.kk.length}</b></div>
          <div style={{ fontSize: '0.75rem' }}>Terakhir tersimpan: <b>{st.terakhirTersimpan ?? 'belum'}</b></div>
        </div>
      </aside>

      <button
        className="app-sidebar__scrim"
        data-open={drawerOpen ? 'true' : 'false'}
        aria-label="Tutup navigasi"
        onClick={() => setDrawerOpen(false)}
      />

      <div className="app-main">
        <header className="app-topbar">
          <button
            ref={menuButtonRef}
            className="app-topbar__menu"
            aria-label={drawerOpen ? 'Tutup navigasi utama' : 'Buka navigasi utama'}
            aria-expanded={drawerOpen}
            aria-controls="sidebar"
            onClick={() => setDrawerOpen(!drawerOpen)}
          >
            ☰
          </button>
          <div className="app-topbar__search">
            <GlobalSearch />
          </div>
          <div className="app-topbar__meta">
            <div className="app-topbar__env">
              {st.settings?.namaLingkungan || '—'}
            </div>
            <SaveStatus />
            <button className="btn btn--ghost btn--sm" onClick={() => { void logout().then(() => window.location.reload()); }}>Keluar</button>
          </div>
        </header>

        <main className="page-content" id="konten-utama" data-page={rute.layar}>
          {(rute.layar !== 'beranda' || !siap) && <PageHeader
            breadcrumbs={breadcrumbs}
            judul={siap ? judulRute(rute) : 'Pengaturan Lingkungan'}
            deskripsi={siap ? undefined : 'Atur nama lingkungan dan daftar KUB sebelum menggunakan fitur lain.'}
          />}
          {!siap && rute.layar !== 'pengaturan' && rute.layar !== 'cadangan' ? (
            <div className="empty-state">
              <h2 className="empty-state__title">Nama lingkungan belum diatur</h2>
              <p className="empty-state__body">
                Atur nama lingkungan dan daftar KUB di Pengaturan terlebih dahulu. Data tersimpan otomatis ke IndexedDB setiap perubahan.
              </p>
              <div className="cluster">
                <button className="btn btn--primary" onClick={() => gotoRute({ layar: 'pengaturan' })}>
                  Buka Pengaturan
                </button>
              </div>
            </div>
          ) : (
            layar
          )}
          <Toast />
          <ConfirmDialog />
          {st.statusSimpan === 'ada-perubahan' && st.canUndo() ? <UndoPanel /> : null}
        </main>
      </div>
    </div>
  );
}

function judulSingkat(r: Rute): string {
  if (r.layar === 'umat') return 'Umat';
  if (r.layar === 'kk') return 'Keluarga (KK)';
  if (r.layar === 'peristiwa') return 'Peristiwa';
  return 'Perlu Ditindaklanjuti';
}

function layarDariRute(r: Rute, st: AplikasiState): ReactNode {
  switch (r.layar) {
    case 'beranda': return <Home />;
    case 'pengaturan': return <Settings />;
    case 'cadangan': return <Cadangan st={st} />;
    case 'modetabel': return <ModeTabel />;
    case 'umat': return r.id ? <KartuUmat id={r.id} tab={r.tab} /> : <Umat />;
    case 'kk': return r.id ? <KartuKK id={r.id} /> : <Kk />;
    case 'peristiwa': return <Peristiwa jenis={r.jenis} />;
    case 'rekap': return <Rekap st={st} />;
    case 'ekspor': return <Ekspor st={st} />;
    case 'impor': return <Impor />;
    case 'penanda': return <Penanda />;
    case 'duplikat': return <Duplikat />;
    case 'perubahan': return <Perubahan />;
    case 'document-center': return <DocumentCenter st={st} documentId={r.id} />;
    case 'ocr-review': return <OcrNeedsReview st={st} />;
    case 'rekonsiliasi': return <ConflictResolution />;
  }
}
