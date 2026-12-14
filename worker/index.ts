import { INITIAL_ARCHIVE_DATA } from '../src/data/initialData';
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
} from '../src/types/archive';
import {
  extractBearerToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './auth';
import { ensureD1Ready } from './bootstrap';
import type { D1Database, D1PreparedStatement, WorkerEnv } from './types';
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
} from './validation';

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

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
  const [suratRes, notulenRes, rtlRes, laporanRes] = await Promise.all([
    db.prepare('SELECT * FROM surat ORDER BY tanggal_surat DESC, updated_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM notulen ORDER BY tanggal DESC, updated_at DESC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM tindak_lanjut ORDER BY target_tanggal ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM laporan ORDER BY tanggal_laporan DESC, updated_at DESC').all<Record<string, unknown>>(),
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

  return { surat, notulen, laporan };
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

async function replaceWholeStore(db: D1Database, store: PuskesmasArchiveStore): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM tindak_lanjut'),
    db.prepare('DELETE FROM laporan'),
    db.prepare('DELETE FROM notulen'),
    db.prepare('DELETE FROM surat'),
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

  if (pathname === '/api/reset' && method === 'POST') {
    if (session.user.role !== 'admin') {
      return jsonResponse({ error: 'Hanya admin Tata Usaha yang dapat mengatur ulang data contoh.' }, 403);
    }
    await replaceWholeStore(env.DB, INITIAL_ARCHIVE_DATA);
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
