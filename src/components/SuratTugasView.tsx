import { useMemo, useState } from 'react';
import {
  Briefcase,
  ClipboardPlus,
  Download,
  Link2,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  LaporanKegiatanRecord,
  PuskesmasProfile,
  StatusSuratTugas,
  SuratRecord,
  SuratTugasPetugas,
  SuratTugasRecord,
  UnitPuskesmas,
} from '../types/archive';
import { exportSuratTugasCsv } from '../utils/exportUtils';
import { formatTanggalIndonesia, generateId } from '../utils/storage';

const UNIT_LIST: UnitPuskesmas[] = [
  'Tata Usaha',
  'UKM Esensial',
  'UKM Pengembangan',
  'UKP & Laboratorium',
  'Mutu & Akreditasi',
  'Keuangan & Aset',
];

interface SuratTugasViewProps {
  profile: PuskesmasProfile;
  records: SuratTugasRecord[];
  suratRecords: SuratRecord[];
  laporanKegiatanRecords: LaporanKegiatanRecord[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  forceCreateSignal: number;
  onSave: (record: SuratTugasRecord) => void;
  onDelete: (id: string) => void;
  onCreateLaporanKegiatanFromSuratTugas: (suratTugas: SuratTugasRecord) => void;
  onOpenSurat: (suratId: string) => void;
  onOpenLaporanKegiatan: (laporanId: string) => void;
  onPrint: (id: string) => void;
}

function createEmptyPetugas(): SuratTugasPetugas {
  return {
    id: generateId('ptg'),
    nama: '',
    nip: '-',
    pangkatGolongan: '-',
    jabatan: '',
  };
}

function createEmptySuratTugas(profile: PuskesmasProfile): SuratTugasRecord {
  const today = new Date().toISOString().slice(0, 10);
  const seq = String(Math.floor(Math.random() * 80) + 10);
  const kepala = profile.pejabat[0];
  return {
    id: generateId('st'),
    nomorSuratTugas: `094/0${seq}/PKM-KBA/XII/2026`,
    tanggalSurat: today,
    dasarPenugasan: `Program Kerja ${profile.namaPuskesmas} Tahun 2026`,
    maksudTugas: '',
    tujuanLokasi: '',
    tanggalMulai: today,
    tanggalSelesai: today,
    unitTerkait: 'UKM Esensial',
    kendaraanAtauBiaya: 'BOK Puskesmas / Kendaraan Dinas',
    petugas: [createEmptyPetugas()],
    pejabatPenandatanganNama: kepala?.nama || 'dr. Hendra Wijaya, M.Kes',
    pejabatPenandatanganJabatan: kepala?.jabatan || `Kepala ${profile.namaPuskesmas}`,
    pejabatPenandatanganNip: kepala?.nip || '',
    status: 'Draf',
    updatedAt: new Date().toISOString(),
  };
}

export function SuratTugasView({
  profile,
  records,
  suratRecords,
  laporanKegiatanRecords,
  selectedId,
  onSelectId,
  forceCreateSignal,
  onSave,
  onDelete,
  onCreateLaporanKegiatanFromSuratTugas,
  onOpenSurat,
  onOpenLaporanKegiatan,
  onPrint,
}: SuratTugasViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | StatusSuratTugas>('Semua');
  const [filterUnit, setFilterUnit] = useState<'Semua' | UnitPuskesmas>('Semua');
  const [editingRecord, setEditingRecord] = useState<SuratTugasRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lastSignal, setLastSignal] = useState(forceCreateSignal);

  if (forceCreateSignal !== lastSignal) {
    setLastSignal(forceCreateSignal);
    setEditingRecord(createEmptySuratTugas(profile));
  }

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => (filterStatus === 'Semua' ? true : r.status === filterStatus))
      .filter((r) => (filterUnit === 'Semua' ? true : r.unitTerkait === filterUnit))
      .filter((r) => {
        if (!q) return true;
        return (
          r.nomorSuratTugas.toLowerCase().includes(q) ||
          r.maksudTugas.toLowerCase().includes(q) ||
          r.tujuanLokasi.toLowerCase().includes(q) ||
          r.dasarPenugasan.toLowerCase().includes(q) ||
          r.petugas.some((p) => p.nama.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.tanggalSurat.localeCompare(a.tanggalSurat));
  }, [records, searchQuery, filterStatus, filterUnit]);

  const activeRecord = useMemo(() => {
    if (selectedId) {
      const found = records.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return filteredRecords[0] ?? null;
  }, [records, selectedId, filteredRecords]);

  const linkedSurat = activeRecord?.linkedSuratId
    ? suratRecords.find((s) => s.id === activeRecord.linkedSuratId)
    : undefined;

  const linkedLaporanKegiatan = activeRecord
    ? laporanKegiatanRecords.filter((l) => l.suratTugasId === activeRecord.id)
    : [];

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const cleanedPetugas = editingRecord.petugas
      .filter((p) => p.nama.trim().length > 0)
      .map((p) => ({
        ...p,
        nama: p.nama.trim(),
        nip: p.nip.trim() || '-',
        pangkatGolongan: p.pangkatGolongan.trim() || '-',
        jabatan: p.jabatan.trim() || 'Pelaksana Tugas',
      }));

    if (cleanedPetugas.length === 0) return;

    const saved: SuratTugasRecord = {
      ...editingRecord,
      petugas: cleanedPetugas,
      updatedAt: new Date().toISOString(),
    };
    onSave(saved);
    onSelectId(saved.id);
    setEditingRecord(null);
  };

  const handleAddPejabatAsPetugas = (pejabatId: string) => {
    if (!editingRecord || !pejabatId) return;
    const found = profile.pejabat.find((p) => p.id === pejabatId);
    if (!found) return;
    const newRow: SuratTugasPetugas = {
      id: generateId('ptg'),
      nama: found.nama,
      nip: found.nip || '-',
      pangkatGolongan: found.pangkatGolongan || '-',
      jabatan: found.jabatan,
    };
    const hasOnlyEmptyRow =
      editingRecord.petugas.length === 1 && !editingRecord.petugas[0].nama.trim();
    setEditingRecord({
      ...editingRecord,
      petugas: hasOnlyEmptyRow ? [newRow] : [...editingRecord.petugas, newRow],
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Surat Tugas · {profile.namaPuskesmas}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Penerbitan surat perintah tugas dinas luar, penunjukan tim petugas, dan tautan ke laporan kegiatan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSuratTugasCsv(filteredRecords)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => setEditingRecord(createEmptySuratTugas(profile))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Surat Tugas
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nomor SPT, maksud tugas, lokasi, atau nama petugas..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['Semua', 'Draf', 'Diterbitkan', 'Selesai'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilterStatus(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterStatus === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter unit surat tugas"
            value={filterUnit}
            onChange={(e) => setFilterUnit(e.target.value as 'Semua' | UnitPuskesmas)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
          >
            <option value="Semua">Semua Unit</option>
            {UNIT_LIST.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <Briefcase className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Belum Ada Surat Tugas yang Cocok
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Sesuaikan kata kunci pencarian atau buat Surat Perintah Tugas baru.
          </p>
          <button
            type="button"
            onClick={() => setEditingRecord(createEmptySuratTugas(profile))}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Buat Surat Tugas Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-500 tabular-nums">
              Menampilkan {filteredRecords.length} surat tugas
            </div>
            <div className="divide-y divide-slate-100">
              {filteredRecords.map((item) => {
                const isSelected = activeRecord?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectId(item.id)}
                    className={`block w-full px-4 py-3.5 text-left transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-500 tabular-nums">
                        {item.nomorSuratTugas}
                      </span>
                      <span
                        className={`font-semibold ${
                          item.status === 'Selesai'
                            ? 'text-emerald-700'
                            : item.status === 'Diterbitkan'
                            ? 'text-teal-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">
                      {item.maksudTugas}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="truncate max-w-48">{item.tujuanLokasi}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalIndonesia(item.tanggalMulai)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.petugas.length} petugas</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeRecord && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">{activeRecord.nomorSuratTugas}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.unitTerkait}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        activeRecord.status === 'Selesai'
                          ? 'text-emerald-700'
                          : activeRecord.status === 'Diterbitkan'
                          ? 'text-teal-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {activeRecord.status}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                    {activeRecord.maksudTugas}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPrint(activeRecord.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak SPT
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingRecord({
                        ...activeRecord,
                        petugas: activeRecord.petugas.map((p) => ({ ...p })),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateLaporanKegiatanFromSuratTugas(activeRecord)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    <ClipboardPlus className="h-3.5 w-3.5" />
                    Buat Laporan Kegiatan
                  </button>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-b border-slate-100 pb-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Tujuan / Lokasi Tugas</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.tujuanLokasi}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Waktu Pelaksanaan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                    {activeRecord.tanggalMulai === activeRecord.tanggalSelesai
                      ? formatTanggalIndonesia(activeRecord.tanggalMulai)
                      : `${formatTanggalIndonesia(activeRecord.tanggalMulai)} s.d. ${formatTanggalIndonesia(activeRecord.tanggalSelesai)}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Tanggal Surat & Pembiayaan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {formatTanggalIndonesia(activeRecord.tanggalSurat)} ·{' '}
                    {activeRecord.kendaraanAtauBiaya || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Pejabat Penandatangan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.pejabatPenandatanganNama}
                    <div className="text-xs text-slate-500">
                      {activeRecord.pejabatPenandatanganJabatan}
                      {activeRecord.pejabatPenandatanganNip
                        ? ` · NIP. ${activeRecord.pejabatPenandatanganNip}`
                        : ''}
                    </div>
                  </dd>
                </div>
              </dl>

              <div className="mt-4">
                <h3 className="text-xs font-semibold text-slate-500">Dasar Penugasan</h3>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                  {activeRecord.dasarPenugasan}
                </p>
              </div>

              {(linkedSurat || linkedLaporanKegiatan.length > 0) && (
                <div className="mt-4 space-y-2">
                  {linkedSurat && (
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2 text-slate-700 min-w-0">
                        <Link2 className="h-4 w-4 shrink-0 text-teal-700" />
                        <span className="truncate">
                          Surat Dasar: <strong className="font-mono">{linkedSurat.nomorSurat}</strong> —{' '}
                          {linkedSurat.perihal}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenSurat(linkedSurat.id)}
                        className="font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                      >
                        Buka Surat
                      </button>
                    </div>
                  )}

                  {linkedLaporanKegiatan.map((lap) => (
                    <div
                      key={lap.id}
                      className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 text-slate-700 min-w-0">
                        <Link2 className="h-4 w-4 shrink-0 text-teal-700" />
                        <span className="truncate">
                          Laporan Kegiatan: <strong className="font-mono">{lap.nomorLaporan}</strong> —{' '}
                          {lap.judulKegiatan} ({lap.status})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenLaporanKegiatan(lap.id)}
                        className="font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                      >
                        Buka Laporan
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5">
                <h3 className="text-xs font-semibold text-slate-500">
                  Daftar Pegawai Yang Ditugaskan ({activeRecord.petugas.length} orang)
                </h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold w-10">No</th>
                        <th className="px-3 py-2 font-semibold">Nama Pegawai</th>
                        <th className="px-3 py-2 font-semibold">NIP</th>
                        <th className="px-3 py-2 font-semibold">Pangkat / Gol</th>
                        <th className="px-3 py-2 font-semibold">Jabatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeRecord.petugas.map((p, idx) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{p.nama}</td>
                          <td className="px-3 py-2 font-mono text-slate-600 tabular-nums">
                            {p.nip || '-'}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{p.pangkatGolongan || '-'}</td>
                          <td className="px-3 py-2 text-slate-700">{p.jabatan}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                {confirmDeleteId === activeRecord.id ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-medium text-red-700">Hapus surat tugas ini?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(activeRecord.id);
                        setConfirmDeleteId(null);
                      }}
                      className="rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
                    >
                      Ya, Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-md border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeRecord.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Surat Tugas
                  </button>
                )}

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Ubah Status:</span>
                  <select
                    aria-label="Ubah status surat tugas"
                    value={activeRecord.status}
                    onChange={(e) =>
                      onSave({
                        ...activeRecord,
                        status: e.target.value as StatusSuratTugas,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="Draf">Draf</option>
                    <option value="Diterbitkan">Diterbitkan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h2 className="text-base font-bold text-slate-900">
                {records.some((r) => r.id === editingRecord.id)
                  ? 'Ubah Surat Tugas'
                  : 'Buat Surat Perintah Tugas Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Tutup formulir"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4 p-6 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor Surat Tugas
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.nomorSuratTugas}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, nomorSuratTugas: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Surat
                  </label>
                  <input
                    required
                    type="date"
                    value={editingRecord.tanggalSurat}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tanggalSurat: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Maksud / Uraian Tugas
                </label>
                <input
                  required
                  type="text"
                  value={editingRecord.maksudTugas}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, maksudTugas: e.target.value })
                  }
                  placeholder="Contoh: Pembinaan Posyandu Balita & Skrining PTM"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Dasar Penugasan
                </label>
                <textarea
                  required
                  rows={2}
                  value={editingRecord.dasarPenugasan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, dasarPenugasan: e.target.value })
                  }
                  placeholder="Contoh: Surat Dinas Kesehatan / Jadwal Kegiatan Puskesmas..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Tujuan / Lokasi Tugas
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.tujuanLokasi}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tujuanLokasi: e.target.value })
                    }
                    placeholder="Contoh: Balai Desa Kebonagung"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Mulai
                  </label>
                  <input
                    required
                    type="date"
                    value={editingRecord.tanggalMulai}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tanggalMulai: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Selesai
                  </label>
                  <input
                    required
                    type="date"
                    value={editingRecord.tanggalSelesai}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tanggalSelesai: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Unit Terkait
                  </label>
                  <select
                    value={editingRecord.unitTerkait}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        unitTerkait: e.target.value as UnitPuskesmas,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {UNIT_LIST.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Status Dokumen
                  </label>
                  <select
                    value={editingRecord.status}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        status: e.target.value as StatusSuratTugas,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Draf">Draf</option>
                    <option value="Diterbitkan">Diterbitkan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tautan Arsip Surat (Opsional)
                  </label>
                  <select
                    value={editingRecord.linkedSuratId || ''}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        linkedSuratId: e.target.value || undefined,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Tidak ditautkan</option>
                    {suratRecords.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nomorSurat} — {s.perihal.slice(0, 36)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Alat Angkut / Sumber Pembiayaan
                </label>
                <input
                  type="text"
                  value={editingRecord.kendaraanAtauBiaya}
                  onChange={(e) =>
                    setEditingRecord({
                      ...editingRecord,
                      kendaraanAtauBiaya: e.target.value,
                    })
                  }
                  placeholder="Contoh: BOK Puskesmas / Kendaraan Dinas Roda 2"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      Daftar Petugas Yang Ditugaskan
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tambahkan pegawai dari daftar pejabat atau ketik manual.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Pilih dari pejabat puskesmas"
                      value=""
                      onChange={(e) => {
                        handleAddPejabatAsPetugas(e.target.value);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <option value="">+ Ambil dari Pejabat</option>
                      {profile.pejabat.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama} ({p.jabatan})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingRecord({
                          ...editingRecord,
                          petugas: [...editingRecord.petugas, createEmptyPetugas()],
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Tambah Baris
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {editingRecord.petugas.map((ptg, index) => (
                    <div
                      key={ptg.id}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-12 sm:items-center"
                    >
                      <div className="sm:col-span-4">
                        <input
                          required
                          type="text"
                          value={ptg.nama}
                          onChange={(e) =>
                            setEditingRecord({
                              ...editingRecord,
                              petugas: editingRecord.petugas.map((item, i) =>
                                i === index ? { ...item, nama: e.target.value } : item
                              ),
                            })
                          }
                          placeholder="Nama Lengkap & Gelar"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={ptg.nip}
                          onChange={(e) =>
                            setEditingRecord({
                              ...editingRecord,
                              petugas: editingRecord.petugas.map((item, i) =>
                                i === index ? { ...item, nip: e.target.value } : item
                              ),
                            })
                          }
                          placeholder="NIP / -"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={ptg.pangkatGolongan}
                          onChange={(e) =>
                            setEditingRecord({
                              ...editingRecord,
                              petugas: editingRecord.petugas.map((item, i) =>
                                i === index ? { ...item, pangkatGolongan: e.target.value } : item
                              ),
                            })
                          }
                          placeholder="Pangkat / Gol"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          required
                          type="text"
                          value={ptg.jabatan}
                          onChange={(e) =>
                            setEditingRecord({
                              ...editingRecord,
                              petugas: editingRecord.petugas.map((item, i) =>
                                i === index ? { ...item, jabatan: e.target.value } : item
                              ),
                            })
                          }
                          placeholder="Jabatan"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          disabled={editingRecord.petugas.length <= 1}
                          onClick={() =>
                            setEditingRecord({
                              ...editingRecord,
                              petugas: editingRecord.petugas.filter((_, i) => i !== index),
                            })
                          }
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                          aria-label="Hapus petugas"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-xs font-bold text-slate-900">Pejabat Penandatangan</h3>
                  <select
                    aria-label="Pilih pejabat penandatangan"
                    value=""
                    onChange={(e) => {
                      const found = profile.pejabat.find((p) => p.id === e.target.value);
                      if (found) {
                        setEditingRecord({
                          ...editingRecord,
                          pejabatPenandatanganNama: found.nama,
                          pejabatPenandatanganJabatan: found.jabatan,
                          pejabatPenandatanganNip: found.nip,
                        });
                      }
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="">Isi dari Profil Pejabat...</option>
                    {profile.pejabat.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.jabatan} — {p.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Nama Penandatangan
                    </label>
                    <input
                      required
                      type="text"
                      value={editingRecord.pejabatPenandatanganNama}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          pejabatPenandatanganNama: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Jabatan</label>
                    <input
                      required
                      type="text"
                      value={editingRecord.pejabatPenandatanganJabatan}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          pejabatPenandatanganJabatan: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">NIP</label>
                    <input
                      type="text"
                      value={editingRecord.pejabatPenandatanganNip}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          pejabatPenandatanganNip: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Simpan Surat Tugas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
