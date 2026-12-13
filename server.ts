import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
import { INITIAL_ARCHIVE_DATA } from './src/data/initialData.ts';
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
} from './src/types/archive.ts';
import {
  isValidId,
  validateArchiveImportPayload,
  validateLaporanPayload,
  validateNotulenPayload,
  validateRtlStatus,
  validateSuratPayload,
} from './worker/validation.ts';

const ROOT_DIR = process.cwd();
const LOCAL_DB_DIR = path.resolve(ROOT_DIR, '.local-d1');
const LOCAL_DB_PATH = path.resolve(LOCAL_DB_DIR, 'puskesmas.sqlite');
const MIGRATIONS_DIR = path.resolve(ROOT_DIR, 'migrations');

if (!fs.existsSync(LOCAL_DB_DIR)) {
  fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
}

const db = new DatabaseSync(LOCAL_DB_PATH);

function runLocalMigrations(): void {
  const initSqlPath = path.resolve(MIGRATIONS_DIR, '0001_init.sql');
  const seedSqlPath = path.resolve(MIGRATIONS_DIR, '0002_seed.sql');

  if (!initSqlPath.startsWith(MIGRATIONS_DIR + path.sep) || !seedSqlPath.startsWith(MIGRATIONS_DIR + path.sep)) {
    throw new Error('Invalid migrations path');
  }

  const initSql = fs.readFileSync(initSqlPath, 'utf-8');
  db.exec(initSql);

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM surat').get() as { cnt?: number } | undefined;
  if (!countRow || Number(countRow.cnt ?? 0) === 0) {
    const seedSql = fs.readFileSync(seedSqlPath, 'utf-8');
    db.exec(seedSql);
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

async function startServer(): Promise<void> {
  runLocalMigrations();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1 AS ok').get();
    res.json({ ok: true, runtime: 'local-sqlite-d1-emulator' });
  });

  app.get('/api/archive', (_req, res) => {
    res.json(fetchFullArchive());
  });

  app.post('/api/notulen', (req, res) => {
    const parsed = validateNotulenPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertNotulen(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/notulen', (req, res) => {
    const parsed = validateNotulenPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertNotulen(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/notulen/:id', (req, res) => {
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

  app.patch('/api/notulen/:id/rtl/:rtlId', (req, res) => {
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

  app.post('/api/laporan', (req, res) => {
    const parsed = validateLaporanPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertLaporan(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/laporan', (req, res) => {
    const parsed = validateLaporanPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertLaporan(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/laporan/:id', (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    db.prepare('DELETE FROM laporan WHERE id = ?').run(id);
    return res.json({ ok: true });
  });

  app.post('/api/surat', (req, res) => {
    const parsed = validateSuratPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertSurat(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.put('/api/surat', (req, res) => {
    const parsed = validateSuratPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    upsertSurat(parsed.data);
    return res.json({ ok: true, data: parsed.data });
  });

  app.delete('/api/surat/:id', (req, res) => {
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

  app.post('/api/import', (req, res) => {
    const parsed = validateArchiveImportPayload(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    replaceWholeStore(parsed.data);
    return res.json({ ok: true, data: fetchFullArchive() });
  });

  app.post('/api/reset', (_req, res) => {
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
