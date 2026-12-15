-- Migrasi 0006: Tabel Surat Tugas & Laporan Kegiatan Puskesmas Kebonagung

CREATE TABLE IF NOT EXISTS surat_tugas (
  id TEXT PRIMARY KEY,
  nomor_surat_tugas TEXT NOT NULL,
  tanggal_surat TEXT NOT NULL,
  dasar_penugasan TEXT NOT NULL DEFAULT '',
  maksud_tugas TEXT NOT NULL,
  tujuan_lokasi TEXT NOT NULL,
  tanggal_mulai TEXT NOT NULL,
  tanggal_selesai TEXT NOT NULL,
  unit_terkait TEXT NOT NULL,
  kendaraan_atau_biaya TEXT NOT NULL DEFAULT '',
  petugas_json TEXT NOT NULL DEFAULT '[]',
  pejabat_penandatangan_nama TEXT NOT NULL,
  pejabat_penandatangan_jabatan TEXT NOT NULL,
  pejabat_penandatangan_nip TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Draf', 'Diterbitkan', 'Selesai')),
  linked_surat_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_surat_tugas_tanggal ON surat_tugas (tanggal_surat DESC);

CREATE TABLE IF NOT EXISTS laporan_kegiatan (
  id TEXT PRIMARY KEY,
  nomor_laporan TEXT NOT NULL,
  judul_kegiatan TEXT NOT NULL,
  tanggal_laporan TEXT NOT NULL,
  tanggal_pelaksanaan TEXT NOT NULL,
  lokasi_kegiatan TEXT NOT NULL,
  surat_tugas_id TEXT,
  pelaksana TEXT NOT NULL,
  unit_terkait TEXT NOT NULL,
  sasaran_peserta TEXT NOT NULL DEFAULT '',
  latar_belakang TEXT NOT NULL DEFAULT '',
  tujuan_kegiatan TEXT NOT NULL DEFAULT '',
  hasil_kegiatan TEXT NOT NULL DEFAULT '',
  kendala_dan_saran TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Draf', 'Dilaporkan', 'Diterima')),
  pejabat_mengetahui_nama TEXT NOT NULL,
  pejabat_mengetahui_jabatan TEXT NOT NULL,
  pejabat_mengetahui_nip TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (surat_tugas_id) REFERENCES surat_tugas(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_laporan_kegiatan_tanggal ON laporan_kegiatan (tanggal_laporan DESC);

INSERT OR IGNORE INTO surat_tugas (
  id, nomor_surat_tugas, tanggal_surat, dasar_penugasan, maksud_tugas, tujuan_lokasi,
  tanggal_mulai, tanggal_selesai, unit_terkait, kendaraan_atau_biaya, petugas_json,
  pejabat_penandatangan_nama, pejabat_penandatangan_jabatan, pejabat_penandatangan_nip,
  status, linked_surat_id, updated_at
) VALUES
(
  'st-001',
  '094/438/PKM-KBA/XII/2026',
  '2026-12-11',
  'Surat Edaran Dinas Kesehatan Kabupaten Nomor 440/1824/DINKES/XII/2026 tentang Percepatan Pelaporan Imunisasi Rutin & Pengawasan Gizi Balita Triwulan IV.',
  'Melaksanakan sweeping imunisasi dasar lengkap (IDL) dan validasi penimbangan balita e-PPGBM di Posyandu Desa Kebonagung Timur dan Desa Karangrejo.',
  'Posyandu Melati I Desa Kebonagung Timur & Posyandu Mawar Desa Karangrejo',
  '2026-12-15',
  '2026-12-16',
  'UKM Esensial',
  'Kendaraan Dinas Roda 2 · Dibebankan pada DPA BOK Tahun 2026',
  '[{"id":"ptg-001","nama":"Ns. Budi Santoso, S.Kep","nip":"19860711 201101 1 009","pangkatGolongan":"Penata / III.c","jabatan":"Koordinator UKM Esensial"},{"id":"ptg-002","nama":"Ahmad Fauzi, S.Gz","nip":"19910514 201903 1 006","pangkatGolongan":"Penata Muda Tk. I / III.b","jabatan":"Petugas Gizi Puskesmas"}]',
  'dr. Hendra Wijaya, M.Kes',
  'Kepala UPTD Puskesmas',
  '19780412 200604 1 012',
  'Diterbitkan',
  'srt-002',
  '2026-12-11T10:30:00.000Z'
),
(
  'st-002',
  '094/442/PKM-KBA/XII/2026',
  '2026-12-12',
  'Program Kerja Tim Mutu & Keselamatan Pasien Semester II Tahun 2026 UPTD Puskesmas Kebonagung.',
  'Melakukan pendampingan kesiapan akreditasi serta pembinaan pencatatan rekam medis elektronik di Puskesmas Pembantu (Pustu) Wilayah Selatan.',
  'Pustu Wonogondo dan Polindes Sumberrejo',
  '2026-12-14',
  '2026-12-14',
  'Mutu & Akreditasi',
  'Kendaraan Dinas Operasional Puskesmas',
  '[{"id":"ptg-003","nama":"drg. Ratna Kumala","nip":"19870220 201402 2 004","pangkatGolongan":"Penata / III.c","jabatan":"Ketua Tim Mutu & Akreditasi"}]',
  'dr. Hendra Wijaya, M.Kes',
  'Kepala UPTD Puskesmas',
  '19780412 200604 1 012',
  'Selesai',
  'srt-005',
  '2026-12-14T15:00:00.000Z'
);

INSERT OR IGNORE INTO laporan_kegiatan (
  id, nomor_laporan, judul_kegiatan, tanggal_laporan, tanggal_pelaksanaan, lokasi_kegiatan,
  surat_tugas_id, pelaksana, unit_terkait, sasaran_peserta, latar_belakang, tujuan_kegiatan,
  hasil_kegiatan, kendala_dan_saran, status,
  pejabat_mengetahui_nama, pejabat_mengetahui_jabatan, pejabat_mengetahui_nip, updated_at
) VALUES
(
  'lk-001',
  'LK/031/PKM-KBA/XII/2026',
  'Laporan Pendampingan Mutu & Rekam Medis Elektronik Pustu Wilayah Selatan',
  '2026-12-14',
  '2026-12-14',
  'Pustu Wonogondo dan Polindes Sumberrejo',
  'st-002',
  'drg. Ratna Kumala',
  'Mutu & Akreditasi',
  '6 tenaga kesehatan Pustu & Bidan Desa (perawat, bidan, dan admin jaringan)',
  'Sebagai tindak lanjut persiapan evaluasi mutu semester II, perlu dilakukan verifikasi kepatuhan SOP triase, sterilisasi alat, dan integrasi pengisian rekam medis elektronik.',
  'Memastikan standar keselamatan pasien, kelengkapan instrumen PPI, dan kelancaran sinkronisasi P-Care serta rekam medis elektronik berjalan 100%.',
  '• Audit kepatuhan SOP sterilisasi di Pustu Wonogondo mencapai 96%.\n• Pengisian rekam medis elektronik dan pelaporan kunjungan harian telah tersinkronisasi.\n• Telah disusun daftar kebutuhan perbaikan kecil sarana cuci tangan di Polindes Sumberrejo.',
  'Jaringan internet di Polindes Sumberrejo sempat mengalami perlambatan pada jam sibuk pagi hari; disarankan penggunaan modem cadangan seluler untuk penginputan real-time.',
  'Diterima',
  'dr. Hendra Wijaya, M.Kes',
  'Kepala UPTD Puskesmas',
  '19780412 200604 1 012',
  '2026-12-14T16:10:00.000Z'
);
