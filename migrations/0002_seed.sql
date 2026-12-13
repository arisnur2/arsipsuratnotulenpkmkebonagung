-- Migrasi 0002: Data Awal Contoh UPTD Puskesmas Kebonagung
INSERT OR IGNORE INTO surat (
  id, kategori, nomor_surat, tanggal_surat, tanggal_catat,
  pengirim_atau_tujuan, perihal, jenis_surat, sifat, unit_terkait,
  status, lokasi_arsip, disposisi, ringkasan, linked_notulen_id, updated_at
) VALUES
(
  'srt-001', 'Surat Keluar', '005/412/PKM-KBA/XII/2026', '2026-12-02', '2026-12-02',
  'Seluruh Koordinator Program & Staf UPTD Puskesmas Kebonagung',
  'Undangan Lokakarya Mini Bulanan Evaluasi Capaian SPM Desember 2026',
  'Undangan Rapat', 'Penting', 'Tata Usaha', 'Selesai',
  'Ordner SK-04 / Rak TU-1',
  'Dihadiri seluruh penanggung jawab UKM, UKP, dan Bendahara BOK.',
  'Undangan rapat evaluasi capaian Standar Pelayanan Minimal (SPM) bulan November serta persiapan penyusunan RPK awal tahun 2027.',
  'not-001', '2026-12-04T10:15:00.000Z'
),
(
  'srt-002', 'Surat Masuk', '440/1824/DINKES/XII/2026', '2026-12-04', '2026-12-05',
  'Dinas Kesehatan Kabupaten',
  'Percepatan Pelaporan Imunisasi Rutin & Pengawasan Gizi Balita Triwulan IV',
  'Surat Edaran', 'Segera', 'UKM Esensial', 'Didisposisikan',
  'Ordner SM-11 / Rak UKM-2',
  'Mohon Koordinator UKM Esensial dan PJ Imunisasi segera rekap data desa binaan sebelum 18 Desember 2026.',
  'Instruksi Dinas Kesehatan agar seluruh Puskesmas memvalidasi data cakupan IDL dan penimbangan balita di aplikasi e-PPGBM.',
  'not-002', '2026-12-06T08:30:00.000Z'
),
(
  'srt-003', 'Surat Keluar', '005/425/PKM-KBA/XII/2026', '2026-12-08', '2026-12-08',
  'Camat Kebonagung, Danramil, Kapolsek, dan Kepala Desa se-Kecamatan Kebonagung',
  'Undangan Lokakarya Mini Lintas Sektor Triwulan IV Tahun 2026',
  'Undangan Rapat', 'Penting', 'UKM Esensial', 'Selesai',
  'Ordner SK-04 / Rak TU-1',
  'Siapkan paparan capaian penurunan stunting dan jadwal Posyandu ILP desa.',
  'Koordinasi lintas sektor tingkat Kecamatan Kebonagung terkait penguatan Posyandu Integrasi Layanan Primer (ILP) dan pencegahan DBD musim hujan.',
  'not-003', '2026-12-10T13:45:00.000Z'
),
(
  'srt-004', 'Surat Masuk', '800/912/BPJS-K/XII/2026', '2026-12-09', '2026-12-10',
  'BPJS Kesehatan Cabang Utama',
  'Evaluasi Rasio Rujukan Non-Spesialistik dan Kepatuhan Entri P-Care',
  'Nota Dinas', 'Penting', 'UKP & Laboratorium', 'Baru',
  'Ordner SM-12 / Rak UKP-1',
  'Diteruskan ke PJ UKP dan Tim Poli Umum untuk verifikasi indikator KBK bulan berjalan.',
  'Pemberitahuan hasil monitoring indikator Kapitasi Berbasis Kinerja (KBK) serta permintaan tindak lanjut angka kontak peserta JKN.',
  NULL, '2026-12-10T09:00:00.000Z'
),
(
  'srt-005', 'Surat Keluar', '445/431/PKM-KBA/XII/2026', '2026-12-11', '2026-12-11',
  'Tim Audit Internal & Keselamatan Pasien Puskesmas Kebonagung',
  'Surat Tugas Pelaksanaan Audit Internal Mutu Layanan Klinis Semester II',
  'Surat Tugas', 'Biasa', 'Mutu & Akreditasi', 'Diarsipkan',
  'Ordner SK-05 / Rak Mutu-1',
  'Hasil audit dilaporkan pada Rapat Tinjauan Manajemen.',
  'Penugasan tim auditor internal untuk menilai kepatuhan SOP di Poli Umum, KIA, Farmasi, dan Laboratorium selama 14–16 Desember 2026.',
  NULL, '2026-12-11T11:20:00.000Z'
);

INSERT OR IGNORE INTO notulen (
  id, nomor_notulen, judul_rapat, jenis_rapat, tanggal, waktu_mulai, waktu_selesai,
  tempat, pimpinan_rapat, notulis, jumlah_peserta, daftar_peserta_json,
  agenda, pembahasan, keputusan, status, linked_surat_id, updated_at
) VALUES
(
  'not-001', 'NOT/042/PKM-KBA/XII/2026',
  'Lokakarya Mini Bulanan Evaluasi Kinerja Program Desember 2026',
  'Lokakarya Mini Bulanan', '2026-12-04', '09:00', '11:45',
  'Aula Pertemuan Lantai 2 UPTD Puskesmas Kebonagung',
  'dr. Hendra Wijaya, M.Kes (Kepala Puskesmas)',
  'Siti Aminah, S.KM (Kasubbag Tata Usaha)', 34,
  '["Kepala Puskesmas","Kasubbag Tata Usaha","PJ UKM Esensial & Perkesmas","PJ UKP, Kefarmasian & Lab","Tim Mutu & Akreditasi","Bidan Koordinator & Bidan Desa","Bendahara BOK & JKN"]',
  '1. Pembukaan dan arahan Kepala Puskesmas\n2. Evaluasi capaian SPM dan PKP bulan November 2026\n3. Sinkronisasi penyerapan anggaran BOK Triwulan IV\n4. Penyusunan jadwal pelayanan akhir tahun dan RTL',
  '• Capaian pelayanan hipertensi dan diabetes melitus mencapai 87,4%, masih perlu percepatan skrining usia produktif di 3 desa wilayah timur.\n• Kunjungan Posyandu ILP meningkat 12% dibanding bulan sebelumnya setelah pendampingan kader.\n• Realisasi kegiatan BOK mencapai 91,2%; sisa SPJ kegiatan lapangan ditargetkan selesai minggu ketiga Desember.\n• Farmasi melaporkan stok obat esensial aman untuk kebutuhan 2 bulan ke depan.',
  '1. Seluruh PJ program melakukan sweeping sasaran SPM PTM pada 9–16 Desember 2026.\n2. Pelaporan SPJ BOK dikumpulkan paling lambat 18 Desember 2026 ke Bendahara.\n3. Jadwal piket layanan gawat darurat dan persalinan selama libur akhir tahun ditetapkan melalui SK Kepala Puskesmas.',
  'Disahkan', 'srt-001', '2026-12-04T12:10:00.000Z'
),
(
  'not-002', 'NOT/043/PKM-KBA/XII/2026',
  'Rapat Koordinasi Percepatan Cakupan Imunisasi & Validasi Data Gizi',
  'Rapat Internal UKP/UKM', '2026-12-06', '13:00', '14:30',
  'Ruang Rapat UKM Puskesmas Kebonagung',
  'drg. Ratna Dewi (PJ UKM Esensial)',
  'Dewi Lestari, A.Md.Keb', 16,
  '["PJ UKM Esensial","Koordinator Imunisasi","Ahli Gizi Puskesmas","Bidan Desa (8 Desa Wilayah Kerja)"]',
  '1. Tindak lanjut Surat Edaran Dinas Kesehatan No. 440/1824/DINKES/XII/2026\n2. Identifikasi balita drop-out imunisasi dasar lengkap\n3. Rekonsiliasi entri e-PPGBM dan ASIK',
  '• Ditemukan 19 balita yang tertunda imunisasi DPT-HB-Hib lanjutan akibat sakit ringan saat jadwal Posyandu.\n• Perbedaan pencatatan manual kohort desa dengan aplikasi ASIK perlu disamakan minggu ini.\n• Pemberian PMT berbahan pangan lokal untuk balita gizi kurang sudah berjalan di 6 desa.',
  '1. Dilaksanakan kunjungan rumah (DOFU) terpadu oleh Bidan Desa dan Koordinator Imunisasi.\n2. Operator ASIK dan Ahli Gizi melakukan rekonsiliasi data setiap hari Jumat pukul 13.00 WIB.',
  'Disahkan', 'srt-002', '2026-12-06T15:00:00.000Z'
),
(
  'not-003', 'NOT/044/PKM-KBA/XII/2026',
  'Lokakarya Mini Lintas Sektor Triwulan IV Kecamatan Kebonagung',
  'Lokakarya Mini Lintas Sektor', '2026-12-10', '09:30', '12:30',
  'Pendopo Kecamatan Kebonagung',
  'Camat Kebonagung & Kepala UPTD Puskesmas Kebonagung',
  'Siti Aminah, S.KM', 48,
  '["Camat Kebonagung","Danramil Kebonagung","Kapolsek Kebonagung","Kepala Puskesmas Kebonagung","Kepala Desa (8 Desa)","Ketua TP-PKK Kecamatan & Desa","Penyuluh KB & KUA Kecamatan"]',
  '1. Sambutan Camat Kebonagung dan pemaparan situasi kesehatan wilayah\n2. Evaluasi intervensi penurunan stunting dan Posyandu ILP\n3. Gerakan serentak PSN 3M Plus menghadapi puncak musim hujan\n4. Penandatanganan komitmen bersama lintas sektor',
  '• Prevalensi stunting wilayah Kebonagung turun dari 11,8% menjadi 9,4% pada pengukuran semester II.\n• Seluruh pemerintah desa mendukung penganggaran insentif kader ILP melalui Dana Desa tahun anggaran 2027.\n• Terjadi 4 kasus suspek DBD di Dusun Krajan dan Dusun Wetan sehingga perlu PSN serentak setiap hari Jumat.',
  '1. Ditetapkan Gerakan Jumat Bersih & PSN 3M Plus serentak di 8 desa mulai 12 Desember 2026.\n2. Pemerintah Desa mengintegrasikan rencana dukungan PMT lokal dan operasional Posyandu ILP dalam APBDes 2027.',
  'Disahkan', 'srt-003', '2026-12-10T14:15:00.000Z'
),
(
  'not-004', 'NOT/045/PKM-KBA/XII/2026',
  'Rapat Tinjauan Manajemen & Persiapan Audit Internal Mutu Semester II',
  'Rapat Tinjauan Manajemen & Mutu', '2026-12-12', '10:00', '11:30',
  'Ruang Mutu UPTD Puskesmas Kebonagung',
  'dr. Maya Puspita (Ketua Tim Mutu)',
  'Lilis Suryani, A.Md.Farm', 14,
  '["Ketua Tim Mutu","Tim Audit Internal","Koordinator Keselamatan Pasien","Koordinator PPI","PJ Ruang Farmasi & Laboratorium"]',
  '1. Review temuan kepatuhan kebersihan tangan dan identifikasi pasien\n2. Finalisasi instrumen audit internal klinis 14–16 Desember 2026\n3. Evaluasi tindak lanjut keluhan pelanggan kotak saran',
  '• Kepatuhan cuci tangan 5 momen tenaga kesehatan mencapai 92%, target mutu 95%.\n• Waktu tunggu pelayanan resep racikan rata-rata 14 menit, perlu penataan ulang alur etiket.',
  '1. Audit internal dilaksanakan sesuai jadwal pada Surat Tugas 445/431/PKM-KBA/XII/2026.\n2. Pembaruan poster 5 momen cuci tangan dan perbaikan alur etiket obat racikan.',
  'Draf', NULL, '2026-12-12T12:00:00.000Z'
);

INSERT OR IGNORE INTO tindak_lanjut (
  id, notulen_id, uraian, penanggung_jawab, unit, target_tanggal, status
) VALUES
('rtl-101', 'not-001', 'Sweeping skrining hipertensi dan DM usia produktif di Desa Kebonagung Timur & Karangrejo', 'Ns. Budi Santoso, S.Kep', 'UKM Esensial', '2026-12-16', 'Dalam Proses'),
('rtl-102', 'not-001', 'Finalisasi verifikasi SPJ BOK kegiatan luar gedung bulan November–Desember', 'Rina Kusumawati, A.Md.Ak', 'Keuangan & Aset', '2026-12-18', 'Selesai'),
('rtl-103', 'not-002', 'Kunjungan rumah (DOFU) untuk 19 balita tertunda imunisasi', 'Dewi Lestari, A.Md.Keb', 'UKM Esensial', '2026-12-15', 'Dalam Proses'),
('rtl-104', 'not-002', 'Sinkronisasi data e-PPGBM dan pengiriman rekap ke Dinas Kesehatan', 'Ahmad Fauzi, S.Gz', 'UKM Esensial', '2026-12-18', 'Belum Mulai'),
('rtl-105', 'not-003', 'Pendampingan PSN 3M Plus dan pemantauan jentik berkala di Dusun Krajan', 'Eko Prasetyo, A.Md.KL', 'UKM Pengembangan', '2026-12-14', 'Selesai'),
('rtl-106', 'not-003', 'Distribusi dokumen komitmen lintas sektor ke 8 kantor desa', 'Siti Aminah, S.KM', 'Tata Usaha', '2026-12-17', 'Belum Mulai'),
('rtl-107', 'not-004', 'Pelaksanaan audit internal mutu pada 4 unit layanan klinis', 'dr. Maya Puspita', 'Mutu & Akreditasi', '2026-12-16', 'Dalam Proses');

INSERT OR IGNORE INTO laporan (
  id, nomor_laporan, judul_laporan, periode, tanggal_laporan, jenis_rapat,
  notulen_id, penyusun, ringkasan_eksekutif, capaian_dan_evaluasi,
  kendala_dan_hambatan, rekomendasi, status_verifikasi, catatan_kepala, updated_at
) VALUES
(
  'lap-001', 'LAP/019/PKM-KBA/XII/2026',
  'Laporan Pelaksanaan Lokakarya Mini Bulanan Desember 2026',
  'Desember 2026', '2026-12-05', 'Lokakarya Mini Bulanan',
  'not-001', 'Siti Aminah, S.KM (Kasubbag Tata Usaha)',
  'Lokakarya Mini Bulanan Desember 2026 diikuti 34 pegawai lintas unit untuk mengevaluasi pencapaian SPM s.d. November, sinkronisasi realisasi BOK Triwulan IV, serta penetapan jadwal layanan akhir tahun.',
  'Capaian pelayanan penyakit tidak menular (hipertensi & DM) tercatat sebesar 87,4%, kunjungan Posyandu ILP naik 12%, dan serapan anggaran BOK telah mencapai 91,2% dengan ketersediaan obat esensial dalam status aman.',
  'Sebagian sasaran usia produktif di 3 desa wilayah timur belum terjangkau karena jadwal bekerja pada jam pelayanan Posbindu pagi hari.',
  'Menyelenggarakan sweeping terpadu pada sore hari bersama kader desa serta mempercepat verifikasi SPJ BOK sebelum batas akhir 18 Desember 2026.',
  'Disetujui', 'Disetujui. Pastikan hasil sweeping PTM masuk dalam laporan tahunan PKP 2026.',
  '2026-12-05T14:00:00.000Z'
),
(
  'lap-002', 'LAP/020/PKM-KBA/XII/2026',
  'Laporan Hasil Lokakarya Mini Lintas Sektor Triwulan IV 2026',
  'Triwulan IV 2026', '2026-12-11', 'Lokakarya Mini Lintas Sektor',
  'not-003', 'Siti Aminah, S.KM (Kasubbag Tata Usaha)',
  'Lokakarya Mini Lintas Sektor Triwulan IV dihadiri oleh Forkopimcam, 8 Kepala Desa, TP-PKK, serta tim Puskesmas Kebonagung dengan fokus penurunan stunting dan kewaspadaan DBD.',
  'Terjadi penurunan prevalensi stunting dari 11,8% menjadi 9,4%. Seluruh 8 desa menyepakati dukungan anggaran operasional kader ILP dalam APBDes 2027.',
  'Ditemukan 4 kasus suspek DBD di 2 dusun akibat genangan air hujan pada tempat penampungan air terbuka.',
  'Menggerakkan PSN 3M Plus serentak setiap hari Jumat dan distribusi dokumen komitmen lintas sektor ke seluruh pemerintah desa.',
  'Menunggu Verifikasi', '',
  '2026-12-11T16:20:00.000Z'
);
