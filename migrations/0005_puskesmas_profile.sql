-- Migrasi 0005: Data Dasar Puskesmas & Daftar Pejabat Penandatangan

CREATE TABLE IF NOT EXISTS puskesmas_profile (
  id TEXT PRIMARY KEY CHECK (id = 'default'),
  nama_instansi_induk TEXT NOT NULL,
  nama_puskesmas TEXT NOT NULL,
  kode_puskesmas TEXT NOT NULL DEFAULT '',
  alamat TEXT NOT NULL DEFAULT '',
  kota_wilayah TEXT NOT NULL DEFAULT 'Kebonagung',
  telepon TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  kop_subjudul TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pejabat_puskesmas (
  id TEXT PRIMARY KEY,
  jabatan TEXT NOT NULL,
  nama TEXT NOT NULL,
  nip TEXT NOT NULL DEFAULT '',
  pangkat_golongan TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_pejabat_urutan ON pejabat_puskesmas (urutan ASC);

INSERT OR IGNORE INTO puskesmas_profile (
  id,
  nama_instansi_induk,
  nama_puskesmas,
  kode_puskesmas,
  alamat,
  kota_wilayah,
  telepon,
  email,
  website,
  kop_subjudul,
  updated_at
) VALUES (
  'default',
  'PEMERINTAH KABUPATEN · DINAS KESEHATAN',
  'UPTD PUSKESMAS KEBONAGUNG',
  'P3501040101',
  'Jl. Raya Kebonagung No. 45, Kec. Kebonagung',
  'Kebonagung',
  '(0357) 881234',
  'kebonagung.tu@gmail.com',
  'puskesmas-kebonagung.go.id',
  'Sistem Terpadu Administrasi Persuratan, Notulen, dan Pelaporan Kegiatan',
  '2026-12-14T00:00:00.000Z'
);

INSERT OR IGNORE INTO pejabat_puskesmas (id, jabatan, nama, nip, pangkat_golongan, urutan) VALUES
('pjb-kepala', 'Kepala UPTD Puskesmas', 'dr. Hendra Wijaya, M.Kes', '19780412 200604 1 012', 'Pembina / IV.a', 1),
('pjb-ktu', 'Kasubbag Tata Usaha / Arsiparis', 'Siti Aminah, S.KM', '19840915 201001 2 018', 'Penata Tk. I / III.d', 2),
('pjb-mutu', 'Ketua Tim Mutu & Akreditasi', 'drg. Ratna Kumala', '19870220 201402 2 004', 'Penata / III.c', 3),
('pjb-ukm', 'Koordinator UKM Esensial', 'Ns. Budi Santoso, S.Kep', '19860711 201101 1 009', 'Penata / III.c', 4);
