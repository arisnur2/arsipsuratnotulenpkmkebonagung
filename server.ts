import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_ARCHIVE_DATA,
  INITIAL_LAPORAN_KEGIATAN,
  INITIAL_PUSKESMAS_PROFILE,
  INITIAL_SURAT_TUGAS,
} from './src/data/initialData.ts';
import type {
  EmployeeUser,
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
} from './src/types/archive.ts';
import {
  extractBearerToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './worker/auth.ts';
import {
  constantTimeStringEqual,
  generateSixDigitOtp,
  hashEmailOtp,
  sendAdminOtpEmail,
} from './worker/emailOtp.ts';
import {
  isValidId,
  validateAdminClaimPayload,
  validateArchiveImportPayload,
  validateChangePasswordPayload,
  validateCreateEmployeePayload,
  validateEmailOtpRequestPayload,
  validateEmailOtpVerifyPayload,
  validateLaporanKegiatanPayload,
  validateLaporanPayload,
  validateLoginPayload,
  validateNotulenPayload,
  validatePuskesmasProfilePayload,
  validateRtlStatus,
  validateSuratPayload,
  validateSuratTugasPayload,
} from './worker/validation.ts';

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const OTP_DURATION_MS = 10 * 60 * 1000;
const PRIMARY_ADMIN_EMAIL = 'arisnurhidayanto@gmail.com';
const ROOT_DIR = process.cwd();
const LOCAL_DB_DIR = path.resolve(ROOT_DIR, '.local-d1');
const LOCAL_DB_PATH = path.resolve(LOCAL_DB_DIR, 'puskesmas.sqlite');
const MIGRATIONS_DIR = path.resolve(ROOT_DIR, 'migrations');

if (!fs.existsSync(LOCAL_DB_DIR)) {
  fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
}

const db = new DatabaseSync(LOCAL_DB_PATH);

function runLocalMigrations(): void {
  db.exec(
    'CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)'
  );

  const hasSuratTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='surat'")
    .get();
  if (hasSuratTable) {
    const now = new Date().toISOString();
    db.prepare('INSERT OR IGNORE INTO _local_migrations (name, applied_at) VALUES (?, ?)').run(
      '0001_init.sql',
      now
    );
    db.prepare('INSERT OR IGNORE INTO _local_migrations (name, applied_at) VALUES (?, ?)').run(
      '0002_seed.sql',
      now
    );
  }

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const alreadyApplied = db
      .prepare('SELECT 1 FROM _local_migrations WHERE name = ?')
      .get(file);
    if (alreadyApplied) continue;

    const sqlPath = path.resolve(MIGRATIONS_DIR, file);
    if (!sqlPath.startsWith(MIGRATIONS_DIR + path.sep)) {
      throw new Error(`Invalid migration path: ${file}`);
    }
    const sql = fs.readFileSync(sqlPath, 'utf-8');
    db.exec(sql);
    db.prepare('INSERT INTO _local_migrations (name, applied_at) VALUES (?, ?)').run(
      file,
      new Date().toISOString()
    );
  }
}

function safeParseStringArray(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function safeParsePetugasArray(raw: unknown): SuratTugasPetugas[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: String(item.id ?? `ptg-${idx + 1}`),
        nama: String(item.nama ?? ''),
        nip: String(item.nip ?? ''),
        pangkatGolongan: String(item.pangkatGolongan ?? ''),
        jabatan: String(item.jabatan ?? ''),
      }))
      .filter((item) => item.nama.length > 0);
  } catch {
    return [];
  }
}

function mapUserRow(row: Record<string, unknown>): EmployeeUser {
  return {
    id: String(row.id),
    username: String(row.username),
    namaLengkap: String(row.nama_lengkap),
    jabatan: String(row.jabatan),
    unit: String(row.unit) as UnitPuskesmas,
    role: row.role === 'admin' ? 'admin' : 'staff',
    createdAt: String(row.created_at),
  };
}

async function authenticateRequest(
  req: express.Request
): Promise<{ user: EmployeeUser; tokenHash: string } | null> {
  const token = extractBearerToken(req.header('Authorization'));
  if (!token) return null;

  const tokenHash = await hashSessionToken(token);
  const nowIso = new Date().toISOString();

  const row = db
    .prepare(
      `SELECT u.id, u.username, u.nama_lengkap, u.jabatan, u.unit, u.role, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (String(row.expires_at) <= nowIso) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    user: mapUserRow(row),
    tokenHash,
  };
}

function fetchFullArchive(): PuskesmasArchiveStore {
  const suratRows = db
    .prepare('SELECT * FROM surat ORDER BY tanggal_surat DESC, updated_at DESC')
    .all() as Record<string, unknown>[];
  const notulenRows = db
    .prepare('SELECT * FROM notulen ORDER BY tanggal DESC, updated_at DESC')
    .all() as Record<string, unknown>[];
  const rtlRows = db
    .prepare('SELECT * FROM tindak_lanjut ORDER BY target_tanggal ASC')
    .all() as Record<string, unknown>[];
  const laporanRows = db
    .prepare('SELECT * FROM laporan ORDER BY tanggal_laporan DESC, updated_at DESC')
    .all() as Record<string, unknown>[];
  const suratTugasRows = db
    .prepare('SELECT * FROM surat_tugas ORDER BY tanggal_surat DESC, updated_at DESC')
    .all() as Record<string, unknown>[];
  const kegiatanRows = db
    .prepare('SELECT * FROM laporan_kegiatan ORDER BY tanggal_laporan DESC, updated_at DESC')
    .all() as Record<string, unknown>[];

  const rtlByNotulen = new Map<string, TindakLanjutItem[]>();
  for (const row of rtlRows) {
    const notulenId = String(row.notulen_id ?? '');
    const list = rtlByNotulen.get(notulenId) ?? [];
    list.push({
      id: String(row.id),
      uraian: String(row.uraian),
      penanggungJawab: String(row.penanggung_jawab),
      unit: String(row.unit) as UnitPuskesmas,
      targetTanggal: String(row.target_tanggal),
      status: String(row.status) as StatusRTL,
    });
    rtlByNotulen.set(notulenId, list);
  }

  const surat: SuratRecord[] = suratRows.map((row) => ({
    id: String(row.id),
    kategori: String(row.kategori) as KategoriSurat,
    nomorSurat: String(row.nomor_surat),
    tanggalSurat: String(row.tanggal_surat),
    tanggalCatat: String(row.tanggal_catat),
    pengirimAtauTujuan: String(row.pengirim_atau_tujuan),
    perihal: String(row.perihal),
    jenisSurat: String(row.jenis_surat) as JenisSurat,
    sifat: String(row.sifat) as SifatSurat,
    unitTerkait: String(row.unit_terkait) as UnitPuskesmas,
    status: String(row.status) as StatusSurat,
    lokasiArsip: String(row.lokasi_arsip),
    disposisi: String(row.disposisi ?? ''),
    ringkasan: String(row.ringkasan ?? ''),
    linkedNotulenId: row.linked_notulen_id ? String(row.linked_notulen_id) : undefined,
    updatedAt: String(row.updated_at),
  }));

  const notulen: NotulenRecord[] = notulenRows.map((row) => {
    const id = String(row.id);
    return {
      id,
      nomorNotulen: String(row.nomor_notulen),
      judulRapat: String(row.judul_rapat),
      jenisRapat: String(row.jenis_rapat) as JenisRapat,
      tanggal: String(row.tanggal),
      waktuMulai: String(row.waktu_mulai),
      waktuSelesai: String(row.waktu_selesai),
      tempat: String(row.tempat),
      pimpinanRapat: String(row.pimpinan_rapat),
      notulis: String(row.notulis),
      jumlahPeserta: Number(row.jumlah_peserta ?? 1),
      daftarPeserta: safeParseStringArray(row.daftar_peserta_json),
      agenda: String(row.agenda ?? ''),
      pembahasan: String(row.pembahasan ?? ''),
      keputusan: String(row.keputusan ?? ''),
      tindakLanjut: rtlByNotulen.get(id) ?? [],
      status: String(row.status) as StatusNotulen,
      linkedSuratId: row.linked_surat_id ? String(row.linked_surat_id) : undefined,
      updatedAt: String(row.updated_at),
    };
  });

  const laporan: LaporanRapatRecord[] = laporanRows.map((row) => ({
    id: String(row.id),
    nomorLaporan: String(row.nomor_laporan),
    judulLaporan: String(row.judul_laporan),
    periode: String(row.periode),
    tanggalLaporan: String(row.tanggal_laporan),
    jenisRapat: String(row.jenis_rapat) as JenisRapat,
    notulenId: row.notulen_id ? String(row.notulen_id) : undefined,
    penyusun: String(row.penyusun),
    ringkasanEksekutif: String(row.ringkasan_eksekutif ?? ''),
    capaianDanEvaluasi: String(row.capaian_dan_evaluasi ?? ''),
    kendalaDanHambatan: String(row.kendala_dan_hambatan ?? ''),
    rekomendasi: String(row.rekomendasi ?? ''),
    statusVerifikasi: String(row.status_verifikasi) as StatusVerifikasiLaporan,
    catatanKepala: row.catatan_kepala ? String(row.catatan_kepala) : undefined,
    updatedAt: String(row.updated_at),
  }));

  const suratTugas: SuratTugasRecord[] = suratTugasRows.map((row) => ({
    id: String(row.id),
    nomorSuratTugas: String(row.nomor_surat_tugas),
    tanggalSurat: String(row.tanggal_surat),
    dasarPenugasan: String(row.dasar_penugasan ?? ''),
    maksudTugas: String(row.maksud_tugas),
    tujuanLokasi: String(row.tujuan_lokasi),
    tanggalMulai: String(row.tanggal_mulai),
    tanggalSelesai: String(row.tanggal_selesai),
    unitTerkait: String(row.unit_terkait) as UnitPuskesmas,
    kendaraanAtauBiaya: String(row.kendaraan_atau_biaya ?? ''),
    petugas: safeParsePetugasArray(row.petugas_json),
    pejabatPenandatanganNama: String(row.pejabat_penandatangan_nama),
    pejabatPenandatanganJabatan: String(row.pejabat_penandatangan_jabatan),
    pejabatPenandatanganNip: String(row.pejabat_penandatangan_nip ?? ''),
    status: String(row.status) as StatusSuratTugas,
    linkedSuratId: row.linked_surat_id ? String(row.linked_surat_id) : undefined,
    updatedAt: String(row.updated_at),
  }));

  const laporanKegiatan: LaporanKegiatanRecord[] = kegiatanRows.map((row) => ({
    id: String(row.id),
    nomorLaporan: String(row.nomor_laporan),
    judulKegiatan: String(row.judul_kegiatan),
    tanggalLaporan: String(row.tanggal_laporan),
    tanggalPelaksanaan: String(row.tanggal_pelaksanaan),
    lokasiKegiatan: String(row.lokasi_kegiatan),
    suratTugasId: row.surat_tugas_id ? String(row.surat_tugas_id) : undefined,
    pelaksana: String(row.pelaksana),
    unitTerkait: String(row.unit_terkait) as UnitPuskesmas,
    sasaranPeserta: String(row.sasaran_peserta ?? ''),
    latarBelakang: String(row.latar_belakang ?? ''),
    tujuanKegiatan: String(row.tujuan_kegiatan ?? ''),
    hasilKegiatan: String(row.hasil_kegiatan ?? ''),
    kendalaDanSaran: String(row.kendala_dan_saran ?? ''),
    status: String(row.status) as StatusLaporanKegiatan,
    pejabatMengetahuiNama: String(row.pejabat_mengetahui_nama),
    pejabatMengetahuiJabatan: String(row.pejabat_mengetahui_jabatan),
    pejabatMengetahuiNip: String(row.pejabat_mengetahui_nip ?? ''),
    updatedAt: String(row.updated_at),
  }));

  return { surat, notulen, laporan, suratTugas, laporanKegiatan };
}

function fetchPuskesmasProfile(): PuskesmasProfile {
  const profileRow = db
    .prepare('SELECT * FROM puskesmas_profile WHERE id = ?')
    .get('default') as Record<string, unknown> | undefined;
  const pejabatRows = db
    .prepare('SELECT * FROM pejabat_puskesmas ORDER BY urutan ASC')
    .all() as Record<string, unknown>[];

  if (!profileRow) {
    return INITIAL_PUSKESMAS_PROFILE;
  }

  const pejabat: PejabatPuskesmas[] = pejabatRows.map((row, idx) => ({
    id: String(row.id),
    jabatan: String(row.jabatan),
    nama: String(row.nama),
    nip: String(row.nip ?? ''),
    pangkatGolongan: String(row.pangkat_golongan ?? ''),
    urutan: Number(row.urutan ?? idx + 1),
  }));

  return {
    namaInstansiInduk: String(profileRow.nama_instansi_induk),
    namaPuskesmas: String(profileRow.nama_puskesmas),
    kodePuskesmas: String(profileRow.kode_puskesmas ?? ''),
    alamat: String(profileRow.alamat ?? ''),
    kotaWilayah: String(profileRow.kota_wilayah ?? 'Kebonagung'),
    telepon: String(profileRow.telepon ?? ''),
    email: String(profileRow.email ?? ''),
    website: String(profileRow.website ?? ''),
    kopSubjudul: String(profileRow.kop_subjudul ?? ''),
    pejabat,
    updatedAt: String(profileRow.updated_at),
  };
}

function savePuskesmasProfile(profile: PuskesmasProfile): void {
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO puskesmas_profile (
        id, nama_instansi_induk, nama_puskesmas, kode_puskesmas, alamat,
        kota_wilayah, telepon, email, website, kop_subjudul, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        nama_instansi_induk = excluded.nama_instansi_induk,
        nama_puskesmas = excluded.nama_puskesmas,
        kode_puskesmas = excluded.kode_puskesmas,
        alamat = excluded.alamat,
        kota_wilayah = excluded.kota_wilayah,
        telepon = excluded.telepon,
        email = excluded.email,
        website = excluded.website,
        kop_subjudul = excluded.kop_subjudul,
        updated_at = excluded.updated_at`
    ).run(
      'default',
      profile.namaInstansiInduk,
      profile.namaPuskesmas,
      profile.kodePuskesmas,
      profile.alamat,
      profile.kotaWilayah,
      profile.telepon,
      profile.email,
      profile.website,
      profile.kopSubjudul,
      profile.updatedAt
    );

    db.prepare('DELETE FROM pejabat_puskesmas').run();
    const insertPejabat = db.prepare(
      `INSERT INTO pejabat_puskesmas (id, jabatan, nama, nip, pangkat_golongan, urutan)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const p of profile.pejabat) {
      insertPejabat.run(p.id, p.jabatan, p.nama, p.nip, p.pangkatGolongan, p.urutan);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function upsertNotulen(rec: NotulenRecord): void {
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO notulen (
        id, nomor_notulen, judul_rapat, jenis_rapat, tanggal, waktu_mulai, waktu_selesai,
        tempat, pimpinan_rapat, notulis, jumlah_peserta, daftar_peserta_json,
        agenda, pembahasan, keputusan, status, linked_surat_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        nomor_notulen = excluded.nomor_notulen,
        judul_rapat = excluded.judul_rapat,
        jenis_rapat = excluded.jenis_rapat,
        tanggal = excluded.tanggal,
        waktu_mulai = excluded.waktu_mulai,
        waktu_selesai = excluded.waktu_selesai,
        tempat = excluded.tempat,
        pimpinan_rapat = excluded.pimpinan_rapat,
        notulis = excluded.notulis,
        jumlah_peserta = excluded.jumlah_peserta,
        daftar_peserta_json = excluded.daftar_peserta_json,
        agenda = excluded.agenda,
        pembahasan = excluded.pembahasan,
        keputusan = excluded.keputusan,
        status = excluded.status,
        linked_surat_id = excluded.linked_surat_id,
        updated_at = excluded.updated_at`
    ).run(
      rec.id,
      rec.nomorNotulen,
      rec.judulRapat,
      rec.jenisRapat,
      rec.tanggal,
      rec.waktuMulai,
      rec.waktuSelesai,
      rec.tempat,
      rec.pimpinanRapat,
      rec.notulis,
      rec.jumlahPeserta,
      JSON.stringify(rec.daftarPeserta),
      rec.agenda,
      rec.pembahasan,
      rec.keputusan,
      rec.status,
      rec.linkedSuratId ?? null,
      rec.updatedAt
    );

    db.prepare('DELETE FROM tindak_lanjut WHERE notulen_id = ?').run(rec.id);
    const insertRtl = db.prepare(
      `INSERT INTO tindak_lanjut (id, notulen_id, uraian, penanggung_jawab, unit, target_tanggal, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const rtl of rec.tindakLanjut) {
      insertRtl.run(rtl.id, rec.id, rtl.uraian, rtl.penanggungJawab, rtl.unit, rtl.targetTanggal, rtl.status);
    }

    if (rec.linkedSuratId) {
      db.prepare('UPDATE surat SET linked_notulen_id = ?, updated_at = ? WHERE id = ?').run(
        rec.id,
        rec.updatedAt,
        rec.linkedSuratId
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function upsertSurat(rec: SuratRecord): void {
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO surat (
        id, kategori, nomor_surat, tanggal_surat, tanggal_catat,
        pengirim_atau_tujuan, perihal, jenis_surat, sifat, unit_terkait,
        status, lokasi_arsip, disposisi, ringkasan, linked_notulen_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        kategori = excluded.kategori,
        nomor_surat = excluded.nomor_surat,
        tanggal_surat = excluded.tanggal_surat,
        tanggal_catat = excluded.tanggal_catat,
        pengirim_atau_tujuan = excluded.pengirim_atau_tujuan,
        perihal = excluded.perihal,
        jenis_surat = excluded.jenis_surat,
        sifat = excluded.sifat,
        unit_terkait = excluded.unit_terkait,
        status = excluded.status,
        lokasi_arsip = excluded.lokasi_arsip,
        disposisi = excluded.disposisi,
        ringkasan = excluded.ringkasan,
        linked_notulen_id = excluded.linked_notulen_id,
        updated_at = excluded.updated_at`
    ).run(
      rec.id,
      rec.kategori,
      rec.nomorSurat,
      rec.tanggalSurat,
      rec.tanggalCatat,
      rec.pengirimAtauTujuan,
      rec.perihal,
      rec.jenisSurat,
      rec.sifat,
      rec.unitTerkait,
      rec.status,
      rec.lokasiArsip,
      rec.disposisi,
      rec.ringkasan,
      rec.linkedNotulenId ?? null,
      rec.updatedAt
    );

    if (rec.linkedNotulenId) {
      db.prepare('UPDATE notulen SET linked_surat_id = ?, updated_at = ? WHERE id = ?').run(
        rec.id,
        rec.updatedAt,
        rec.linkedNotulenId
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function upsertLaporan(rec: LaporanRapatRecord): void {
  db.prepare(
    `INSERT INTO laporan (
      id, nomor_laporan, judul_laporan, periode, tanggal_laporan, jenis_rapat,
      notulen_id, penyusun, ringkasan_eksekutif, capaian_dan_evaluasi,
      kendala_dan_hambatan, rekomendasi, status_verifikasi, catatan_kepala, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nomor_laporan = excluded.nomor_laporan,
      judul_laporan = excluded.judul_laporan,
      periode = excluded.periode,
      tanggal_laporan = excluded.tanggal_laporan,
      jenis_rapat = excluded.jenis_rapat,
      notulen_id = excluded.notulen_id,
      penyusun = excluded.penyusun,
      ringkasan_eksekutif = excluded.ringkasan_eksekutif,
      capaian_dan_evaluasi = excluded.capaian_dan_evaluasi,
      kendala_dan_hambatan = excluded.kendala_dan_hambatan,
      rekomendasi = excluded.rekomendasi,
      status_verifikasi = excluded.status_verifikasi,
      catatan_kepala = excluded.catatan_kepala,
      updated_at = excluded.updated_at`
  ).run(
    rec.id,
    rec.nomorLaporan,
    rec.judulLaporan,
    rec.periode,
    rec.tanggalLaporan,
    rec.jenisRapat,
    rec.notulenId ?? null,
    rec.penyusun,
    rec.ringkasanEksekutif,
    rec.capaianDanEvaluasi,
    rec.kendalaDanHambatan,
    rec.rekomendasi,
    rec.statusVerifikasi,
    rec.catatanKepala ?? '',
    rec.updatedAt
  );
}

function upsertSuratTugas(rec: SuratTugasRecord): void {
  db.prepare(
    `INSERT INTO surat_tugas (
      id, nomor_surat_tugas, tanggal_surat, dasar_penugasan, maksud_tugas, tujuan_lokasi,
      tanggal_mulai, tanggal_selesai, unit_terkait, kendaraan_atau_biaya, petugas_json,
      pejabat_penandatangan_nama, pejabat_penandatangan_jabatan, pejabat_penandatangan_nip,
      status, linked_surat_id, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nomor_surat_tugas = excluded.nomor_surat_tugas,
      tanggal_surat = excluded.tanggal_surat,
      dasar_penugasan = excluded.dasar_penugasan,
      maksud_tugas = excluded.maksud_tugas,
      tujuan_lokasi = excluded.tujuan_lokasi,
      tanggal_mulai = excluded.tanggal_mulai,
      tanggal_selesai = excluded.tanggal_selesai,
      unit_terkait = excluded.unit_terkait,
      kendaraan_atau_biaya = excluded.kendaraan_atau_biaya,
      petugas_json = excluded.petugas_json,
      pejabat_penandatangan_nama = excluded.pejabat_penandatangan_nama,
      pejabat_penandatangan_jabatan = excluded.pejabat_penandatangan_jabatan,
      pejabat_penandatangan_nip = excluded.pejabat_penandatangan_nip,
      status = excluded.status,
      linked_surat_id = excluded.linked_surat_id,
      updated_at = excluded.updated_at`
  ).run(
    rec.id,
    rec.nomorSuratTugas,
    rec.tanggalSurat,
    rec.dasarPenugasan,
    rec.maksudTugas,
    rec.tujuanLokasi,
    rec.tanggalMulai,
    rec.tanggalSelesai,
    rec.unitTerkait,
    rec.kendaraanAtauBiaya,
    JSON.stringify(rec.petugas),
    rec.pejabatPenandatanganNama,
    rec.pejabatPenandatanganJabatan,
    rec.pejabatPenandatanganNip,
    rec.status,
    rec.linkedSuratId ?? null,
    rec.updatedAt
  );
}

function upsertLaporanKegiatan(rec: LaporanKegiatanRecord): void {
  db.prepare(
    `INSERT INTO laporan_kegiatan (
      id, nomor_laporan, judul_kegiatan, tanggal_laporan, tanggal_pelaksanaan, lokasi_kegiatan,
      surat_tugas_id, pelaksana, unit_terkait, sasaran_peserta, latar_belakang, tujuan_kegiatan,
      hasil_kegiatan, kendala_dan_saran, status,
      pejabat_mengetahui_nama, pejabat_mengetahui_jabatan, pejabat_mengetahui_nip, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nomor_laporan = excluded.nomor_laporan,
      judul_kegiatan = excluded.judul_kegiatan,
      tanggal_laporan = excluded.tanggal_laporan,
      tanggal_pelaksanaan = excluded.tanggal_pelaksanaan,
      lokasi_kegiatan = excluded.lokasi_kegiatan,
      surat_tugas_id = excluded.surat_tugas_id,
      pelaksana = excluded.pelaksana,
      unit_terkait = excluded.unit_terkait,
      sasaran_peserta = excluded.sasaran_peserta,
      latar_belakang = excluded.latar_belakang,
      tujuan_kegiatan = excluded.tujuan_kegiatan,
      hasil_kegiatan = excluded.hasil_kegiatan,
      kendala_dan_saran = excluded.kendala_dan_saran,
      status = excluded.status,
      pejabat_mengetahui_nama = excluded.pejabat_mengetahui_nama,
      pejabat_mengetahui_jabatan = excluded.pejabat_mengetahui_jabatan,
      pejabat_mengetahui_nip = excluded.pejabat_mengetahui_nip,
      updated_at = excluded.updated_at`
  ).run(
    rec.id,
    rec.nomorLaporan,
    rec.judulKegiatan,
    rec.tanggalLaporan,
    rec.tanggalPelaksanaan,
    rec.lokasiKegiatan,
    rec.suratTugasId ?? null,
    rec.pelaksana,
    rec.unitTerkait,
    rec.sasaranPeserta,
    rec.latarBelakang,
    rec.tujuanKegiatan,
    rec.hasilKegiatan,
    rec.kendalaDanSaran,
    rec.status,
    rec.pejabatMengetahuiNama,
    rec.pejabatMengetahuiJabatan,
    rec.pejabatMengetahuiNip,
    rec.updatedAt
  );
}

function replaceWholeStore(store: PuskesmasArchiveStore): void {
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM tindak_lanjut; DELETE FROM laporan; DELETE FROM notulen; DELETE FROM surat; DELETE FROM laporan_kegiatan; DELETE FROM surat_tugas;');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  for (const s of store.surat) upsertSurat(s);
  for (const n of store.notulen) upsertNotulen(n);
  for (const l of store.laporan) upsertLaporan(l);
  for (const st of store.suratTugas ?? []) upsertSuratTugas(st);
  for (const lk of store.laporanKegiatan ?? []) upsertLaporanKegiatan(lk);
}

async function requireAuth(
  req: express.Request,
  res: express.Response
): Promise<{ user: EmployeeUser; tokenHash: string } | null> {
  const session = await authenticateRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return null;
  }
  return session;
}

async function startServer(): Promise<void> {
  runLocalMigrations();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1 AS ok').get();
    res.json({ ok: true, runtime: 'local-sqlite-d1-emulator' });
  });

  app.post('/api/auth/login', async (req, res) => {
    const parsed = validateLoginPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const userRow = db
      .prepare('SELECT * FROM users WHERE LOWER(username) = ?')
      .get(parsed.username) as Record<string, unknown> | undefined;

    if (!userRow || !(await verifyPassword(parsed.password, String(userRow.password_hash)))) {
      return res.status(401).json({ error: 'Username atau kata sandi salah.' });
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso);
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      String(userRow.id),
      expiresAt,
      nowIso
    );

    return res.json({
      token,
      user: mapUserRow(userRow),
    });
  });

  app.get('/api/auth/admin/status', (_req, res) => {
    const emailOtpEnabled = Boolean(process.env.RESEND_API_KEY?.trim());
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const primaryAdminRow = db
      .prepare('SELECT password_hash FROM users WHERE LOWER(username) = ?')
      .get(PRIMARY_ADMIN_EMAIL) as { password_hash: string } | undefined;

    const primaryAdminClaimed = Boolean(
      hasEnvPasscode || (primaryAdminRow && primaryAdminRow.password_hash.length > 0)
    );

    return res.json({
      emailOtpEnabled,
      primaryAdminClaimed,
      primaryAdminEmail: PRIMARY_ADMIN_EMAIL,
    });
  });

  app.post('/api/auth/admin/claim', async (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      return res.status(403).json({
        error: 'Aktivasi sandi dinonaktifkan karena kode sandi admin server telah diatur.',
      });
    }

    const parsed = validateAdminClaimPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    if (parsed.email !== PRIMARY_ADMIN_EMAIL) {
      return res.status(403).json({
        error: 'Aktivasi pertama kali hanya berlaku untuk email admin utama.',
      });
    }

    const adminRow = db
      .prepare('SELECT * FROM users WHERE LOWER(username) = ? AND role = ?')
      .get(PRIMARY_ADMIN_EMAIL, 'admin') as Record<string, unknown> | undefined;

    if (!adminRow) {
      return res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
    }
    if (String(adminRow.password_hash ?? '').length > 0) {
      return res.status(403).json({
        error: 'Akun admin sudah diaktivasi sebelumnya. Silakan masuk dengan kata sandi Anda.',
      });
    }

    const nextHash = await hashPassword(parsed.newPassword);
    const result = db
      .prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?')
      .run(nextHash, String(adminRow.id), '');

    if (Number(result.changes ?? 0) === 0) {
      return res.status(403).json({
        error: 'Akun admin sudah diaktivasi. Silakan masuk dengan kata sandi Anda.',
      });
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      String(adminRow.id),
      expiresAt,
      nowIso
    );

    return res.json({
      token,
      user: mapUserRow(adminRow),
    });
  });

  app.post('/api/auth/admin/login', async (req, res) => {
    const parsed = validateLoginPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const userRow = db
      .prepare('SELECT * FROM users WHERE LOWER(username) = ? AND role = ?')
      .get(parsed.username, 'admin') as Record<string, unknown> | undefined;

    if (!userRow) {
      return res.status(401).json({ error: 'Email admin atau kata sandi salah.' });
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let authorized = false;

    if (parsed.username === PRIMARY_ADMIN_EMAIL && envPasscode && envPasscode.length > 0) {
      authorized = await constantTimeStringEqual(parsed.password, envPasscode);
    } else if (String(userRow.password_hash ?? '').length > 0) {
      authorized = await verifyPassword(parsed.password, String(userRow.password_hash));
    } else {
      return res.status(401).json({
        error: 'Sandi admin belum diaktivasi. Gunakan form Aktivasi Sandi Admin terlebih dahulu.',
      });
    }

    if (!authorized) {
      return res.status(401).json({ error: 'Email admin atau kata sandi salah.' });
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso);
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      String(userRow.id),
      expiresAt,
      nowIso
    );

    return res.json({
      token,
      user: mapUserRow(userRow),
    });
  });

  app.post('/api/auth/admin/request-otp', async (req, res) => {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error:
          'Layanan kirim OTP email belum dikonfigurasi (RESEND_API_KEY belum diatur). Gunakan masuk Admin lewat Email & Sandi.',
      });
    }

    const parsed = validateEmailOtpRequestPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const adminRow = db
      .prepare('SELECT id, username, nama_lengkap FROM users WHERE LOWER(username) = ? AND role = ?')
      .get(parsed.email, 'admin') as { id: string; username: string; nama_lengkap: string } | undefined;

    if (adminRow) {
      const otpCode = generateSixDigitOtp();
      const otpHash = await hashEmailOtp(parsed.email, otpCode);
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + OTP_DURATION_MS).toISOString();
      const otpId = `otp-${crypto.randomUUID().slice(0, 12)}`;

      db.prepare('DELETE FROM email_otps WHERE LOWER(email) = ? OR expires_at <= ?').run(
        parsed.email,
        nowIso
      );
      db.prepare(
        'INSERT INTO email_otps (id, email, otp_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, 0, ?, ?)'
      ).run(otpId, parsed.email, otpHash, expiresAt, nowIso);

      await sendAdminOtpEmail({
        apiKey,
        from: process.env.EMAIL_FROM?.trim() || 'Puskesmas Kebonagung <onboarding@resend.dev>',
        toEmail: adminRow.username,
        recipientName: adminRow.nama_lengkap,
        otpCode,
      });
    }

    return res.json({
      ok: true,
      message: 'Jika email terdaftar sebagai admin, kode verifikasi 6 digit telah dikirim.',
    });
  });

  app.post('/api/auth/admin/verify-otp', async (req, res) => {
    const parsed = validateEmailOtpVerifyPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const nowIso = new Date().toISOString();
    const otpRow = db
      .prepare('SELECT * FROM email_otps WHERE LOWER(email) = ? ORDER BY created_at DESC LIMIT 1')
      .get(parsed.email) as Record<string, unknown> | undefined;

    if (!otpRow || String(otpRow.expires_at) <= nowIso) {
      return res.status(401).json({
        error: 'Kode verifikasi kedaluwarsa atau belum diminta. Silakan kirim ulang kode.',
      });
    }

    const attempts = Number(otpRow.attempts ?? 0);
    if (attempts >= 5) {
      db.prepare('DELETE FROM email_otps WHERE id = ?').run(String(otpRow.id));
      return res.status(429).json({
        error: 'Terlalu banyak percobaan gagal. Silakan minta kode verifikasi baru.',
      });
    }

    const candidateHash = await hashEmailOtp(parsed.email, parsed.code);
    const isMatch = await constantTimeStringEqual(candidateHash, String(otpRow.otp_hash));

    if (!isMatch) {
      db.prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?').run(String(otpRow.id));
      return res.status(401).json({ error: 'Kode verifikasi 6 digit tidak sesuai.' });
    }

    const adminRow = db
      .prepare('SELECT * FROM users WHERE LOWER(username) = ? AND role = ?')
      .get(parsed.email, 'admin') as Record<string, unknown> | undefined;

    if (!adminRow) {
      return res.status(401).json({ error: 'Akun admin tidak ditemukan.' });
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    db.prepare('DELETE FROM email_otps WHERE id = ?').run(String(otpRow.id));
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso);
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      String(adminRow.id),
      expiresAt,
      nowIso
    );

    return res.json({
      token,
      user: mapUserRow(adminRow),
    });
  });

  app.get('/api/auth/me', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    return res.json({ user: session.user });
  });

  app.post('/api/auth/logout', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(session.tokenHash);
    return res.json({ ok: true });
  });

  app.post('/api/auth/change-password', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;

    const parsed = validateChangePasswordPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const userRow = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(session.user.id) as { password_hash: string } | undefined;

    if (!userRow || !(await verifyPassword(parsed.currentPassword, userRow.password_hash))) {
      return res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
    }

    const nextHash = await hashPassword(parsed.newPassword);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, session.user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(
      session.user.id,
      session.tokenHash
    );

    return res.json({ ok: true });
  });

  app.get('/api/users', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Hanya admin Tata Usaha yang dapat melihat daftar akun.' });
    }
    const rows = db
      .prepare('SELECT id, username, nama_lengkap, jabatan, unit, role, created_at FROM users ORDER BY created_at ASC')
      .all() as Record<string, unknown>[];
    return res.json({ users: rows.map(mapUserRow) });
  });

  app.post('/api/users', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Hanya admin Tata Usaha yang dapat menambah akun karyawan.' });
    }
    const parsed = validateCreateEmployeePayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(username) = ?')
      .get(parsed.data.username);
    if (existing) {
      return res.status(409).json({ error: 'Username email tersebut sudah terdaftar.' });
    }

    const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const createdAt = new Date().toISOString();
    const passwordHash = await hashPassword(parsed.data.password);

    db.prepare(
      'INSERT INTO users (id, username, nama_lengkap, jabatan, unit, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      parsed.data.username,
      parsed.data.namaLengkap,
      parsed.data.jabatan,
      parsed.data.unit,
      parsed.data.role,
      passwordHash,
      createdAt
    );

    return res.json({
      ok: true,
      user: {
        id,
        username: parsed.data.username,
        namaLengkap: parsed.data.namaLengkap,
        jabatan: parsed.data.jabatan,
        unit: parsed.data.unit,
        role: parsed.data.role,
        createdAt,
      },
    });
  });

  app.delete('/api/users/:id', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Hanya admin Tata Usaha yang dapat menghapus akun.' });
    }
    const targetId = req.params.id;
    if (!isValidId(targetId)) return res.status(400).json({ error: 'ID tidak valid.' });
    if (targetId === session.user.id) {
      return res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' });
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
    return res.json({ ok: true });
  });

  app.get('/api/archive', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    return res.json(fetchFullArchive());
  });

  app.post('/api/notulen', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateNotulenPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertNotulen(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/notulen', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateNotulenPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertNotulen(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/notulen/:id', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE surat SET linked_notulen_id = NULL WHERE linked_notulen_id = ?').run(id);
      db.prepare('UPDATE laporan SET notulen_id = NULL WHERE notulen_id = ?').run(id);
      db.prepare('DELETE FROM tindak_lanjut WHERE notulen_id = ?').run(id);
      db.prepare('DELETE FROM notulen WHERE id = ?').run(id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return res.json({ ok: true });
  });

  app.patch('/api/notulen/:id/rtl/:rtlId', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const { id, rtlId } = req.params;
    if (!isValidId(id) || !isValidId(rtlId)) {
      return res.status(400).json({ error: 'ID tidak valid.' });
    }
    const status = (req.body as { status?: unknown })?.status;
    if (!validateRtlStatus(status)) {
      return res.status(400).json({ error: 'Status RTL tidak valid.' });
    }
    db.prepare('UPDATE tindak_lanjut SET status = ? WHERE id = ? AND notulen_id = ?').run(status, rtlId, id);
    db.prepare('UPDATE notulen SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    return res.json({ ok: true });
  });

  app.post('/api/laporan', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateLaporanPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertLaporan(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/laporan', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateLaporanPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertLaporan(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/laporan/:id', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    db.prepare('DELETE FROM laporan WHERE id = ?').run(id);
    return res.json({ ok: true });
  });

  app.post('/api/surat', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateSuratPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertSurat(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/surat', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateSuratPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertSurat(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/surat/:id', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE notulen SET linked_surat_id = NULL WHERE linked_surat_id = ?').run(id);
      db.prepare('DELETE FROM surat WHERE id = ?').run(id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return res.json({ ok: true });
  });

  app.post('/api/import', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Hanya admin Tata Usaha yang dapat memulihkan cadangan penuh.' });
    }
    const parsed = validateArchiveImportPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    replaceWholeStore(parsed.data);
    return res.json({ ok: true, data: fetchFullArchive() });
  });

  app.get('/api/profile', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    return res.json(fetchPuskesmasProfile());
  });

  app.put('/api/profile', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Hanya admin Tata Usaha yang dapat mengubah data dasar puskesmas dan pejabat.',
      });
    }
    const parsed = validatePuskesmasProfilePayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    savePuskesmasProfile(parsed.data);
    return res.json({ ok: true, data: fetchPuskesmasProfile() });
  });

  app.post('/api/profile', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Hanya admin Tata Usaha yang dapat mengubah data dasar puskesmas dan pejabat.',
      });
    }
    const parsed = validatePuskesmasProfilePayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    savePuskesmasProfile(parsed.data);
    return res.json({ ok: true, data: fetchPuskesmasProfile() });
  });

  app.post('/api/surat-tugas', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateSuratTugasPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertSuratTugas(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/surat-tugas', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateSuratTugasPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertSuratTugas(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/surat-tugas/:id', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE laporan_kegiatan SET surat_tugas_id = NULL WHERE surat_tugas_id = ?').run(id);
      db.prepare('DELETE FROM surat_tugas WHERE id = ?').run(id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return res.json({ ok: true });
  });

  app.post('/api/laporan-kegiatan', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateLaporanKegiatanPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertLaporanKegiatan(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/laporan-kegiatan', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const parsed = validateLaporanKegiatanPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertLaporanKegiatan(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/laporan-kegiatan/:id', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    db.prepare('DELETE FROM laporan_kegiatan WHERE id = ?').run(id);
    return res.json({ ok: true });
  });

  app.post('/api/reset', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Hanya admin Tata Usaha yang dapat mengatur ulang data contoh.' });
    }
    replaceWholeStore({
      ...INITIAL_ARCHIVE_DATA,
      suratTugas: INITIAL_SURAT_TUGAS,
      laporanKegiatan: INITIAL_LAPORAN_KEGIATAN,
    });
    return res.json({ ok: true, data: fetchFullArchive() });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan pada http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
