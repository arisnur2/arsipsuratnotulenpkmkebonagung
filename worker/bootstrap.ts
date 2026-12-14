import { INITIAL_ARCHIVE_DATA } from '../src/data/initialData';
import type { D1Database, D1PreparedStatement } from './types';

const INITIAL_ADMIN_PASSWORD_HASH =
  'pbkdf2_sha256$100000$428bdb03a9d3cbdf865eff414aa1c37a$1c4894b3374ccb804a0ff3381b683538d1c79d1b4fec7e2751312abc198f72cd';

let d1Initialized = false;
let initInFlight: Promise<void> | null = null;

async function runD1Bootstrap(db: D1Database): Promise<void> {
  const tableCheck = await db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM sqlite_master
       WHERE type = 'table' AND name IN ('surat', 'notulen', 'tindak_lanjut', 'laporan', 'users', 'sessions')`
    )
    .first<{ cnt: number }>();

  const existingTableCount = Number(tableCheck?.cnt ?? 0);

  if (existingTableCount < 6) {
    const ddlStatements: D1PreparedStatement[] = [
      db.prepare(
        `CREATE TABLE IF NOT EXISTS surat (
          id TEXT PRIMARY KEY,
          kategori TEXT NOT NULL CHECK (kategori IN ('Surat Masuk', 'Surat Keluar')),
          nomor_surat TEXT NOT NULL,
          tanggal_surat TEXT NOT NULL,
          tanggal_catat TEXT NOT NULL,
          pengirim_atau_tujuan TEXT NOT NULL,
          perihal TEXT NOT NULL,
          jenis_surat TEXT NOT NULL,
          sifat TEXT NOT NULL CHECK (sifat IN ('Biasa', 'Penting', 'Segera', 'Rahasia')),
          unit_terkait TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('Baru', 'Didisposisikan', 'Selesai', 'Diarsipkan')),
          lokasi_arsip TEXT NOT NULL,
          disposisi TEXT NOT NULL DEFAULT '',
          ringkasan TEXT NOT NULL DEFAULT '',
          linked_notulen_id TEXT,
          updated_at TEXT NOT NULL
        )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_surat_tanggal ON surat (tanggal_surat DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_surat_kategori ON surat (kategori)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS notulen (
          id TEXT PRIMARY KEY,
          nomor_notulen TEXT NOT NULL,
          judul_rapat TEXT NOT NULL,
          jenis_rapat TEXT NOT NULL,
          tanggal TEXT NOT NULL,
          waktu_mulai TEXT NOT NULL,
          waktu_selesai TEXT NOT NULL,
          tempat TEXT NOT NULL,
          pimpinan_rapat TEXT NOT NULL,
          notulis TEXT NOT NULL,
          jumlah_peserta INTEGER NOT NULL DEFAULT 1,
          daftar_peserta_json TEXT NOT NULL DEFAULT '[]',
          agenda TEXT NOT NULL DEFAULT '',
          pembahasan TEXT NOT NULL DEFAULT '',
          keputusan TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL CHECK (status IN ('Draf', 'Disahkan')),
          linked_surat_id TEXT,
          updated_at TEXT NOT NULL
        )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_notulen_tanggal ON notulen (tanggal DESC)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS tindak_lanjut (
          id TEXT PRIMARY KEY,
          notulen_id TEXT NOT NULL,
          uraian TEXT NOT NULL,
          penanggung_jawab TEXT NOT NULL,
          unit TEXT NOT NULL,
          target_tanggal TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('Belum Mulai', 'Dalam Proses', 'Selesai')),
          FOREIGN KEY (notulen_id) REFERENCES notulen(id) ON DELETE CASCADE
        )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_rtl_notulen ON tindak_lanjut (notulen_id)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS laporan (
          id TEXT PRIMARY KEY,
          nomor_laporan TEXT NOT NULL,
          judul_laporan TEXT NOT NULL,
          periode TEXT NOT NULL,
          tanggal_laporan TEXT NOT NULL,
          jenis_rapat TEXT NOT NULL,
          notulen_id TEXT,
          penyusun TEXT NOT NULL,
          ringkasan_eksekutif TEXT NOT NULL DEFAULT '',
          capaian_dan_evaluasi TEXT NOT NULL DEFAULT '',
          kendala_dan_hambatan TEXT NOT NULL DEFAULT '',
          rekomendasi TEXT NOT NULL DEFAULT '',
          status_verifikasi TEXT NOT NULL CHECK (status_verifikasi IN ('Menunggu Verifikasi', 'Disetujui', 'Perlu Revisi')),
          catatan_kepala TEXT NOT NULL DEFAULT '',
          updated_at TEXT NOT NULL,
          FOREIGN KEY (notulen_id) REFERENCES notulen(id) ON DELETE SET NULL
        )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_laporan_tanggal ON laporan (tanggal_laporan DESC)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          nama_lengkap TEXT NOT NULL,
          jabatan TEXT NOT NULL,
          unit TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
          password_hash TEXT NOT NULL,
          created_at TEXT NOT NULL
        )`
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at)'),
    ];

    await db.batch(ddlStatements);
  }

  const userCount = await db
    .prepare('SELECT COUNT(*) AS cnt FROM users')
    .first<{ cnt: number }>();

  if (Number(userCount?.cnt ?? 0) === 0) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO users (
          id, username, nama_lengkap, jabatan, unit, role, password_hash, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        'usr-tu-kebonagung',
        'kebonagung.tu@gmail.com',
        'Tata Usaha Puskesmas Kebonagung',
        'Kasubbag Tata Usaha',
        'Tata Usaha',
        'admin',
        INITIAL_ADMIN_PASSWORD_HASH,
        '2026-12-13T00:00:00.000Z'
      )
      .run();
  }

  const suratCount = await db
    .prepare('SELECT COUNT(*) AS cnt FROM surat')
    .first<{ cnt: number }>();

  if (Number(suratCount?.cnt ?? 0) === 0) {
    const seedStatements: D1PreparedStatement[] = [];

    for (const s of INITIAL_ARCHIVE_DATA.surat) {
      seedStatements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO surat (
              id, kategori, nomor_surat, tanggal_surat, tanggal_catat,
              pengirim_atau_tujuan, perihal, jenis_surat, sifat, unit_terkait,
              status, lokasi_arsip, disposisi, ringkasan, linked_notulen_id, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            s.id,
            s.kategori,
            s.nomorSurat,
            s.tanggalSurat,
            s.tanggalCatat,
            s.pengirimAtauTujuan,
            s.perihal,
            s.jenisSurat,
            s.sifat,
            s.unitTerkait,
            s.status,
            s.lokasiArsip,
            s.disposisi,
            s.ringkasan,
            s.linkedNotulenId ?? null,
            s.updatedAt
          )
      );
    }

    for (const n of INITIAL_ARCHIVE_DATA.notulen) {
      seedStatements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO notulen (
              id, nomor_notulen, judul_rapat, jenis_rapat, tanggal, waktu_mulai, waktu_selesai,
              tempat, pimpinan_rapat, notulis, jumlah_peserta, daftar_peserta_json,
              agenda, pembahasan, keputusan, status, linked_surat_id, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            n.id,
            n.nomorNotulen,
            n.judulRapat,
            n.jenisRapat,
            n.tanggal,
            n.waktuMulai,
            n.waktuSelesai,
            n.tempat,
            n.pimpinanRapat,
            n.notulis,
            n.jumlahPeserta,
            JSON.stringify(n.daftarPeserta),
            n.agenda,
            n.pembahasan,
            n.keputusan,
            n.status,
            n.linkedSuratId ?? null,
            n.updatedAt
          )
      );

      for (const rtl of n.tindakLanjut) {
        seedStatements.push(
          db
            .prepare(
              `INSERT OR IGNORE INTO tindak_lanjut (
                id, notulen_id, uraian, penanggung_jawab, unit, target_tanggal, status
              ) VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              rtl.id,
              n.id,
              rtl.uraian,
              rtl.penanggungJawab,
              rtl.unit,
              rtl.targetTanggal,
              rtl.status
            )
        );
      }
    }

    for (const l of INITIAL_ARCHIVE_DATA.laporan) {
      seedStatements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO laporan (
              id, nomor_laporan, judul_laporan, periode, tanggal_laporan, jenis_rapat,
              notulen_id, penyusun, ringkasan_eksekutif, capaian_dan_evaluasi,
              kendala_dan_hambatan, rekomendasi, status_verifikasi, catatan_kepala, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            l.id,
            l.nomorLaporan,
            l.judulLaporan,
            l.periode,
            l.tanggalLaporan,
            l.jenisRapat,
            l.notulenId ?? null,
            l.penyusun,
            l.ringkasanEksekutif,
            l.capaianDanEvaluasi,
            l.kendalaDanHambatan,
            l.rekomendasi,
            l.statusVerifikasi,
            l.catatanKepala ?? '',
            l.updatedAt
          )
      );
    }

    if (seedStatements.length > 0) {
      await db.batch(seedStatements);
    }
  }
}

export async function ensureD1Ready(db: D1Database): Promise<void> {
  if (d1Initialized) return;
  if (!initInFlight) {
    initInFlight = runD1Bootstrap(db)
      .then(() => {
        d1Initialized = true;
      })
      .finally(() => {
        initInFlight = null;
      });
  }
  await initInFlight;
}
