import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
import { INITIAL_ARCHIVE_DATA } from './src/data/initialData.ts';
import type {
  EmployeeUser,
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
} from './src/types/archive.ts';
import {
  extractBearerToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './worker/auth.ts';
import {
  isValidId,
  validateArchiveImportPayload,
  validateChangePasswordPayload,
  validateCreateEmployeePayload,
  validateLaporanPayload,
  validateLoginPayload,
  validateNotulenPayload,
  validateRtlStatus,
  validateSuratPayload,
} from './worker/validation.ts';

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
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

  return { surat, notulen, laporan };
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

function replaceWholeStore(store: PuskesmasArchiveStore): void {
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM tindak_lanjut; DELETE FROM laporan; DELETE FROM notulen; DELETE FROM surat;');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  for (const s of store.surat) upsertSurat(s);
  for (const n of store.notulen) upsertNotulen(n);
  for (const l of store.laporan) upsertLaporan(l);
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

  app.post('/api/reset', async (req, res) => {
    const session = await requireAuth(req, res);
    if (!session) return;
    if (session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Hanya admin Tata Usaha yang dapat mengatur ulang data contoh.' });
    }
    replaceWholeStore(INITIAL_ARCHIVE_DATA);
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
