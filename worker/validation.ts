import type {
  JenisRapat,
  JenisSurat,
  KategoriSurat,
  LaporanRapatRecord,
  NotulenRecord,
  PuskesmasArchiveStore,
  SifatSurat,
  StatusNotulen,
  StatusRTL,
  StatusSurat,
  StatusVerifikasiLaporan,
  SuratRecord,
  TindakLanjutItem,
  UnitPuskesmas,
} from '../src/types/archive';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

const UNIT_SET = new Set<UnitPuskesmas>([
  'Tata Usaha',
  'UKM Esensial',
  'UKM Pengembangan',
  'UKP & Laboratorium',
  'Mutu & Akreditasi',
  'Keuangan & Aset',
]);

const JENIS_RAPAT_SET = new Set<JenisRapat>([
  'Lokakarya Mini Bulanan',
  'Lokakarya Mini Lintas Sektor',
  'Rapat Tinjauan Manajemen & Mutu',
  'Rapat Internal UKP/UKM',
  'Rapat Koordinasi Tata Usaha',
]);

const STATUS_NOTULEN_SET = new Set<StatusNotulen>(['Draf', 'Disahkan']);
const STATUS_RTL_SET = new Set<StatusRTL>(['Belum Mulai', 'Dalam Proses', 'Selesai']);
const STATUS_VERIFIKASI_SET = new Set<StatusVerifikasiLaporan>([
  'Menunggu Verifikasi',
  'Disetujui',
  'Perlu Revisi',
]);
const KATEGORI_SURAT_SET = new Set<KategoriSurat>(['Surat Masuk', 'Surat Keluar']);
const JENIS_SURAT_SET = new Set<JenisSurat>([
  'Undangan Rapat',
  'Surat Tugas',
  'Surat Edaran',
  'Laporan Resmi',
  'Nota Dinas',
  'Keputusan Kepala',
]);
const SIFAT_SURAT_SET = new Set<SifatSurat>(['Biasa', 'Penting', 'Segera', 'Rahasia']);
const STATUS_SURAT_SET = new Set<StatusSurat>([
  'Baru',
  'Didisposisikan',
  'Selesai',
  'Diarsipkan',
]);

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && VALID_ID_RE.test(id);
}

function asBoundedString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function asRequiredString(val: unknown, maxLen: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

export function validateNotulenPayload(raw: unknown): { ok: true; data: NotulenRecord } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Payload notulen tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidId(obj.id)) return { ok: false, error: 'ID notulen tidak valid.' };

  const nomorNotulen = asRequiredString(obj.nomorNotulen, 120);
  const judulRapat = asRequiredString(obj.judulRapat, 300);
  const tanggal = asRequiredString(obj.tanggal, 20);
  const tempat = asRequiredString(obj.tempat, 250);
  const pimpinanRapat = asRequiredString(obj.pimpinanRapat, 200);
  const notulis = asRequiredString(obj.notulis, 200);

  if (!nomorNotulen || !judulRapat || !tanggal || !tempat || !pimpinanRapat || !notulis) {
    return { ok: false, error: 'Kolom wajib notulen belum lengkap.' };
  }

  if (!JENIS_RAPAT_SET.has(obj.jenisRapat as JenisRapat)) {
    return { ok: false, error: 'Jenis rapat tidak valid.' };
  }
  if (!STATUS_NOTULEN_SET.has(obj.status as StatusNotulen)) {
    return { ok: false, error: 'Status notulen tidak valid.' };
  }

  const jumlahPeserta = Number(obj.jumlahPeserta);
  if (!Number.isInteger(jumlahPeserta) || jumlahPeserta < 1 || jumlahPeserta > 5000) {
    return { ok: false, error: 'Jumlah peserta harus antara 1 sampai 5000.' };
  }

  const daftarPeserta: string[] = Array.isArray(obj.daftarPeserta)
    ? obj.daftarPeserta
        .filter((p): p is string => typeof p === 'string')
        .map((p) => p.trim().slice(0, 150))
        .filter(Boolean)
        .slice(0, 200)
    : [];

  const rawRtl = Array.isArray(obj.tindakLanjut) ? obj.tindakLanjut.slice(0, 100) : [];
  const tindakLanjut: TindakLanjutItem[] = [];
  for (const item of rawRtl) {
    if (!item || typeof item !== 'object') continue;
    const rtl = item as Record<string, unknown>;
    if (!isValidId(rtl.id)) return { ok: false, error: 'ID tindak lanjut tidak valid.' };
    const uraian = asRequiredString(rtl.uraian, 1000);
    if (!uraian) continue;
    const unit = UNIT_SET.has(rtl.unit as UnitPuskesmas)
      ? (rtl.unit as UnitPuskesmas)
      : 'Tata Usaha';
    const status = STATUS_RTL_SET.has(rtl.status as StatusRTL)
      ? (rtl.status as StatusRTL)
      : 'Belum Mulai';
    tindakLanjut.push({
      id: rtl.id,
      uraian,
      penanggungJawab: asBoundedString(rtl.penanggungJawab, 200, '-'),
      unit,
      targetTanggal: asBoundedString(rtl.targetTanggal, 20, tanggal),
      status,
    });
  }

  const linkedSuratId = isValidId(obj.linkedSuratId) ? obj.linkedSuratId : undefined;

  return {
    ok: true,
    data: {
      id: obj.id,
      nomorNotulen,
      judulRapat,
      jenisRapat: obj.jenisRapat as JenisRapat,
      tanggal,
      waktuMulai: asBoundedString(obj.waktuMulai, 10, '09:00'),
      waktuSelesai: asBoundedString(obj.waktuSelesai, 10, '11:00'),
      tempat,
      pimpinanRapat,
      notulis,
      jumlahPeserta,
      daftarPeserta,
      agenda: asBoundedString(obj.agenda, 5000),
      pembahasan: asBoundedString(obj.pembahasan, 15000),
      keputusan: asBoundedString(obj.keputusan, 10000),
      tindakLanjut,
      status: obj.status as StatusNotulen,
      linkedSuratId,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function validateLaporanPayload(raw: unknown): { ok: true; data: LaporanRapatRecord } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Payload laporan tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidId(obj.id)) return { ok: false, error: 'ID laporan tidak valid.' };

  const nomorLaporan = asRequiredString(obj.nomorLaporan, 120);
  const judulLaporan = asRequiredString(obj.judulLaporan, 300);
  const periode = asRequiredString(obj.periode, 100);
  const tanggalLaporan = asRequiredString(obj.tanggalLaporan, 20);
  const penyusun = asRequiredString(obj.penyusun, 200);

  if (!nomorLaporan || !judulLaporan || !periode || !tanggalLaporan || !penyusun) {
    return { ok: false, error: 'Kolom wajib laporan belum lengkap.' };
  }
  if (!JENIS_RAPAT_SET.has(obj.jenisRapat as JenisRapat)) {
    return { ok: false, error: 'Jenis rapat laporan tidak valid.' };
  }
  if (!STATUS_VERIFIKASI_SET.has(obj.statusVerifikasi as StatusVerifikasiLaporan)) {
    return { ok: false, error: 'Status verifikasi laporan tidak valid.' };
  }

  return {
    ok: true,
    data: {
      id: obj.id,
      nomorLaporan,
      judulLaporan,
      periode,
      tanggalLaporan,
      jenisRapat: obj.jenisRapat as JenisRapat,
      notulenId: isValidId(obj.notulenId) ? obj.notulenId : undefined,
      penyusun,
      ringkasanEksekutif: asBoundedString(obj.ringkasanEksekutif, 10000),
      capaianDanEvaluasi: asBoundedString(obj.capaianDanEvaluasi, 15000),
      kendalaDanHambatan: asBoundedString(obj.kendalaDanHambatan, 10000),
      rekomendasi: asBoundedString(obj.rekomendasi, 10000),
      statusVerifikasi: obj.statusVerifikasi as StatusVerifikasiLaporan,
      catatanKepala: asBoundedString(obj.catatanKepala, 2000),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function validateSuratPayload(raw: unknown): { ok: true; data: SuratRecord } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Payload surat tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidId(obj.id)) return { ok: false, error: 'ID surat tidak valid.' };

  const nomorSurat = asRequiredString(obj.nomorSurat, 120);
  const tanggalSurat = asRequiredString(obj.tanggalSurat, 20);
  const tanggalCatat = asRequiredString(obj.tanggalCatat, 20);
  const pengirimAtauTujuan = asRequiredString(obj.pengirimAtauTujuan, 300);
  const perihal = asRequiredString(obj.perihal, 400);
  const lokasiArsip = asRequiredString(obj.lokasiArsip, 200);

  if (!nomorSurat || !tanggalSurat || !tanggalCatat || !pengirimAtauTujuan || !perihal || !lokasiArsip) {
    return { ok: false, error: 'Kolom wajib arsip surat belum lengkap.' };
  }
  if (!KATEGORI_SURAT_SET.has(obj.kategori as KategoriSurat)) {
    return { ok: false, error: 'Kategori surat tidak valid.' };
  }
  if (!JENIS_SURAT_SET.has(obj.jenisSurat as JenisSurat)) {
    return { ok: false, error: 'Jenis surat tidak valid.' };
  }
  if (!SIFAT_SURAT_SET.has(obj.sifat as SifatSurat)) {
    return { ok: false, error: 'Sifat surat tidak valid.' };
  }
  if (!UNIT_SET.has(obj.unitTerkait as UnitPuskesmas)) {
    return { ok: false, error: 'Unit terkait tidak valid.' };
  }
  if (!STATUS_SURAT_SET.has(obj.status as StatusSurat)) {
    return { ok: false, error: 'Status surat tidak valid.' };
  }

  return {
    ok: true,
    data: {
      id: obj.id,
      kategori: obj.kategori as KategoriSurat,
      nomorSurat,
      tanggalSurat,
      tanggalCatat,
      pengirimAtauTujuan,
      perihal,
      jenisSurat: obj.jenisSurat as JenisSurat,
      sifat: obj.sifat as SifatSurat,
      unitTerkait: obj.unitTerkait as UnitPuskesmas,
      status: obj.status as StatusSurat,
      lokasiArsip,
      disposisi: asBoundedString(obj.disposisi, 5000),
      ringkasan: asBoundedString(obj.ringkasan, 5000),
      linkedNotulenId: isValidId(obj.linkedNotulenId) ? obj.linkedNotulenId : undefined,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function validateRtlStatus(val: unknown): val is StatusRTL {
  return STATUS_RTL_SET.has(val as StatusRTL);
}

export function validateArchiveImportPayload(raw: unknown): { ok: true; data: PuskesmasArchiveStore } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Format file cadangan tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.surat) || !Array.isArray(obj.notulen) || !Array.isArray(obj.laporan)) {
    return { ok: false, error: 'Struktur cadangan harus memuat surat, notulen, dan laporan.' };
  }
  if (obj.surat.length > 500 || obj.notulen.length > 500 || obj.laporan.length > 500) {
    return { ok: false, error: 'Jumlah data cadangan melebihi batas maksimum per modul (500).' };
  }

  const surat: SuratRecord[] = [];
  for (const item of obj.surat) {
    const res = validateSuratPayload(item);
    if (!res.ok) return res;
    surat.push(res.data);
  }

  const notulen: NotulenRecord[] = [];
  for (const item of obj.notulen) {
    const res = validateNotulenPayload(item);
    if (!res.ok) return res;
    notulen.push(res.data);
  }

  const laporan: LaporanRapatRecord[] = [];
  for (const item of obj.laporan) {
    const res = validateLaporanPayload(item);
    if (!res.ok) return res;
    laporan.push(res.data);
  }

  return {
    ok: true,
    data: {
      surat,
      notulen,
      laporan,
      lastBackupAt: typeof obj.lastBackupAt === 'string' ? obj.lastBackupAt : undefined,
    },
  };
}

export function validateLoginPayload(
  raw: unknown
): { ok: true; username: string; password: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Data login tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  const username = typeof obj.username === 'string' ? obj.username.trim().toLowerCase() : '';
  const password = typeof obj.password === 'string' ? obj.password : '';

  if (!username || username.length > 150) {
    return { ok: false, error: 'Username wajib diisi.' };
  }
  if (!password || password.length > 200) {
    return { ok: false, error: 'Kata sandi wajib diisi.' };
  }
  return { ok: true, username, password };
}

export function validateChangePasswordPayload(
  raw: unknown
): { ok: true; currentPassword: string; newPassword: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Data pembaruan sandi tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  const currentPassword = typeof obj.currentPassword === 'string' ? obj.currentPassword : '';
  const newPassword = typeof obj.newPassword === 'string' ? obj.newPassword : '';
  if (!currentPassword || !newPassword) {
    return { ok: false, error: 'Kata sandi lama dan baru wajib diisi.' };
  }
  if (newPassword.length < 8 || newPassword.length > 200) {
    return { ok: false, error: 'Kata sandi baru minimal 8 karakter.' };
  }
  return { ok: true, currentPassword, newPassword };
}

export function validateCreateEmployeePayload(raw: unknown):
  | {
      ok: true;
      data: {
        username: string;
        namaLengkap: string;
        jabatan: string;
        unit: UnitPuskesmas;
        role: 'admin' | 'staff';
        password: string;
      };
    }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Data akun karyawan tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  const username = typeof obj.username === 'string' ? obj.username.trim().toLowerCase() : '';
  const namaLengkap = asRequiredString(obj.namaLengkap, 150);
  const jabatan = asRequiredString(obj.jabatan, 120);
  const password = typeof obj.password === 'string' ? obj.password : '';
  const unit = UNIT_SET.has(obj.unit as UnitPuskesmas)
    ? (obj.unit as UnitPuskesmas)
    : 'Tata Usaha';
  const role = obj.role === 'admin' ? 'admin' : 'staff';

  if (!username || username.length > 150 || !username.includes('@')) {
    return { ok: false, error: 'Username harus berupa alamat email yang valid.' };
  }
  if (!namaLengkap || !jabatan) {
    return { ok: false, error: 'Nama lengkap dan jabatan wajib diisi.' };
  }
  if (password.length < 8 || password.length > 200) {
    return { ok: false, error: 'Kata sandi minimal 8 karakter.' };
  }
  return {
    ok: true,
    data: { username, namaLengkap, jabatan, unit, role, password },
  };
}

