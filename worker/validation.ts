import type {
  JenisRapat,
  JenisSurat,
  KategoriSurat,
  LaporanKegiatanRecord,
  LaporanRapatRecord,
  NotulenRecord,
  PejabatPuskesmas,
  PuskesmasArchiveStore,
  PuskesmasProfile,
  SifatSurat,
  StatusLaporanKegiatan,
  StatusNotulen,
  StatusRTL,
  StatusSurat,
  StatusSuratTugas,
  StatusVerifikasiLaporan,
  SuratRecord,
  SuratTugasPetugas,
  SuratTugasRecord,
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
const STATUS_SURAT_TUGAS_SET = new Set<StatusSuratTugas>(['Draf', 'Diterbitkan', 'Selesai']);
const STATUS_LAPORAN_KEGIATAN_SET = new Set<StatusLaporanKegiatan>([
  'Draf',
  'Dilaporkan',
  'Diterima',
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

  const suratTugas: SuratTugasRecord[] = [];
  if (Array.isArray(obj.suratTugas)) {
    if (obj.suratTugas.length > 500) {
      return { ok: false, error: 'Jumlah data surat tugas melebihi batas maksimum (500).' };
    }
    for (const item of obj.suratTugas) {
      const res = validateSuratTugasPayload(item);
      if (!res.ok) return res;
      suratTugas.push(res.data);
    }
  }

  const laporanKegiatan: LaporanKegiatanRecord[] = [];
  if (Array.isArray(obj.laporanKegiatan)) {
    if (obj.laporanKegiatan.length > 500) {
      return { ok: false, error: 'Jumlah data laporan kegiatan melebihi batas maksimum (500).' };
    }
    for (const item of obj.laporanKegiatan) {
      const res = validateLaporanKegiatanPayload(item);
      if (!res.ok) return res;
      laporanKegiatan.push(res.data);
    }
  }

  return {
    ok: true,
    data: {
      surat,
      notulen,
      laporan,
      suratTugas,
      laporanKegiatan,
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

export function validateAdminClaimPayload(
  raw: unknown
): { ok: true; email: string; newPassword: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Data aktivasi admin tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  const email = typeof obj.email === 'string' ? obj.email.trim().toLowerCase() : '';
  const newPassword = typeof obj.newPassword === 'string' ? obj.newPassword : '';
  if (!email || email.length > 150 || !email.includes('@')) {
    return { ok: false, error: 'Email admin tidak valid.' };
  }
  if (newPassword.length < 8 || newPassword.length > 200) {
    return { ok: false, error: 'Kata sandi admin minimal 8 karakter.' };
  }
  return { ok: true, email, newPassword };
}

export function validateEmailOtpRequestPayload(
  raw: unknown
): { ok: true; email: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Data permintaan kode email tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  const email = typeof obj.email === 'string' ? obj.email.trim().toLowerCase() : '';
  if (!email || email.length > 150 || !email.includes('@')) {
    return { ok: false, error: 'Masukkan alamat email admin yang valid.' };
  }
  return { ok: true, email };
}

export function validateEmailOtpVerifyPayload(
  raw: unknown
): { ok: true; email: string; code: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Data verifikasi kode tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  const email = typeof obj.email === 'string' ? obj.email.trim().toLowerCase() : '';
  const code = typeof obj.code === 'string' ? obj.code.trim() : '';
  if (!email || email.length > 150 || !email.includes('@')) {
    return { ok: false, error: 'Email admin tidak valid.' };
  }
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: 'Kode verifikasi harus terdiri dari 6 digit angka.' };
  }
  return { ok: true, email, code };
}

export function validatePuskesmasProfilePayload(
  raw: unknown
): { ok: true; data: PuskesmasProfile } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Data profil puskesmas tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  const namaInstansiInduk = asRequiredString(obj.namaInstansiInduk, 200);
  const namaPuskesmas = asRequiredString(obj.namaPuskesmas, 200);
  const kotaWilayah = asRequiredString(obj.kotaWilayah, 100);

  if (!namaInstansiInduk || !namaPuskesmas || !kotaWilayah) {
    return {
      ok: false,
      error: 'Nama instansi induk, nama puskesmas, dan kota/wilayah wajib diisi.',
    };
  }

  const rawPejabat = Array.isArray(obj.pejabat) ? obj.pejabat.slice(0, 50) : null;
  if (!rawPejabat) {
    return { ok: false, error: 'Daftar pejabat harus berupa array.' };
  }

  const pejabat: PejabatPuskesmas[] = [];
  for (let idx = 0; idx < rawPejabat.length; idx++) {
    const item = rawPejabat[idx];
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (!isValidId(p.id)) {
      return { ok: false, error: 'ID pejabat tidak valid.' };
    }
    const jabatan = asRequiredString(p.jabatan, 150);
    const nama = asRequiredString(p.nama, 150);
    if (!jabatan || !nama) {
      return { ok: false, error: 'Setiap pejabat wajib memiliki jabatan dan nama.' };
    }
    const urutanNum = Number(p.urutan);
    const urutan =
      Number.isInteger(urutanNum) && urutanNum >= 1 && urutanNum <= 1000 ? urutanNum : idx + 1;

    pejabat.push({
      id: p.id,
      jabatan,
      nama,
      nip: asBoundedString(p.nip, 60),
      pangkatGolongan: asBoundedString(p.pangkatGolongan, 80),
      urutan,
    });
  }

  pejabat.sort((a, b) => a.urutan - b.urutan);

  return {
    ok: true,
    data: {
      namaInstansiInduk,
      namaPuskesmas,
      kodePuskesmas: asBoundedString(obj.kodePuskesmas, 50),
      alamat: asBoundedString(obj.alamat, 300),
      kotaWilayah,
      telepon: asBoundedString(obj.telepon, 50),
      email: asBoundedString(obj.email, 150),
      website: asBoundedString(obj.website, 150),
      kopSubjudul: asBoundedString(obj.kopSubjudul, 250),
      pejabat: pejabat.map((item, idx) => ({ ...item, urutan: idx + 1 })),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function validateSuratTugasPayload(
  raw: unknown
): { ok: true; data: SuratTugasRecord } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Payload surat tugas tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidId(obj.id)) return { ok: false, error: 'ID surat tugas tidak valid.' };

  const nomorSuratTugas = asRequiredString(obj.nomorSuratTugas, 120);
  const tanggalSurat = asRequiredString(obj.tanggalSurat, 20);
  const maksudTugas = asRequiredString(obj.maksudTugas, 4000);
  const tujuanLokasi = asRequiredString(obj.tujuanLokasi, 300);
  const tanggalMulai = asRequiredString(obj.tanggalMulai, 20);
  const tanggalSelesai = asRequiredString(obj.tanggalSelesai, 20);
  const pejabatPenandatanganNama = asRequiredString(obj.pejabatPenandatanganNama, 150);
  const pejabatPenandatanganJabatan = asRequiredString(obj.pejabatPenandatanganJabatan, 150);

  if (
    !nomorSuratTugas ||
    !tanggalSurat ||
    !maksudTugas ||
    !tujuanLokasi ||
    !tanggalMulai ||
    !tanggalSelesai ||
    !pejabatPenandatanganNama ||
    !pejabatPenandatanganJabatan
  ) {
    return { ok: false, error: 'Kolom wajib surat tugas belum lengkap.' };
  }

  if (!UNIT_SET.has(obj.unitTerkait as UnitPuskesmas)) {
    return { ok: false, error: 'Unit terkait surat tugas tidak valid.' };
  }
  if (!STATUS_SURAT_TUGAS_SET.has(obj.status as StatusSuratTugas)) {
    return { ok: false, error: 'Status surat tugas tidak valid.' };
  }

  const rawPetugas = Array.isArray(obj.petugas) ? obj.petugas.slice(0, 50) : [];
  const petugas: SuratTugasPetugas[] = [];
  for (const item of rawPetugas) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (!isValidId(p.id)) return { ok: false, error: 'ID petugas tidak valid.' };
    const nama = asRequiredString(p.nama, 150);
    const jabatan = asRequiredString(p.jabatan, 150);
    if (!nama || !jabatan) {
      return { ok: false, error: 'Setiap petugas wajib memiliki nama dan jabatan.' };
    }
    petugas.push({
      id: p.id,
      nama,
      nip: asBoundedString(p.nip, 60),
      pangkatGolongan: asBoundedString(p.pangkatGolongan, 80),
      jabatan,
    });
  }

  if (petugas.length === 0) {
    return { ok: false, error: 'Surat tugas minimal harus mencantumkan 1 orang petugas.' };
  }

  return {
    ok: true,
    data: {
      id: obj.id,
      nomorSuratTugas,
      tanggalSurat,
      dasarPenugasan: asBoundedString(obj.dasarPenugasan, 4000),
      maksudTugas,
      tujuanLokasi,
      tanggalMulai,
      tanggalSelesai,
      unitTerkait: obj.unitTerkait as UnitPuskesmas,
      kendaraanAtauBiaya: asBoundedString(obj.kendaraanAtauBiaya, 300),
      petugas,
      pejabatPenandatanganNama,
      pejabatPenandatanganJabatan,
      pejabatPenandatanganNip: asBoundedString(obj.pejabatPenandatanganNip, 60),
      status: obj.status as StatusSuratTugas,
      linkedSuratId: isValidId(obj.linkedSuratId) ? obj.linkedSuratId : undefined,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function validateLaporanKegiatanPayload(
  raw: unknown
): { ok: true; data: LaporanKegiatanRecord } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Payload laporan kegiatan tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidId(obj.id)) return { ok: false, error: 'ID laporan kegiatan tidak valid.' };

  const nomorLaporan = asRequiredString(obj.nomorLaporan, 120);
  const judulKegiatan = asRequiredString(obj.judulKegiatan, 300);
  const tanggalLaporan = asRequiredString(obj.tanggalLaporan, 20);
  const tanggalPelaksanaan = asRequiredString(obj.tanggalPelaksanaan, 20);
  const lokasiKegiatan = asRequiredString(obj.lokasiKegiatan, 300);
  const pelaksana = asRequiredString(obj.pelaksana, 300);
  const pejabatMengetahuiNama = asRequiredString(obj.pejabatMengetahuiNama, 150);
  const pejabatMengetahuiJabatan = asRequiredString(obj.pejabatMengetahuiJabatan, 150);

  if (
    !nomorLaporan ||
    !judulKegiatan ||
    !tanggalLaporan ||
    !tanggalPelaksanaan ||
    !lokasiKegiatan ||
    !pelaksana ||
    !pejabatMengetahuiNama ||
    !pejabatMengetahuiJabatan
  ) {
    return { ok: false, error: 'Kolom wajib laporan kegiatan belum lengkap.' };
  }

  if (!UNIT_SET.has(obj.unitTerkait as UnitPuskesmas)) {
    return { ok: false, error: 'Unit terkait laporan kegiatan tidak valid.' };
  }
  if (!STATUS_LAPORAN_KEGIATAN_SET.has(obj.status as StatusLaporanKegiatan)) {
    return { ok: false, error: 'Status laporan kegiatan tidak valid.' };
  }

  return {
    ok: true,
    data: {
      id: obj.id,
      nomorLaporan,
      judulKegiatan,
      tanggalLaporan,
      tanggalPelaksanaan,
      lokasiKegiatan,
      suratTugasId: isValidId(obj.suratTugasId) ? obj.suratTugasId : undefined,
      pelaksana,
      unitTerkait: obj.unitTerkait as UnitPuskesmas,
      sasaranPeserta: asBoundedString(obj.sasaranPeserta, 500),
      latarBelakang: asBoundedString(obj.latarBelakang, 10000),
      tujuanKegiatan: asBoundedString(obj.tujuanKegiatan, 5000),
      hasilKegiatan: asBoundedString(obj.hasilKegiatan, 15000),
      kendalaDanSaran: asBoundedString(obj.kendalaDanSaran, 10000),
      status: obj.status as StatusLaporanKegiatan,
      pejabatMengetahuiNama,
      pejabatMengetahuiJabatan,
      pejabatMengetahuiNip: asBoundedString(obj.pejabatMengetahuiNip, 60),
      updatedAt: new Date().toISOString(),
    },
  };
}
