import {
  Archive,
  ClipboardCheck,
  DatabaseBackup,
  FileText,
  LayoutGrid,
  Mail,
  X,
} from 'lucide-react';
import { ModuleTab } from '../types/archive';
import { PuskesmasEmblem } from './PuskesmasEmblem';

interface SidebarProps {
  activeTab: ModuleTab;
  onSelectTab: (tab: ModuleTab) => void;
  counts: {
    notulen: number;
    laporan: number;
    surat: number;
    rtlAktif: number;
  };
  onOpenBackup: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  counts,
  onOpenBackup,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: {
    id: ModuleTab;
    label: string;
    sublabel: string;
    icon: typeof LayoutGrid;
    count?: number;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dasbor Terpadu',
      sublabel: 'Ringkasan & RTL aktif',
      icon: LayoutGrid,
      count: counts.rtlAktif,
    },
    {
      id: 'notulen',
      label: 'Notulen Rapat',
      sublabel: 'Berita acara & hasil rapat',
      icon: FileText,
      count: counts.notulen,
    },
    {
      id: 'laporan',
      label: 'Laporan Rapat',
      sublabel: 'Evaluasi & tindak lanjut',
      icon: ClipboardCheck,
      count: counts.laporan,
    },
    {
      id: 'surat',
      label: 'Arsip Surat',
      sublabel: 'Surat masuk & keluar',
      icon: Mail,
      count: counts.surat,
    },
  ];

  const handleSelect = (tab: ModuleTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-68 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <PuskesmasEmblem className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-900">
                Arsip Surat & Notulen
              </div>
              <div className="truncate text-xs text-slate-500">
                UPTD Puskesmas Kebonagung
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Navigasi Modul">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                  isActive
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-teal-100' : 'text-slate-500 group-hover:text-slate-700'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold whitespace-nowrap">
                      {item.label}
                    </div>
                    <div
                      className={`truncate text-xs ${
                        isActive ? 'text-teal-100' : 'text-slate-500'
                      }`}
                    >
                      {item.sublabel}
                    </div>
                  </div>
                </div>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono text-xs tabular-nums shrink-0 ${
                      isActive ? 'text-teal-100' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <button
            type="button"
            onClick={() => {
              onOpenBackup();
              onCloseMobile();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <DatabaseBackup className="h-4 w-4 shrink-0 text-teal-700" />
            <span className="truncate whitespace-nowrap">Ekspor & Cadangan Data</span>
          </button>

          <div className="flex items-start gap-2.5 px-1 text-xs text-slate-500">
            <Archive className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="leading-relaxed">
              Tersimpan di basis data D1. Ekspor JSON secara berkala untuk arsip Tata Usaha.
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
