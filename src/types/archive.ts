export type ModuleTab = 'dashboard' | 'notulen' | 'laporan' | 'surat' | 'surat_tugas' | 'kegiatan' | 'profil';

export type UnitPuskesmas =
  | 'Tata Usaha'
  | 'UKM Esensial'
  | 'UKM Pengembangan'
  | 'UKP & Laboratorium'
  | 'Mutu & Akreditasi'
  | 'Keuangan & Aset';

export type JenisRapat =
  | 'Lokakarya Mini Bulanan'
  | 'Lokakarya Mini Lintas Sektor'
  | 'Rapat Tinjauan Manajemen & Mutu'
  | 'Rapat Internal UKP/UKM'
  | 'Rapat Koordinasi Tata Usaha';

export type StatusNotulen = 'Draf' | 'Disahkan';

export type StatusRTL = 'Belum Mulai' | 'Dalam Proses' | 'Selesai';

export interface TindakLanjutItem {
  id: string;
  uraian: string;
  penanggungJawab: string;
  unit: UnitPuskesmas;
  targetTanggal: string;
  status: StatusRTL;
}

export interface NotulenRecord {
  id: string;
  nomorNotulen: string;
  judulRapat: string;
  jenisRapat: JenisRapat;
  tanggal: string;
  waktuMulai: string;
  waktuSelesai: string;
  tempat: string;
  pimpinanRapat: string;
  notulis: string;
  jumlahPeserta: number;
  daftarPeserta: string[];
  agenda: string;
  pembahasan: string;
  keputusan: string;
  tindakLanjut: TindakLanjutItem[];
  status: StatusNotulen;
  linkedSuratId?: string;
  updatedAt: string;
}

export type StatusVerifikasiLaporan =
  | 'Menunggu Verifikasi'
  | 'Disetujui'
  | 'Perlu Revisi';

export interface LaporanRapatRecord {
  id: string;
  nomorLaporan: string;
  judulLaporan: string;
  periode: string;
  tanggalLaporan: string;
  jenisRapat: JenisRapat;
  notulenId?: string;
  penyusun: string;
  ringkasanEksekutif: string;
  capaianDanEvaluasi: string;
  kendalaDanHambatan: string;
  rekomendasi: string;
  statusVerifikasi: StatusVerifikasiLaporan;
  catatanKepala?: string;
  updatedAt: string;
}

export type KategoriSurat = 'Surat Masuk' | 'Surat Keluar';

export type JenisSurat =
  | 'Undangan Rapat'
  | 'Surat Tugas'
  | 'Surat Edaran'
  | 'Laporan Resmi'
  | 'Nota Dinas'
  | 'Keputusan Kepala';

export type SifatSurat = 'Biasa' | 'Penting' | 'Segera' | 'Rahasia';

export type StatusSurat = 'Baru' | 'Didisposisikan' | 'Selesai' | 'Diarsipkan';

export interface SuratRecord {
  id: string;
  kategori: KategoriSurat;
  nomorSurat: string;
  tanggalSurat: string;
  tanggalCatat: string;
  pengirimAtauTujuan: string;
  perihal: string;
  jenisSurat: JenisSurat;
  sifat: SifatSurat;
  unitTerkait: UnitPuskesmas;
  status: StatusSurat;
  lokasiArsip: string;
  disposisi: string;
  ringkasan: string;
  linkedNotulenId?: string;
  updatedAt: string;
}

export type StatusSuratTugas = 'Draf' | 'Diterbitkan' | 'Selesai';

export interface SuratTugasPetugas {
  id: string;
  nama: string;
  nip: string;
  pangkatGolongan: string;
  jabatan: string;
}

export interface SuratTugasRecord {
  id: string;
  nomorSuratTugas: string;
  tanggalSurat: string;
  dasarPenugasan: string;
  maksudTugas: string;
  tujuanLokasi: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  unitTerkait: UnitPuskesmas;
  kendaraanAtauBiaya: string;
  petugas: SuratTugasPetugas[];
  pejabatPenandatanganNama: string;
  pejabatPenandatanganJabatan: string;
  pejabatPenandatanganNip: string;
  status: StatusSuratTugas;
  linkedSuratId?: string;
  updatedAt: string;
}

export type StatusLaporanKegiatan = 'Draf' | 'Dilaporkan' | 'Diterima';

export interface LaporanKegiatanRecord {
  id: string;
  nomorLaporan: string;
  judulKegiatan: string;
  tanggalLaporan: string;
  tanggalPelaksanaan: string;
  lokasiKegiatan: string;
  suratTugasId?: string;
  pelaksana: string;
  unitTerkait: UnitPuskesmas;
  sasaranPeserta: string;
  latarBelakang: string;
  tujuanKegiatan: string;
  hasilKegiatan: string;
  kendalaDanSaran: string;
  status: StatusLaporanKegiatan;
  pejabatMengetahuiNama: string;
  pejabatMengetahuiJabatan: string;
  pejabatMengetahuiNip: string;
  updatedAt: string;
}

export interface PuskesmasArchiveStore {
  notulen: NotulenRecord[];
  laporan: LaporanRapatRecord[];
  surat: SuratRecord[];
  suratTugas?: SuratTugasRecord[];
  laporanKegiatan?: LaporanKegiatanRecord[];
  lastBackupAt?: string;
}

export interface PrintDocumentPayload {
  type: 'notulen' | 'laporan' | 'surat' | 'surat_tugas' | 'laporan_kegiatan';
  id: string;
}

export interface EmployeeUser {
  id: string;
  username: string;
  namaLengkap: string;
  jabatan: string;
  unit: UnitPuskesmas;
  role: 'admin' | 'staff';
  createdAt: string;
}

export interface PejabatPuskesmas {
  id: string;
  jabatan: string;
  nama: string;
  nip: string;
  pangkatGolongan: string;
  urutan: number;
}

export interface PuskesmasProfile {
  namaInstansiInduk: string;
  namaPuskesmas: string;
  kodePuskesmas: string;
  alamat: string;
  kotaWilayah: string;
  telepon: string;
  email: string;
  website: string;
  kopSubjudul: string;
  pejabat: PejabatPuskesmas[];
  updatedAt: string;
}

