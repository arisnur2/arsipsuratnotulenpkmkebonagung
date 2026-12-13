-- Migrasi 0001: Skema Database D1 Arsip Surat & Notulen Puskesmas Kebonagung
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS surat (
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
);

CREATE INDEX IF NOT EXISTS idx_surat_tanggal ON surat (tanggal_surat DESC);
CREATE INDEX IF NOT EXISTS idx_surat_kategori ON surat (kategori);

CREATE TABLE IF NOT EXISTS notulen (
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
);

CREATE INDEX IF NOT EXISTS idx_notulen_tanggal ON notulen (tanggal DESC);

CREATE TABLE IF NOT EXISTS tindak_lanjut (
  id TEXT PRIMARY KEY,
  notulen_id TEXT NOT NULL,
  uraian TEXT NOT NULL,
  penanggung_jawab TEXT NOT NULL,
  unit TEXT NOT NULL,
  target_tanggal TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Belum Mulai', 'Dalam Proses', 'Selesai')),
  FOREIGN KEY (notulen_id) REFERENCES notulen(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_rtl_notulen ON tindak_lanjut (notulen_id);

CREATE TABLE IF NOT EXISTS laporan (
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
);

CREATE INDEX IF NOT EXISTS idx_laporan_tanggal ON laporan (tanggal_laporan DESC);
