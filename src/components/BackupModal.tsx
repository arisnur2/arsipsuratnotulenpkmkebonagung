import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { PuskesmasArchiveStore } from '../types/archive';
import {
  exportFullJsonBackup,
  exportLaporanCsv,
  exportLaporanKegiatanCsv,
  exportNotulenCsv,
  exportSuratCsv,
  exportSuratTugasCsv,
} from '../utils/exportUtils';

interface BackupModalProps {
  open: boolean;
  store: PuskesmasArchiveStore;
  onClose: () => void;
  onImportStore: (imported: PuskesmasArchiveStore) => void;
  onResetSample: () => void;
}

export function BackupModal({
  open,
  store,
  onClose,
  onImportStore,
  onResetSample,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const suratTugasList = store.suratTugas ?? [];
  const laporanKegiatanList = store.laporanKegiatan ?? [];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<PuskesmasArchiveStore>;
        if (
          !Array.isArray(parsed.notulen) ||
          !Array.isArray(parsed.laporan) ||
          !Array.isArray(parsed.surat)
        ) {
          setStatusMessage(
            'Format berkas cadangan tidak valid. Pastikan file berasal dari ekspor sistem ini.'
          );
          return;
        }
        const importedSuratTugas = Array.isArray(parsed.suratTugas) ? parsed.suratTugas : [];
        const importedKegiatan = Array.isArray(parsed.laporanKegiatan)
          ? parsed.laporanKegiatan
          : [];
        onImportStore({
          notulen: parsed.notulen,
          laporan: parsed.laporan,
          surat: parsed.surat,
          suratTugas: importedSuratTugas,
          laporanKegiatan: importedKegiatan,
          lastBackupAt: parsed.lastBackupAt,
        });
        setStatusMessage(
          `Berhasil memulihkan ${parsed.notulen.length} notulen, ${parsed.laporan.length} laporan rapat, ${parsed.surat.length} surat, ${importedSuratTugas.length} surat tugas, dan ${importedKegiatan.length} laporan kegiatan.`
        );
      } catch {
        setStatusMessage('Gagal membaca berkas JSON. Periksa kembali file yang dipilih.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Ekspor & Cadangan Data Terpadu
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6 text-sm">
          <div>
            <h3 className="text-xs font-semibold text-slate-500">
              Ekspor Spreadsheet (CSV) per Modul
            </h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => exportNotulenCsv(store.notulen)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Notulen ({store.notulen.length})
              </button>
              <button
                type="button"
                onClick={() => exportLaporanCsv(store.laporan)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Laporan Rapat ({store.laporan.length})
              </button>
              <button
                type="button"
                onClick={() => exportSuratCsv(store.surat)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Arsip Surat ({store.surat.length})
              </button>
              <button
                type="button"
                onClick={() => exportSuratTugasCsv(suratTugasList)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Surat Tugas ({suratTugasList.length})
              </button>
              <button
                type="button"
                onClick={() => exportLaporanKegiatanCsv(laporanKegiatanList)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap sm:col-span-2"
              >
                <Download className="h-3.5 w-3.5" />
                Laporan Kegiatan ({laporanKegiatanList.length})
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold text-slate-500">
              Cadangan Penuh (JSON) untuk Transfer Perangkat
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Simpan seluruh data Notulen, Laporan Rapat, Arsip Surat, Surat Tugas, dan Laporan Kegiatan ke satu file JSON, atau pulihkan dari cadangan sebelumnya.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  exportFullJsonBackup(store);
                  setStatusMessage('Cadangan JSON penuh berhasil diunduh.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh Cadangan JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Pulihkan dari JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {statusMessage && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800">
              {statusMessage}
            </div>
          )}

          <div className="border-t border-slate-200 pt-4">
            {confirmReset ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-red-700">
                  Kembalikan seluruh data ke contoh awal Puskesmas?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSample();
                      setConfirmReset(false);
                      setStatusMessage('Data contoh awal berhasil dimuat ulang.');
                    }}
                    className="rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
                  >
                    Ya, Pulihkan Awal
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Atur Ulang ke Data Contoh Awal
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
