import {
  INITIAL_ARCHIVE_DATA,
  INITIAL_LAPORAN_KEGIATAN,
  INITIAL_PUSKESMAS_PROFILE,
  INITIAL_SURAT_TUGAS,
} from '../src/data/initialData';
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
} from '../src/types/archive';
import {
  extractBearerToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './auth';
import { ensureD1Ready } from './bootstrap';
import {
  constantTimeStringEqual,
  generateSixDigitOtp,
  hashEmailOtp,
  sendAdminOtpEmail,
} from './emailOtp';
import type { D1Database, D1PreparedStatement, WorkerEnv } from './types';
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
} from './validation';

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const OTP_DURATION_MS = 10 * 60 * 1000;
const PRIMARY_ADMIN_EMAIL = 'arisnurhidayanto@gmail.com';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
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
  request: Request,
  db: D1Database
): Promise<{ user: EmployeeUser; tokenHash: string } | null> {
  const token = extractBearerToken(request.headers.get('Authorization'));
  if (!token) return null;

  const tokenHash = await hashSessionToken(token);
  const nowIso = new Date().toISOString();

  const row = await db
    .prepare(
      `SELECT u.id, u.username, u.nama_lengkap, u.jabatan, u.unit, u.role, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .bind(tokenHash)
    .first<Record<string, unknown>>();

  if (!row) return null;
  if (String(row.expires_at) <= nowIso) {
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }

  return {
    user: mapUserRow(row),
    tokenHash,
  };
}

async function fetchFullArchive(db: D1Database): Promise<PuskesmasArchiveStore> {
  const [suratRes, notulenRes, rtlRes, laporanRes, suratTugasRes, kegiatanRes] = await Promise.all([
    db.prepare('SELECT * FROM surat ORDER BY tanggal_surat DESC, updated_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM notulen ORDER BY tanggal DESC, updated_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM tindak_lanjut ORDER BY target_tanggal ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM laporan ORDER BY tanggal_laporan DESC, updated_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM surat_tugas ORDER BY tanggal_surat DESC, updated_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM laporan_kegiatan ORDER BY tanggal_laporan DESC, updated_at DESC').all<Record<string, unknown>>(),
  ]);

  const rtlByNotulen = new Map<string, TindakLanjutItem[]>();
  for (const row of rtlRes.results) {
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

  const surat: SuratRecord[] = suratRes.results.map((row) => ({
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

  const notulen: NotulenRecord[] = notulenRes.results.map((row) => {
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

  const laporan: LaporanRapatRecord[] = laporanRes.results.map((row) => ({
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

  const suratTugas: SuratTugasRecord[] = suratTugasRes.results.map((row) => ({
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

  const laporanKegiatan: LaporanKegiatanRecord[] = kegiatanRes.results.map((row) => ({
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

async function fetchPuskesmasProfile(db: D1Database): Promise<PuskesmasProfile> {
  const [profileRow, pejabatRes] = await Promise.all([
    db.prepare('SELECT * FROM puskesmas_profile WHERE id = ?').bind('default').first<Record<string, unknown>>(),
    db.prepare('SELECT * FROM pejabat_puskesmas ORDER BY urutan ASC').all<Record<string, unknown>>(),
  ]);

  if (!profileRow) {
    return INITIAL_PUSKESMAS_PROFILE;
  }

  const pejabat: PejabatPuskesmas[] = pejabatRes.results.map((row, idx) => ({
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

async function savePuskesmasProfile(db: D1Database, profile: PuskesmasProfile): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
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
      )
      .bind(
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
      ),
    db.prepare('DELETE FROM pejabat_puskesmas'),
  ];

  for (const p of profile.pejabat) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO pejabat_puskesmas (id, jabatan, nama, nip, pangkat_golongan, urutan)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(p.id, p.jabatan, p.nama, p.nip, p.pangkatGolongan, p.urutan)
    );
  }

  await db.batch(stmts);
}

function buildNotulenUpsertStatements(db: D1Database, rec: NotulenRecord): D1PreparedStatement[] {
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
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
      )
      .bind(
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
      ),
    db.prepare('DELETE FROM tindak_lanjut WHERE notulen_id = ?').bind(rec.id),
  ];

  for (const rtl of rec.tindakLanjut) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO tindak_lanjut (id, notulen_id, uraian, penanggung_jawab, unit, target_tanggal, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(rtl.id, rec.id, rtl.uraian, rtl.penanggungJawab, rtl.unit, rtl.targetTanggal, rtl.status)
    );
  }

  if (rec.linkedSuratId) {
    stmts.push(
      db
        .prepare('UPDATE surat SET linked_notulen_id = ?, updated_at = ? WHERE id = ?')
        .bind(rec.id, rec.updatedAt, rec.linkedSuratId)
    );
  }

  return stmts;
}

function buildSuratUpsertStatements(db: D1Database, rec: SuratRecord): D1PreparedStatement[] {
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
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
      )
      .bind(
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
      ),
  ];

  if (rec.linkedNotulenId) {
    stmts.push(
      db
        .prepare('UPDATE notulen SET linked_surat_id = ?, updated_at = ? WHERE id = ?')
        .bind(rec.id, rec.updatedAt, rec.linkedNotulenId)
    );
  }

  return stmts;
}

function buildLaporanUpsertStatement(db: D1Database, rec: LaporanRapatRecord): D1PreparedStatement {
  return db
    .prepare(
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
    )
    .bind(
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

function buildSuratTugasUpsertStatement(db: D1Database, rec: SuratTugasRecord): D1PreparedStatement {
  return db
    .prepare(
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
    )
    .bind(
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

function buildLaporanKegiatanUpsertStatement(
  db: D1Database,
  rec: LaporanKegiatanRecord
): D1PreparedStatement {
  return db
    .prepare(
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
    )
    .bind(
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

async function replaceWholeStore(db: D1Database, store: PuskesmasArchiveStore): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM tindak_lanjut'),
    db.prepare('DELETE FROM laporan'),
    db.prepare('DELETE FROM notulen'),
    db.prepare('DELETE FROM surat'),
    db.prepare('DELETE FROM laporan_kegiatan'),
    db.prepare('DELETE FROM surat_tugas'),
  ];

  for (const s of store.surat) {
    stmts.push(...buildSuratUpsertStatements(db, s));
  }
  for (const n of store.notulen) {
    stmts.push(...buildNotulenUpsertStatements(db, n));
  }
  for (const l of store.laporan) {
    stmts.push(buildLaporanUpsertStatement(db, l));
  }
  for (const st of store.suratTugas ?? []) {
    stmts.push(buildSuratTugasUpsertStatement(db, st));
  }
  for (const lk of store.laporanKegiatan ?? []) {
    stmts.push(buildLaporanKegiatanUpsertStatement(db, lk));
  }

  await db.batch(stmts);
}

async function handleApiRequest(request: Request, env: WorkerEnv): Promise<Response> {
  if (!env || !env.DB) {
    return jsonResponse(
      { error: 'Binding database D1 (DB) belum terpasang pada Cloudflare Worker.' },
      500
    );
  }

  await ensureD1Ready(env.DB);

  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method.toUpperCase();

  if (pathname === '/api/health' && method === 'GET') {
    await env.DB.prepare('SELECT 1 AS ok').first();
    return jsonResponse({ ok: true, runtime: 'cloudflare-workers-d1' });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await readJsonBody(request);
    const parsed = validateLoginPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);

    const userRow = await env.DB
      .prepare('SELECT * FROM users WHERE LOWER(username) = ?')
      .bind(parsed.username)
      .first<Record<string, unknown>>();

    if (!userRow || !(await verifyPassword(parsed.password, String(userRow.password_hash)))) {
      return jsonResponse({ error: 'Username atau kata sandi salah.' }, 401);
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(nowIso),
      env.DB
        .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
        .bind(tokenHash, String(userRow.id), expiresAt, nowIso),
    ]);

    return jsonResponse({
      token,
      user: mapUserRow(userRow),
    });
  }

  if (pathname === '/api/auth/admin/status' && method === 'GET') {
    const emailOtpEnabled = Boolean(env.RESEND_API_KEY && env.RESEND_API_KEY.trim().length > 0);
    const hasEnvPasscode = Boolean(env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0);
    const primaryAdminRow = await env.DB
      .prepare('SELECT password_hash FROM users WHERE LOWER(username) = ?')
      .bind(PRIMARY_ADMIN_EMAIL)
      .first<{ password_hash: string }>();

    const primaryAdminClaimed = Boolean(
      hasEnvPasscode || (primaryAdminRow && primaryAdminRow.password_hash.length > 0)
    );

    return jsonResponse({
      emailOtpEnabled,
      primaryAdminClaimed,
      primaryAdminEmail: PRIMARY_ADMIN_EMAIL,
    });
  }

  if (pathname === '/api/auth/admin/claim' && method === 'POST') {
    if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
      return jsonResponse(
        { error: 'Aktivasi sandi dinonaktifkan karena kode sandi admin server telah diatur.' },
        403
      );
    }

    const body = await readJsonBody(request);
    const parsed = validateAdminClaimPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);

    if (parsed.email !== PRIMARY_ADMIN_EMAIL) {
      return jsonResponse(
        { error: 'Aktivasi pertama kali hanya berlaku untuk email admin utama.' },
        403
      );
    }

    const adminRow = await env.DB
      .prepare('SELECT * FROM users WHERE LOWER(username) = ? AND role = ?')
      .bind(PRIMARY_ADMIN_EMAIL, 'admin')
      .first<Record<string, unknown>>();

    if (!adminRow) {
      return jsonResponse({ error: 'Akun admin tidak ditemukan.' }, 404);
    }
    if (String(adminRow.password_hash ?? '').length > 0) {
      return jsonResponse(
        { error: 'Akun admin sudah diaktivasi sebelumnya. Silakan masuk dengan kata sandi Anda.' },
        403
      );
    }

    const nextHash = await hashPassword(parsed.newPassword);
    const updateRes = await env.DB
      .prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?')
      .bind(nextHash, String(adminRow.id), '')
      .run();

    const changes = Number((updateRes.meta as { changes?: number } | undefined)?.changes ?? 0);
    if (changes === 0) {
      return jsonResponse(
        { error: 'Akun admin sudah diaktivasi. Silakan masuk dengan kata sandi Anda.' },
        403
      );
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    await env.DB
      .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .bind(tokenHash, String(adminRow.id), expiresAt, nowIso)
      .run();

    return jsonResponse({
      token,
      user: mapUserRow(adminRow),
    });
  }

  if (pathname === '/api/auth/admin/login' && method === 'POST') {
    const body = await readJsonBody(request);
    const parsed = validateLoginPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);

    const userRow = await env.DB
      .prepare('SELECT * FROM users WHERE LOWER(username) = ? AND role = ?')
      .bind(parsed.username, 'admin')
      .first<Record<string, unknown>>();

    if (!userRow) {
      return jsonResponse({ error: 'Email admin atau kata sandi salah.' }, 401);
    }

    const envPasscode = env.ADMIN_PASSCODE?.trim();
    let authorized = false;

    if (parsed.username === PRIMARY_ADMIN_EMAIL && envPasscode && envPasscode.length > 0) {
      authorized = await constantTimeStringEqual(parsed.password, envPasscode);
    } else if (String(userRow.password_hash ?? '').length > 0) {
      authorized = await verifyPassword(parsed.password, String(userRow.password_hash));
    } else {
      return jsonResponse(
        { error: 'Sandi admin belum diaktivasi. Gunakan form Aktivasi Sandi Admin terlebih dahulu.' },
        401
      );
    }

    if (!authorized) {
      return jsonResponse({ error: 'Email admin atau kata sandi salah.' }, 401);
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(nowIso),
      env.DB
        .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
        .bind(tokenHash, String(userRow.id), expiresAt, nowIso),
    ]);

    return jsonResponse({
      token,
      user: mapUserRow(userRow),
    });
  }

  if (pathname === '/api/auth/admin/request-otp' && method === 'POST') {
    const apiKey = env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'Layanan kirim OTP email belum dikonfigurasi (RESEND_API_KEY belum diatur). Gunakan masuk Admin lewat Email & Sandi.',
        },
        503
      );
    }

    const body = await readJsonBody(request);
    const parsed = validateEmailOtpRequestPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);

    const adminRow = await env.DB
      .prepare('SELECT id, username, nama_lengkap FROM users WHERE LOWER(username) = ? AND role = ?')
      .bind(parsed.email, 'admin')
      .first<{ id: string; username: string; nama_lengkap: string }>();

    if (adminRow) {
      const otpCode = generateSixDigitOtp();
      const otpHash = await hashEmailOtp(parsed.email, otpCode);
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + OTP_DURATION_MS).toISOString();
      const otpId = `otp-${crypto.randomUUID().slice(0, 12)}`;

      await env.DB.batch([
        env.DB.prepare('DELETE FROM email_otps WHERE LOWER(email) = ? OR expires_at <= ?').bind(
          parsed.email,
          nowIso
        ),
        env.DB
          .prepare(
            'INSERT INTO email_otps (id, email, otp_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, 0, ?, ?)'
          )
          .bind(otpId, parsed.email, otpHash, expiresAt, nowIso),
      ]);

      await sendAdminOtpEmail({
        apiKey,
        from: env.EMAIL_FROM?.trim() || 'Puskesmas Kebonagung <onboarding@resend.dev>',
        toEmail: adminRow.username,
        recipientName: adminRow.nama_lengkap,
        otpCode,
      });
    }

    return jsonResponse({
      ok: true,
      message: 'Jika email terdaftar sebagai admin, kode verifikasi 6 digit telah dikirim.',
    });
  }

  if (pathname === '/api/auth/admin/verify-otp' && method === 'POST') {
    const body = await readJsonBody(request);
    const parsed = validateEmailOtpVerifyPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);

    const nowIso = new Date().toISOString();
    const otpRow = await env.DB
      .prepare('SELECT * FROM email_otps WHERE LOWER(email) = ? ORDER BY created_at DESC LIMIT 1')
      .bind(parsed.email)
      .first<Record<string, unknown>>();

    if (!otpRow || String(otpRow.expires_at) <= nowIso) {
      return jsonResponse(
        { error: 'Kode verifikasi kedaluwarsa atau belum diminta. Silakan kirim ulang kode.' },
        401
      );
    }

    const attempts = Number(otpRow.attempts ?? 0);
    if (attempts >= 5) {
      await env.DB.prepare('DELETE FROM email_otps WHERE id = ?').bind(String(otpRow.id)).run();
      return jsonResponse(
        { error: 'Terlalu banyak percobaan gagal. Silakan minta kode verifikasi baru.' },
        429
      );
    }

    const candidateHash = await hashEmailOtp(parsed.email, parsed.code);
    const isMatch = await constantTimeStringEqual(candidateHash, String(otpRow.otp_hash));

    if (!isMatch) {
      await env.DB
        .prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?')
        .bind(String(otpRow.id))
        .run();
      return jsonResponse({ error: 'Kode verifikasi 6 digit tidak sesuai.' }, 401);
    }

    const adminRow = await env.DB
      .prepare('SELECT * FROM users WHERE LOWER(username) = ? AND role = ?')
      .bind(parsed.email, 'admin')
      .first<Record<string, unknown>>();

    if (!adminRow) {
      return jsonResponse({ error: 'Akun admin tidak ditemukan.' }, 401);
    }

    const token = generateSessionToken();
    const tokenHash = await hashSessionToken(token);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

    await env.DB.batch([
      env.DB.prepare('DELETE FROM email_otps WHERE id = ?').bind(String(otpRow.id)),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(nowIso),
      env.DB
        .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
        .bind(tokenHash, String(adminRow.id), expiresAt, nowIso),
    ]);

    return jsonResponse({
      token,
      user: mapUserRow(adminRow),
    });
  }

  const session = await authenticateRequest(request, env.DB);
  if (!session) {
    return jsonResponse({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' }, 401);
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    return jsonResponse({ user: session.user });
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.tokenHash).run();
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/auth/change-password' && method === 'POST') {
    const body = await readJsonBody(request);
    const parsed = validateChangePasswordPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);

    const userRow = await env.DB
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .bind(session.user.id)
      .first<{ password_hash: string }>();

    if (!userRow || !(await verifyPassword(parsed.currentPassword, userRow.password_hash))) {
      return jsonResponse({ error: 'Kata sandi saat ini tidak sesuai.' }, 400);
    }

    const nextHash = await hashPassword(parsed.newPassword);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(nextHash, session.user.id),
      env.DB
        .prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?')
        .bind(session.user.id, session.tokenHash),
    ]);

    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/users' && method === 'GET') {
    if (session.user.role !== 'admin') {
      return jsonResponse({ error: 'Hanya admin Tata Usaha yang dapat melihat daftar akun.' }, 403);
    }
    const res = await env.DB
      .prepare('SELECT id, username, nama_lengkap, jabatan, unit, role, created_at FROM users ORDER BY created_at ASC')
      .all<Record<string, unknown>>();
    return jsonResponse({ users: res.results.map(mapUserRow) });
  }

  if (pathname === '/api/users' && method === 'POST') {
    if (session.user.role !== 'admin') {
      return jsonResponse({ error: 'Hanya admin Tata Usaha yang dapat menambah akun karyawan.' }, 403);
    }
    const body = await readJsonBody(request);
    const parsed = validateCreateEmployeePayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);

    const existing = await env.DB
      .prepare('SELECT id FROM users WHERE LOWER(username) = ?')
      .bind(parsed.data.username)
      .first();
    if (existing) {
      return jsonResponse({ error: 'Username email tersebut sudah terdaftar.' }, 409);
    }

    const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const createdAt = new Date().toISOString();
    const passwordHash = await hashPassword(parsed.data.password);

    await env.DB
      .prepare(
        'INSERT INTO users (id, username, nama_lengkap, jabatan, unit, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        id,
        parsed.data.username,
        parsed.data.namaLengkap,
        parsed.data.jabatan,
        parsed.data.unit,
        parsed.data.role,
        passwordHash,
        createdAt
      )
      .run();

    return jsonResponse({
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
  }

  const userDeleteMatch = pathname.match(/^\/api\/users\/([a-zA-Z0-9_-]+)$/);
  if (userDeleteMatch && method === 'DELETE') {
    if (session.user.role !== 'admin') {
      return jsonResponse({ error: 'Hanya admin Tata Usaha yang dapat menghapus akun.' }, 403);
    }
    const targetId = userDeleteMatch[1];
    if (targetId === session.user.id) {
      return jsonResponse({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' }, 400);
    }
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(targetId).run();
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/archive' && method === 'GET') {
    const data = await fetchFullArchive(env.DB);
    return jsonResponse(data);
  }

  if (pathname === '/api/notulen' && (method === 'POST' || method === 'PUT')) {
    const body = await readJsonBody(request);
    const parsed = validateNotulenPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);
    await env.DB.batch(buildNotulenUpsertStatements(env.DB, parsed.data));
    return jsonResponse({ ok: true, data: parsed.data });
  }

  const notulenMatch = pathname.match(/^\/api\/notulen\/([a-zA-Z0-9_-]+)$/);
  if (notulenMatch && method === 'DELETE') {
    const id = notulenMatch[1];
    if (!isValidId(id)) return jsonResponse({ error: 'ID tidak valid.' }, 400);
    await env.DB.batch([
      env.DB.prepare('UPDATE surat SET linked_notulen_id = NULL WHERE linked_notulen_id = ?').bind(id),
      env.DB.prepare('UPDATE laporan SET notulen_id = NULL WHERE notulen_id = ?').bind(id),
      env.DB.prepare('DELETE FROM tindak_lanjut WHERE notulen_id = ?').bind(id),
      env.DB.prepare('DELETE FROM notulen WHERE id = ?').bind(id),
    ]);
    return jsonResponse({ ok: true });
  }

  const rtlMatch = pathname.match(/^\/api\/notulen\/([a-zA-Z0-9_-]+)\/rtl\/([a-zA-Z0-9_-]+)$/);
  if (rtlMatch && method === 'PATCH') {
    const [, notulenId, rtlId] = rtlMatch;
    if (!isValidId(notulenId) || !isValidId(rtlId)) {
      return jsonResponse({ error: 'ID tidak valid.' }, 400);
    }
    const body = (await readJsonBody(request)) as { status?: unknown } | null;
    if (!body || !validateRtlStatus(body.status)) {
      return jsonResponse({ error: 'Status RTL tidak valid.' }, 400);
    }
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare('UPDATE tindak_lanjut SET status = ? WHERE id = ? AND notulen_id = ?').bind(
        body.status,
        rtlId,
        notulenId
      ),
      env.DB.prepare('UPDATE notulen SET updated_at = ? WHERE id = ?').bind(now, notulenId),
    ]);
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/laporan' && (method === 'POST' || method === 'PUT')) {
    const body = await readJsonBody(request);
    const parsed = validateLaporanPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);
    await buildLaporanUpsertStatement(env.DB, parsed.data).run();
    return jsonResponse({ ok: true, data: parsed.data });
  }

  const laporanMatch = pathname.match(/^\/api\/laporan\/([a-zA-Z0-9_-]+)$/);
  if (laporanMatch && method === 'DELETE') {
    const id = laporanMatch[1];
    if (!isValidId(id)) return jsonResponse({ error: 'ID tidak valid.' }, 400);
    await env.DB.prepare('DELETE FROM laporan WHERE id = ?').bind(id).run();
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/surat' && (method === 'POST' || method === 'PUT')) {
    const body = await readJsonBody(request);
    const parsed = validateSuratPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);
    await env.DB.batch(buildSuratUpsertStatements(env.DB, parsed.data));
    return jsonResponse({ ok: true, data: parsed.data });
  }

  const suratMatch = pathname.match(/^\/api\/surat\/([a-zA-Z0-9_-]+)$/);
  if (suratMatch && method === 'DELETE') {
    const id = suratMatch[1];
    if (!isValidId(id)) return jsonResponse({ error: 'ID tidak valid.' }, 400);
    await env.DB.batch([
      env.DB.prepare('UPDATE notulen SET linked_surat_id = NULL WHERE linked_surat_id = ?').bind(id),
      env.DB.prepare('DELETE FROM surat WHERE id = ?').bind(id),
    ]);
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/import' && method === 'POST') {
    if (session.user.role !== 'admin') {
      return jsonResponse({ error: 'Hanya admin Tata Usaha yang dapat memulihkan cadangan penuh.' }, 403);
    }
    const body = await readJsonBody(request);
    const parsed = validateArchiveImportPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);
    await replaceWholeStore(env.DB, parsed.data);
    const fresh = await fetchFullArchive(env.DB);
    return jsonResponse({ ok: true, data: fresh });
  }

  if (pathname === '/api/profile' && method === 'GET') {
    const profile = await fetchPuskesmasProfile(env.DB);
    return jsonResponse(profile);
  }

  if (pathname === '/api/profile' && (method === 'PUT' || method === 'POST')) {
    if (session.user.role !== 'admin') {
      return jsonResponse(
        { error: 'Hanya admin Tata Usaha yang dapat mengubah data dasar puskesmas dan pejabat.' },
        403
      );
    }
    const body = await readJsonBody(request);
    const parsed = validatePuskesmasProfilePayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);
    await savePuskesmasProfile(env.DB, parsed.data);
    const fresh = await fetchPuskesmasProfile(env.DB);
    return jsonResponse({ ok: true, data: fresh });
  }

  if (pathname === '/api/surat-tugas' && (method === 'POST' || method === 'PUT')) {
    const body = await readJsonBody(request);
    const parsed = validateSuratTugasPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);
    await buildSuratTugasUpsertStatement(env.DB, parsed.data).run();
    return jsonResponse({ ok: true, data: parsed.data });
  }

  const suratTugasMatch = pathname.match(/^\/api\/surat-tugas\/([a-zA-Z0-9_-]+)$/);
  if (suratTugasMatch && method === 'DELETE') {
    const id = suratTugasMatch[1];
    if (!isValidId(id)) return jsonResponse({ error: 'ID tidak valid.' }, 400);
    await env.DB.batch([
      env.DB.prepare('UPDATE laporan_kegiatan SET surat_tugas_id = NULL WHERE surat_tugas_id = ?').bind(id),
      env.DB.prepare('DELETE FROM surat_tugas WHERE id = ?').bind(id),
    ]);
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/laporan-kegiatan' && (method === 'POST' || method === 'PUT')) {
    const body = await readJsonBody(request);
    const parsed = validateLaporanKegiatanPayload(body);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400);
    await buildLaporanKegiatanUpsertStatement(env.DB, parsed.data).run();
    return jsonResponse({ ok: true, data: parsed.data });
  }

  const laporanKegiatanMatch = pathname.match(/^\/api\/laporan-kegiatan\/([a-zA-Z0-9_-]+)$/);
  if (laporanKegiatanMatch && method === 'DELETE') {
    const id = laporanKegiatanMatch[1];
    if (!isValidId(id)) return jsonResponse({ error: 'ID tidak valid.' }, 400);
    await env.DB.prepare('DELETE FROM laporan_kegiatan WHERE id = ?').bind(id).run();
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/reset' && method === 'POST') {
    if (session.user.role !== 'admin') {
      return jsonResponse({ error: 'Hanya admin Tata Usaha yang dapat mengatur ulang data contoh.' }, 403);
    }
    await replaceWholeStore(env.DB, {
      ...INITIAL_ARCHIVE_DATA,
      suratTugas: INITIAL_SURAT_TUGAS,
      laporanKegiatan: INITIAL_LAPORAN_KEGIATAN,
    });
    const fresh = await fetchFullArchive(env.DB);
    return jsonResponse({ ok: true, data: fresh });
  }

  return jsonResponse({ error: 'Endpoint API tidak ditemukan.' }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApiRequest(request, env);
      } catch (err) {
        console.error('Worker D1 error:', err);
        return jsonResponse(
          { error: 'Terjadi gangguan pada layanan basis data D1.' },
          500
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};
