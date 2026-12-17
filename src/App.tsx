import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, Plus, RefreshCw, X } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { BackupModal } from './components/BackupModal';
import { DashboardView } from './components/DashboardView';
import { LaporanKegiatanView } from './components/LaporanKegiatanView';
import { LaporanView } from './components/LaporanView';
import { LoginView } from './components/LoginView';
import { NotulenView } from './components/NotulenView';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { ProfilView } from './components/ProfilView';
import { Sidebar } from './components/Sidebar';
import { SuratTugasView } from './components/SuratTugasView';
import { SuratView } from './components/SuratView';
import { INITIAL_PUSKESMAS_PROFILE } from './data/initialData';
import type {
  EmployeeUser,
  LaporanKegiatanRecord,
  LaporanRapatRecord,
  ModuleTab,
  NotulenRecord,
  PrintDocumentPayload,
  PuskesmasArchiveStore,
  PuskesmasProfile,
  StatusRTL,
  SuratRecord,
  SuratTugasRecord,
} from './types/archive';
import {
  apiDeleteLaporan,
  apiDeleteLaporanKegiatan,
  apiDeleteNotulen,
  apiDeleteSurat,
  apiDeleteSuratTugas,
  apiFetchArchive,
  apiFetchProfile,
  apiImportArchive,
  apiLogout,
  apiResetArchive,
  apiSaveLaporan,
  apiSaveLaporanKegiatan,
  apiSaveNotulen,
  apiSaveProfile,
  apiSaveSurat,
  apiSaveSuratTugas,
  apiUpdateRtlStatus,
  setInMemoryAuthToken,
  setUnauthorizedHandler,
} from './utils/apiClient';

const EMPTY_STORE: PuskesmasArchiveStore = {
  notulen: [],
  laporan: [],
  surat: [],
  suratTugas: [],
  laporanKegiatan: [],
};

const TAB_LABELS: Record<ModuleTab, string> = {
  dashboard: 'Dasbor Terpadu',
  notulen: 'Notulen Rapat',
  laporan: 'Laporan Rapat',
  surat: 'Arsip Surat',
  surat_tugas: 'Surat Tugas',
  kegiatan: 'Laporan Kegiatan',
  profil: 'Profil & Pejabat',
};

const SYNC_INTERVAL_MS = 15_000;
const FOCUS_SYNC_THROTTLE_MS = 3_000;

export default function App() {
  const [currentUser, setCurrentUser] = useState<EmployeeUser | null>(null);
  const [store, setStore] = useState<PuskesmasArchiveStore>(EMPTY_STORE);
  const [profile, setProfile] = useState<PuskesmasProfile>(INITIAL_PUSKESMAS_PROFILE);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ModuleTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const lastSyncedAtRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);
  const pendingMutationsRef = useRef<number>(0);
  const mutationEpochRef = useRef<number>(0);

  const [selectedNotulenId, setSelectedNotulenId] = useState<string | null>(null);
  const [selectedLaporanId, setSelectedLaporanId] = useState<string | null>(null);
  const [selectedSuratId, setSelectedSuratId] = useState<string | null>(null);
  const [selectedSuratTugasId, setSelectedSuratTugasId] = useState<string | null>(null);
  const [selectedLaporanKegiatanId, setSelectedLaporanKegiatanId] = useState<string | null>(null);

  const [notulenPrefillSurat, setNotulenPrefillSurat] = useState<SuratRecord | null>(null);
  const [laporanPrefillNotulen, setLaporanPrefillNotulen] = useState<NotulenRecord | null>(null);
  const [kegiatanPrefillSuratTugas, setKegiatanPrefillSuratTugas] =
    useState<SuratTugasRecord | null>(null);

  const [notulenCreateSignal, setNotulenCreateSignal] = useState(0);
  const [laporanCreateSignal, setLaporanCreateSignal] = useState(0);
  const [suratCreateSignal, setSuratCreateSignal] = useState(0);
  const [suratTugasCreateSignal, setSuratTugasCreateSignal] = useState(0);
  const [laporanKegiatanCreateSignal, setLaporanKegiatanCreateSignal] = useState(0);

  const [printPayload, setPrintPayload] = useState<PrintDocumentPayload | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const clearSessionState = useCallback(() => {
    setInMemoryAuthToken(null);
    setCurrentUser(null);
    setStore(EMPTY_STORE);
    setProfile(INITIAL_PUSKESMAS_PROFILE);
    setAccountOpen(false);
    setBackupOpen(false);
    setPrintPayload(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSessionState);
    return () => setUnauthorizedHandler(null);
  }, [clearSessionState]);

  const loadArchiveData = useCallback(async (options?: { silent?: boolean }) => {
    const silent = Boolean(options?.silent);
    if (silent && (syncInFlightRef.current || pendingMutationsRef.current > 0)) {
      return;
    }

    const startEpoch = mutationEpochRef.current;
    syncInFlightRef.current = true;
    setIsSyncing(true);
    if (!silent) {
      setIsLoading(true);
    }

    try {
      const [remoteArchive, remoteProfile] = await Promise.all([
        apiFetchArchive(),
        apiFetchProfile().catch(() => null),
      ]);

      if (silent && (mutationEpochRef.current !== startEpoch || pendingMutationsRef.current > 0)) {
        return;
      }

      setStore((prev) =>
        JSON.stringify(prev) === JSON.stringify(remoteArchive) ? prev : remoteArchive
      );
      if (remoteProfile) {
        setProfile((prev) =>
          JSON.stringify(prev) === JSON.stringify(remoteProfile) ? prev : remoteProfile
        );
      }
      lastSyncedAtRef.current = Date.now();
      setApiError(null);
    } catch (err) {
      if (!silent) {
        setApiError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data arsip dari basis data D1.'
        );
      }
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const triggerSilentSyncIfDue = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastSyncedAtRef.current < FOCUS_SYNC_THROTTLE_MS) return;
      void loadArchiveData({ silent: true });
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadArchiveData({ silent: true });
      }
    }, SYNC_INTERVAL_MS);

    document.addEventListener('visibilitychange', triggerSilentSyncIfDue);
    window.addEventListener('focus', triggerSilentSyncIfDue);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', triggerSilentSyncIfDue);
      window.removeEventListener('focus', triggerSilentSyncIfDue);
    };
  }, [currentUser, loadArchiveData]);

  const runTrackedMutation = async (fn: () => Promise<void>) => {
    mutationEpochRef.current += 1;
    pendingMutationsRef.current += 1;
    try {
      await fn();
      lastSyncedAtRef.current = Date.now();
    } finally {
      pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
    }
  };

  const handleLoginSuccess = (token: string, user: EmployeeUser) => {
    setInMemoryAuthToken(token);
    setCurrentUser(user);
    setActiveTab('dashboard');
    void loadArchiveData();
  };

  const handleLogout = async () => {
    try {
      await apiLogout();
    } finally {
      clearSessionState();
    }
  };

  if (!currentUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  const rtlAktifCount = store.notulen.reduce(
    (acc, n) => acc + n.tindakLanjut.filter((r) => r.status !== 'Selesai').length,
    0
  );

  const handleSaveNotulen = async (record: NotulenRecord) => {
    setStore((prev) => {
      const exists = prev.notulen.some((n) => n.id === record.id);
      const nextNotulen = exists
        ? prev.notulen.map((n) => (n.id === record.id ? record : n))
        : [record, ...prev.notulen];

      const nextSurat = record.linkedSuratId
        ? prev.surat.map((s) =>
            s.id === record.linkedSuratId ? { ...s, linkedNotulenId: record.id } : s
          )
        : prev.surat;

      return { ...prev, notulen: nextNotulen, surat: nextSurat };
    });

    try {
      await runTrackedMutation(() => apiSaveNotulen(record));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal menyimpan notulen ke server D1.');
    }
  };

  const handleDeleteNotulen = async (id: string) => {
    setStore((prev) => ({
      ...prev,
      notulen: prev.notulen.filter((n) => n.id !== id),
      surat: prev.surat.map((s) =>
        s.linkedNotulenId === id ? { ...s, linkedNotulenId: undefined } : s
      ),
      laporan: prev.laporan.map((l) =>
        l.notulenId === id ? { ...l, notulenId: undefined } : l
      ),
    }));
    if (selectedNotulenId === id) setSelectedNotulenId(null);

    try {
      await runTrackedMutation(() => apiDeleteNotulen(id));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal menghapus notulen di server D1.');
    }
  };

  const handleSaveLaporan = async (record: LaporanRapatRecord) => {
    setStore((prev) => {
      const exists = prev.laporan.some((l) => l.id === record.id);
      const nextLaporan = exists
        ? prev.laporan.map((l) => (l.id === record.id ? record : l))
        : [record, ...prev.laporan];
      return { ...prev, laporan: nextLaporan };
    });

    try {
      await runTrackedMutation(() => apiSaveLaporan(record));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal menyimpan laporan ke server D1.');
    }
  };

  const handleDeleteLaporan = async (id: string) => {
    setStore((prev) => ({
      ...prev,
      laporan: prev.laporan.filter((l) => l.id !== id),
    }));
    if (selectedLaporanId === id) setSelectedLaporanId(null);

    try {
      await runTrackedMutation(() => apiDeleteLaporan(id));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal menghapus laporan di server D1.');
    }
  };

  const handleSaveSurat = async (record: SuratRecord) => {
    setStore((prev) => {
      const exists = prev.surat.some((s) => s.id === record.id);
      const nextSurat = exists
        ? prev.surat.map((s) => (s.id === record.id ? record : s))
        : [record, ...prev.surat];

      const nextNotulen = record.linkedNotulenId
        ? prev.notulen.map((n) =>
            n.id === record.linkedNotulenId ? { ...n, linkedSuratId: record.id } : n
          )
        : prev.notulen;

      return { ...prev, surat: nextSurat, notulen: nextNotulen };
    });

    try {
      await runTrackedMutation(() => apiSaveSurat(record));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal menyimpan surat ke server D1.');
    }
  };

  const handleDeleteSurat = async (id: string) => {
    setStore((prev) => ({
      ...prev,
      surat: prev.surat.filter((s) => s.id !== id),
      notulen: prev.notulen.map((n) =>
        n.linkedSuratId === id ? { ...n, linkedSuratId: undefined } : n
      ),
    }));
    if (selectedSuratId === id) setSelectedSuratId(null);

    try {
      await runTrackedMutation(() => apiDeleteSurat(id));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal menghapus surat di server D1.');
    }
  };

  const handleSaveSuratTugas = async (record: SuratTugasRecord) => {
    setStore((prev) => {
      const currentList = prev.suratTugas ?? [];
      const exists = currentList.some((st) => st.id === record.id);
      const nextList = exists
        ? currentList.map((st) => (st.id === record.id ? record : st))
        : [record, ...currentList];
      return { ...prev, suratTugas: nextList };
    });

    try {
      await runTrackedMutation(() => apiSaveSuratTugas(record));
      setApiError(null);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Gagal menyimpan surat tugas ke server D1.'
      );
    }
  };

  const handleDeleteSuratTugas = async (id: string) => {
    setStore((prev) => ({
      ...prev,
      suratTugas: (prev.suratTugas ?? []).filter((st) => st.id !== id),
      laporanKegiatan: (prev.laporanKegiatan ?? []).map((lk) =>
        lk.suratTugasId === id ? { ...lk, suratTugasId: undefined } : lk
      ),
    }));
    if (selectedSuratTugasId === id) setSelectedSuratTugasId(null);

    try {
      await runTrackedMutation(() => apiDeleteSuratTugas(id));
      setApiError(null);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Gagal menghapus surat tugas di server D1.'
      );
    }
  };

  const handleSaveLaporanKegiatan = async (record: LaporanKegiatanRecord) => {
    setStore((prev) => {
      const currentList = prev.laporanKegiatan ?? [];
      const exists = currentList.some((lk) => lk.id === record.id);
      const nextList = exists
        ? currentList.map((lk) => (lk.id === record.id ? record : lk))
        : [record, ...currentList];
      return { ...prev, laporanKegiatan: nextList };
    });

    try {
      await runTrackedMutation(() => apiSaveLaporanKegiatan(record));
      setApiError(null);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Gagal menyimpan laporan kegiatan ke server D1.'
      );
    }
  };

  const handleDeleteLaporanKegiatan = async (id: string) => {
    setStore((prev) => ({
      ...prev,
      laporanKegiatan: (prev.laporanKegiatan ?? []).filter((lk) => lk.id !== id),
    }));
    if (selectedLaporanKegiatanId === id) setSelectedLaporanKegiatanId(null);

    try {
      await runTrackedMutation(() => apiDeleteLaporanKegiatan(id));
      setApiError(null);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Gagal menghapus laporan kegiatan di server D1.'
      );
    }
  };

  const handleUpdateRtlStatus = async (
    notulenId: string,
    rtlId: string,
    status: StatusRTL
  ) => {
    setStore((prev) => ({
      ...prev,
      notulen: prev.notulen.map((n) =>
        n.id === notulenId
          ? {
              ...n,
              updatedAt: new Date().toISOString(),
              tindakLanjut: n.tindakLanjut.map((rtl) =>
                rtl.id === rtlId ? { ...rtl, status } : rtl
              ),
            }
          : n
      ),
    }));

    try {
      await runTrackedMutation(() => apiUpdateRtlStatus(notulenId, rtlId, status));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal memperbarui status RTL di D1.');
    }
  };

  const handleImportStore = async (imported: PuskesmasArchiveStore) => {
    try {
      await runTrackedMutation(async () => {
        const fresh = await apiImportArchive(imported);
        setStore(fresh);
      });
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal mengimpor data ke server D1.');
    }
  };

  const handleResetSample = async () => {
    try {
      await runTrackedMutation(async () => {
        const fresh = await apiResetArchive();
        setStore(fresh);
      });
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal mengatur ulang data di server D1.');
    }
  };

  const handleSaveProfile = async (nextProfile: PuskesmasProfile) => {
    await runTrackedMutation(async () => {
      const saved = await apiSaveProfile(nextProfile);
      setProfile(saved);
    });
    setApiError(null);
  };

  const handleTriggerQuickCreate = (targetTab: Exclude<ModuleTab, 'dashboard' | 'profil'>) => {
    setActiveTab(targetTab);
    if (targetTab === 'notulen') setNotulenCreateSignal((c) => c + 1);
    if (targetTab === 'laporan') setLaporanCreateSignal((c) => c + 1);
    if (targetTab === 'surat') setSuratCreateSignal((c) => c + 1);
    if (targetTab === 'surat_tugas') setSuratTugasCreateSignal((c) => c + 1);
    if (targetTab === 'kegiatan') setLaporanKegiatanCreateSignal((c) => c + 1);
  };

  const handleCreateNotulenFromSurat = (surat: SuratRecord) => {
    setNotulenPrefillSurat(surat);
    setActiveTab('notulen');
    setNotulenCreateSignal((c) => c + 1);
  };

  const handleCreateLaporanFromNotulen = (notulen: NotulenRecord) => {
    setLaporanPrefillNotulen(notulen);
    setActiveTab('laporan');
    setLaporanCreateSignal((c) => c + 1);
  };

  const handleCreateLaporanKegiatanFromSuratTugas = (suratTugas: SuratTugasRecord) => {
    setKegiatanPrefillSuratTugas(suratTugas);
    setActiveTab('kegiatan');
    setLaporanKegiatanCreateSignal((c) => c + 1);
  };

  const primaryActionLabel =
    activeTab === 'surat'
      ? 'Catat Surat'
      : activeTab === 'laporan'
      ? 'Susun Laporan'
      : activeTab === 'surat_tugas'
      ? 'Buat Surat Tugas'
      : activeTab === 'kegiatan'
      ? 'Susun Kegiatan'
      : 'Buat Notulen';

  const handlePrimaryHeaderAction = () => {
    if (activeTab === 'surat') {
      handleTriggerQuickCreate('surat');
    } else if (activeTab === 'laporan') {
      handleTriggerQuickCreate('laporan');
    } else if (activeTab === 'surat_tugas') {
      handleTriggerQuickCreate('surat_tugas');
    } else if (activeTab === 'kegiatan') {
      handleTriggerQuickCreate('kegiatan');
    } else {
      handleTriggerQuickCreate('notulen');
    }
  };

  const suratTugasList = store.suratTugas ?? [];
  const laporanKegiatanList = store.laporanKegiatan ?? [];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        counts={{
          notulen: store.notulen.length,
          laporan: store.laporan.length,
          surat: store.surat.length,
          suratTugas: suratTugasList.length,
          kegiatan: laporanKegiatanList.length,
          rtlAktif: rtlAktifCount,
        }}
        currentUser={currentUser}
        namaPuskesmas={profile.namaPuskesmas}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden font-medium text-slate-500 sm:inline whitespace-nowrap">
                {profile.namaPuskesmas}
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900 whitespace-nowrap">
                {TAB_LABELS[activeTab]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadArchiveData({ silent: true })}
              disabled={isSyncing}
              title="Sinkronkan data terbaru dari server"
              aria-label="Segarkan data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-teal-700' : ''}`}
              />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
            <button
              type="button"
              onClick={handlePrimaryHeaderAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {primaryActionLabel}
            </button>
          </div>
        </header>

        <main className="no-print mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {apiError && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              <span>{apiError}</span>
              <button
                type="button"
                onClick={() => setApiError(null)}
                className="rounded p-1 text-amber-800 hover:bg-amber-100"
                aria-label="Tutup pesan galat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="space-y-4">
              <div className="h-10 w-72 animate-pulse rounded-lg bg-slate-200" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white"
                  />
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  namaPuskesmas={profile.namaPuskesmas}
                  notulen={store.notulen}
                  laporan={store.laporan}
                  surat={store.surat}
                  suratTugas={suratTugasList}
                  laporanKegiatan={laporanKegiatanList}
                  onNavigate={setActiveTab}
                  onCreateNew={handleTriggerQuickCreate}
                  onOpenNotulenDetail={(id) => {
                    setSelectedNotulenId(id);
                    setActiveTab('notulen');
                  }}
                  onOpenLaporanDetail={(id) => {
                    setSelectedLaporanId(id);
                    setActiveTab('laporan');
                  }}
                  onOpenSuratDetail={(id) => {
                    setSelectedSuratId(id);
                    setActiveTab('surat');
                  }}
                  onUpdateRtlStatus={handleUpdateRtlStatus}
                />
              )}

              {activeTab === 'notulen' && (
                <NotulenView
                  profile={profile}
                  records={store.notulen}
                  suratRecords={store.surat}
                  selectedId={selectedNotulenId}
                  onSelectId={setSelectedNotulenId}
                  prefillFromSurat={notulenPrefillSurat}
                  onClearPrefill={() => setNotulenPrefillSurat(null)}
                  forceCreateSignal={notulenCreateSignal}
                  onSave={handleSaveNotulen}
                  onDelete={handleDeleteNotulen}
                  onCreateLaporanFromNotulen={handleCreateLaporanFromNotulen}
                  onOpenSurat={(suratId) => {
                    setSelectedSuratId(suratId);
                    setActiveTab('surat');
                  }}
                  onPrint={(id) => setPrintPayload({ type: 'notulen', id })}
                />
              )}

              {activeTab === 'laporan' && (
                <LaporanView
                  profile={profile}
                  records={store.laporan}
                  notulenRecords={store.notulen}
                  selectedId={selectedLaporanId}
                  onSelectId={setSelectedLaporanId}
                  prefillFromNotulen={laporanPrefillNotulen}
                  onClearPrefill={() => setLaporanPrefillNotulen(null)}
                  forceCreateSignal={laporanCreateSignal}
                  onSave={handleSaveLaporan}
                  onDelete={handleDeleteLaporan}
                  onUpdateRtlStatus={handleUpdateRtlStatus}
                  onOpenNotulen={(notulenId) => {
                    setSelectedNotulenId(notulenId);
                    setActiveTab('notulen');
                  }}
                  onPrint={(id) => setPrintPayload({ type: 'laporan', id })}
                />
              )}

              {activeTab === 'surat' && (
                <SuratView
                  namaPuskesmas={profile.namaPuskesmas}
                  records={store.surat}
                  notulenRecords={store.notulen}
                  selectedId={selectedSuratId}
                  onSelectId={setSelectedSuratId}
                  forceCreateSignal={suratCreateSignal}
                  onSave={handleSaveSurat}
                  onDelete={handleDeleteSurat}
                  onCreateNotulenFromSurat={handleCreateNotulenFromSurat}
                  onOpenNotulen={(notulenId) => {
                    setSelectedNotulenId(notulenId);
                    setActiveTab('notulen');
                  }}
                  onPrint={(id) => setPrintPayload({ type: 'surat', id })}
                />
              )}

              {activeTab === 'surat_tugas' && (
                <SuratTugasView
                  profile={profile}
                  records={suratTugasList}
                  suratRecords={store.surat}
                  laporanKegiatanRecords={laporanKegiatanList}
                  selectedId={selectedSuratTugasId}
                  onSelectId={setSelectedSuratTugasId}
                  forceCreateSignal={suratTugasCreateSignal}
                  onSave={handleSaveSuratTugas}
                  onDelete={handleDeleteSuratTugas}
                  onCreateLaporanKegiatanFromSuratTugas={handleCreateLaporanKegiatanFromSuratTugas}
                  onOpenSurat={(suratId) => {
                    setSelectedSuratId(suratId);
                    setActiveTab('surat');
                  }}
                  onOpenLaporanKegiatan={(laporanId) => {
                    setSelectedLaporanKegiatanId(laporanId);
                    setActiveTab('kegiatan');
                  }}
                  onPrint={(id) => setPrintPayload({ type: 'surat_tugas', id })}
                />
              )}

              {activeTab === 'kegiatan' && (
                <LaporanKegiatanView
                  profile={profile}
                  records={laporanKegiatanList}
                  suratTugasRecords={suratTugasList}
                  selectedId={selectedLaporanKegiatanId}
                  onSelectId={setSelectedLaporanKegiatanId}
                  prefillFromSuratTugas={kegiatanPrefillSuratTugas}
                  onClearPrefill={() => setKegiatanPrefillSuratTugas(null)}
                  forceCreateSignal={laporanKegiatanCreateSignal}
                  onSave={handleSaveLaporanKegiatan}
                  onDelete={handleDeleteLaporanKegiatan}
                  onOpenSuratTugas={(suratTugasId) => {
                    setSelectedSuratTugasId(suratTugasId);
                    setActiveTab('surat_tugas');
                  }}
                  onPrint={(id) => setPrintPayload({ type: 'laporan_kegiatan', id })}
                />
              )}

              {activeTab === 'profil' && (
                <ProfilView
                  profile={profile}
                  currentUser={currentUser}
                  onSave={handleSaveProfile}
                />
              )}
            </>
          )}
        </main>
      </div>

      <PrintPreviewModal
        payload={printPayload}
        profile={profile}
        notulenRecords={store.notulen}
        laporanRecords={store.laporan}
        suratRecords={store.surat}
        suratTugasRecords={suratTugasList}
        laporanKegiatanRecords={laporanKegiatanList}
        onClose={() => setPrintPayload(null)}
      />

      <BackupModal
        open={backupOpen}
        store={store}
        onClose={() => setBackupOpen(false)}
        onImportStore={handleImportStore}
        onResetSample={handleResetSample}
      />

      <AccountModal
        open={accountOpen}
        currentUser={currentUser}
        onClose={() => setAccountOpen(false)}
      />
    </div>
  );
}
