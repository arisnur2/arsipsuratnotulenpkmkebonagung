import { INITIAL_ARCHIVE_DATA } from '../data/initialData';
import { PuskesmasArchiveStore } from '../types/archive';

const STORAGE_KEY = 'puskesmas_kebonagung_arsip_notulen_v1';

export function loadArchiveStore(): PuskesmasArchiveStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ARCHIVE_DATA));
      return INITIAL_ARCHIVE_DATA;
    }
    const parsed = JSON.parse(raw) as Partial<PuskesmasArchiveStore>;
    return {
      notulen: Array.isArray(parsed.notulen) ? parsed.notulen : INITIAL_ARCHIVE_DATA.notulen,
      laporan: Array.isArray(parsed.laporan) ? parsed.laporan : INITIAL_ARCHIVE_DATA.laporan,
      surat: Array.isArray(parsed.surat) ? parsed.surat : INITIAL_ARCHIVE_DATA.surat,
      lastBackupAt: typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : undefined,
    };
  } catch {
    return INITIAL_ARCHIVE_DATA;
  }
}

export function saveArchiveStore(store: PuskesmasArchiveStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Gagal menyimpan data ke penyimpanan lokal:', err);
  }
}

export function resetArchiveStoreToSample(): PuskesmasArchiveStore {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ARCHIVE_DATA));
  return INITIAL_ARCHIVE_DATA;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function formatTanggalIndonesia(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const tahun = parts[0];
  const idx = Number(parts[1]) - 1;
  const hari = Number(parts[2]);
  if (Number.isNaN(idx) || idx < 0 || idx > 11 || Number.isNaN(hari)) return isoDate;
  return `${hari} ${bulan[idx]} ${tahun}`;
}
