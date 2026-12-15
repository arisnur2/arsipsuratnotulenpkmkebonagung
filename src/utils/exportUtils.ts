import {
  LaporanKegiatanRecord,
  LaporanRapatRecord,
  NotulenRecord,
  PuskesmasArchiveStore,
  SuratRecord,
  SuratTugasRecord,
} from '../types/archive';

function escapeCsvCell(value: string | number | undefined): string {
  const str = value === undefined ? '' : String(value);
  const safe = str.replace(/"/g, '""');
  return `"${safe}"`;
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportNotulenCsv(records: NotulenRecord[]): void {
  const headers = [
    'Nomor Notulen',
    'Judul Rapat',
    'Jenis Rapat',
    'Tanggal',
    'Waktu',
    'Tempat',
    'Pimpinan Rapat',
    'Notulis',
    'Jumlah Peserta',
    'Status',
    'Jumlah RTL',
  ];
  const rows = records.map((r) => [
    r.nomorNotulen,
    r.judulRapat,
    r.jenisRapat,
    r.tanggal,
    `${r.waktuMulai} - ${r.waktuSelesai}`,
    r.tempat,
    r.pimpinanRapat,
    r.notulis,
    r.jumlahPeserta,
    r.status,
    r.tindakLanjut.length,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadBlob('\uFEFF' + csv, `notulen-rapat-puskesmas-kebonagung-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportLaporanCsv(records: LaporanRapatRecord[]): void {
  const headers = [
    'Nomor Laporan',
    'Judul Laporan',
    'Periode',
    'Tanggal Laporan',
    'Jenis Rapat',
    'Penyusun',
    'Status Verifikasi',
    'Ringkasan Eksekutif',
  ];
  const rows = records.map((r) => [
    r.nomorLaporan,
    r.judulLaporan,
    r.periode,
    r.tanggalLaporan,
    r.jenisRapat,
    r.penyusun,
    r.statusVerifikasi,
    r.ringkasanEksekutif,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadBlob('\uFEFF' + csv, `laporan-rapat-puskesmas-kebonagung-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportSuratCsv(records: SuratRecord[]): void {
  const headers = [
    'Kategori',
    'Nomor Surat',
    'Tanggal Surat',
    'Tanggal Catat',
    'Pengirim / Tujuan',
    'Perihal',
    'Jenis Surat',
    'Sifat',
    'Unit Terkait',
    'Status',
    'Lokasi Arsip',
    'Disposisi',
  ];
  const rows = records.map((r) => [
    r.kategori,
    r.nomorSurat,
    r.tanggalSurat,
    r.tanggalCatat,
    r.pengirimAtauTujuan,
    r.perihal,
    r.jenisSurat,
    r.sifat,
    r.unitTerkait,
    r.status,
    r.lokasiArsip,
    r.disposisi,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadBlob('\uFEFF' + csv, `arsip-surat-puskesmas-kebonagung-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportSuratTugasCsv(records: SuratTugasRecord[]): void {
  const headers = [
    'Nomor Surat Tugas',
    'Tanggal Surat',
    'Maksud Tugas',
    'Tujuan / Lokasi',
    'Tanggal Mulai',
    'Tanggal Selesai',
    'Unit Terkait',
    'Daftar Petugas',
    'Kendaraan / Biaya',
    'Penandatangan',
    'Status',
  ];
  const rows = records.map((r) => [
    r.nomorSuratTugas,
    r.tanggalSurat,
    r.maksudTugas,
    r.tujuanLokasi,
    r.tanggalMulai,
    r.tanggalSelesai,
    r.unitTerkait,
    r.petugas.map((p) => `${p.nama} (${p.jabatan})`).join('; '),
    r.kendaraanAtauBiaya,
    `${r.pejabatPenandatanganNama} (${r.pejabatPenandatanganJabatan})`,
    r.status,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadBlob('\uFEFF' + csv, `surat-tugas-puskesmas-kebonagung-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportLaporanKegiatanCsv(records: LaporanKegiatanRecord[]): void {
  const headers = [
    'Nomor Laporan',
    'Judul Kegiatan',
    'Tanggal Pelaksanaan',
    'Tanggal Laporan',
    'Lokasi Kegiatan',
    'Pelaksana',
    'Unit Terkait',
    'Sasaran / Peserta',
    'Hasil Kegiatan',
    'Kendala & Saran',
    'Status',
  ];
  const rows = records.map((r) => [
    r.nomorLaporan,
    r.judulKegiatan,
    r.tanggalPelaksanaan,
    r.tanggalLaporan,
    r.lokasiKegiatan,
    r.pelaksana,
    r.unitTerkait,
    r.sasaranPeserta,
    r.hasilKegiatan,
    r.kendalaDanSaran,
    r.status,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadBlob('\uFEFF' + csv, `laporan-kegiatan-puskesmas-kebonagung-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportFullJsonBackup(store: PuskesmasArchiveStore): void {
  const payload: PuskesmasArchiveStore = {
    ...store,
    lastBackupAt: new Date().toISOString(),
  };
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `cadangan-arsip-notulen-kebonagung-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json;charset=utf-8;'
  );
}
