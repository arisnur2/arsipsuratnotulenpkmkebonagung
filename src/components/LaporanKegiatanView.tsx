import { useMemo, useState } from 'react';
import {
  ClipboardList,
  Download,
  Link2,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  LaporanKegiatanRecord,
  PuskesmasProfile,
  StatusLaporanKegiatan,
  SuratTugasRecord,
  UnitPuskesmas,
} from '../types/archive';
import { exportLaporanKegiatanCsv } from '../utils/exportUtils';
import { formatTanggalIndonesia, generateId } from '../utils/storage';

const UNIT_LIST: UnitPuskesmas[] = [
  'Tata Usaha',
  'UKM Esensial',
  'UKM Pengembangan',
  'UKP & Laboratorium',
  'Mutu & Akreditasi',
  'Keuangan & Aset',
];

interface LaporanKegiatanViewProps {
  profile: PuskesmasProfile;
  records: LaporanKegiatanRecord[];
  suratTugasRecords: SuratTugasRecord[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  prefillFromSuratTugas: SuratTugasRecord | null;
  onClearPrefill: () => void;
  forceCreateSignal: number;
  onSave: (record: LaporanKegiatanRecord) => void;
  onDelete: (id: string) => void;
  onOpenSuratTugas: (suratTugasId: string) => void;
  onPrint: (id: string) => void;
}

function createEmptyLaporanKegiatan(
  fromSuratTugas: SuratTugasRecord | null | undefined,
  profile: PuskesmasProfile
): LaporanKegiatanRecord {
  const today = new Date().toISOString().slice(0, 10);
  const seq = String(Math.floor(Math.random() * 80) + 10);
  const kepala = profile.pejabat[0];

  return {
    id: generateId('lk'),
    nomorLaporan: `LK/0${seq}/PKM-KBA/XII/2026`,
    judulKegiatan: fromSuratTugas ? `Laporan Kegiatan ${fromSuratTugas.maksudTugas}` : '',
    tanggalLaporan: today,
    tanggalPelaksanaan: fromSuratTugas ? fromSuratTugas.tanggalMulai : today,
    lokasiKegiatan: fromSuratTugas ? fromSuratTugas.tujuanLokasi : '',
    suratTugasId: fromSuratTugas?.id,
    pelaksana: fromSuratTugas
      ? fromSuratTugas.petugas.map((p) => p.nama).join(', ')
      : '',
    unitTerkait: fromSuratTugas ? fromSuratTugas.unitTerkait : 'UKM Esensial',
    sasaranPeserta: '',
    latarBelakang: fromSuratTugas
      ? `Menindaklanjuti ${fromSuratTugas.nomorSuratTugas} tentang ${fromSuratTugas.maksudTugas} berdasarkan ${fromSuratTugas.dasarPenugasan}.`
      : '',
    tujuanKegiatan: fromSuratTugas ? fromSuratTugas.maksudTugas : '',
    hasilKegiatan: '',
    kendalaDanSaran: '',
    status: 'Draf',
    pejabatMengetahuiNama: kepala?.nama || 'dr. Hendra Wijaya, M.Kes',
    pejabatMengetahuiJabatan: kepala?.jabatan || `Kepala ${profile.namaPuskesmas}`,
    pejabatMengetahuiNip: kepala?.nip || '',
    updatedAt: new Date().toISOString(),
  };
}

export function LaporanKegiatanView({
  profile,
  records,
  suratTugasRecords,
  selectedId,
  onSelectId,
  prefillFromSuratTugas,
  onClearPrefill,
  forceCreateSignal,
  onSave,
  onDelete,
  onOpenSuratTugas,
  onPrint,
}: LaporanKegiatanViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | StatusLaporanKegiatan>('Semua');
  const [filterUnit, setFilterUnit] = useState<'Semua' | UnitPuskesmas>('Semua');
  const [editingRecord, setEditingRecord] = useState<LaporanKegiatanRecord | null>(() =>
    prefillFromSuratTugas ? createEmptyLaporanKegiatan(prefillFromSuratTugas, profile) : null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lastSignal, setLastSignal] = useState(forceCreateSignal);

  if (forceCreateSignal !== lastSignal) {
    setLastSignal(forceCreateSignal);
    setEditingRecord(createEmptyLaporanKegiatan(prefillFromSuratTugas, profile));
    if (prefillFromSuratTugas) onClearPrefill();
  }

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => (filterStatus === 'Semua' ? true : r.status === filterStatus))
      .filter((r) => (filterUnit === 'Semua' ? true : r.unitTerkait === filterUnit))
      .filter((r) => {
        if (!q) return true;
        return (
          r.nomorLaporan.toLowerCase().includes(q) ||
          r.judulKegiatan.toLowerCase().includes(q) ||
          r.lokasiKegiatan.toLowerCase().includes(q) ||
          r.pelaksana.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.tanggalPelaksanaan.localeCompare(a.tanggalPelaksanaan));
  }, [records, searchQuery, filterStatus, filterUnit]);

  const activeRecord = useMemo(() => {
    if (selectedId) {
      const found = records.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return filteredRecords[0] ?? null;
  }, [records, selectedId, filteredRecords]);

  const linkedSuratTugas = activeRecord?.suratTugasId
    ? suratTugasRecords.find((s) => s.id === activeRecord.suratTugasId)
    : undefined;

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const saved: LaporanKegiatanRecord = {
      ...editingRecord,
      updatedAt: new Date().toISOString(),
    };
    onSave(saved);
    onSelectId(saved.id);
    setEditingRecord(null);
  };

  const handleSelectSuratTugas = (suratTugasId: string) => {
    if (!editingRecord) return;
    const st = suratTugasRecords.find((s) => s.id === suratTugasId);
    if (!st) {
      setEditingRecord({ ...editingRecord, suratTugasId: undefined });
      return;
    }
    setEditingRecord({
      ...editingRecord,
      suratTugasId: st.id,
      judulKegiatan: editingRecord.judulKegiatan || `Laporan Kegiatan ${st.maksudTugas}`,
      tanggalPelaksanaan: st.tanggalMulai,
      lokasiKegiatan: editingRecord.lokasiKegiatan || st.tujuanLokasi,
      pelaksana: editingRecord.pelaksana || st.petugas.map((p) => p.nama).join(', '),
      unitTerkait: st.unitTerkait,
      tujuanKegiatan: editingRecord.tujuanKegiatan || st.maksudTugas,
      latarBelakang:
        editingRecord.latarBelakang ||
        `Menindaklanjuti ${st.nomorSuratTugas} tentang ${st.maksudTugas} berdasarkan ${st.dasarPenugasan}.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Laporan Kegiatan · {profile.namaPuskesmas}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Dokumentasi hasil pelaksanaan kegiatan lapangan, sasaran peserta, kendala, dan tindak lanjut.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportLaporanKegiatanCsv(filteredRecords)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => setEditingRecord(createEmptyLaporanKegiatan(null, profile))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Susun Laporan Kegiatan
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
            placeholder="Cari nomor laporan, judul kegiatan, lokasi, atau pelaksana..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['Semua', 'Draf', 'Dilaporkan', 'Diterima'] as const).map((status) => (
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
            aria-label="Filter unit laporan kegiatan"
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
          <ClipboardList className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Belum Ada Laporan Kegiatan yang Cocok
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Sesuaikan pencarian atau susun laporan hasil pelaksanaan kegiatan baru.
          </p>
          <button
            type="button"
            onClick={() => setEditingRecord(createEmptyLaporanKegiatan(null, profile))}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Susun Laporan Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-500 tabular-nums">
              Menampilkan {filteredRecords.length} laporan kegiatan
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
                        {item.nomorLaporan}
                      </span>
                      <span
                        className={`font-semibold ${
                          item.status === 'Diterima'
                            ? 'text-emerald-700'
                            : item.status === 'Dilaporkan'
                            ? 'text-teal-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">
                      {item.judulKegiatan}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="truncate max-w-44">{item.lokasiKegiatan}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalIndonesia(item.tanggalPelaksanaan)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.unitTerkait}</span>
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
                    <span className="font-mono tabular-nums">{activeRecord.nomorLaporan}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.unitTerkait}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        activeRecord.status === 'Diterima'
                          ? 'text-emerald-700'
                          : activeRecord.status === 'Dilaporkan'
                          ? 'text-teal-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {activeRecord.status}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                    {activeRecord.judulKegiatan}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPrint(activeRecord.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak Laporan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRecord({ ...activeRecord })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-b border-slate-100 pb-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Tanggal Pelaksanaan / Laporan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                    {formatTanggalIndonesia(activeRecord.tanggalPelaksanaan)} · Dilaporkan{' '}
                    {formatTanggalIndonesia(activeRecord.tanggalLaporan)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Lokasi Kegiatan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.lokasiKegiatan}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Pelaksana Kegiatan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{activeRecord.pelaksana}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Sasaran & Peserta</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.sasaranPeserta || '-'}
                  </dd>
                </div>
              </dl>

              {linkedSuratTugas && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-700 min-w-0">
                    <Link2 className="h-4 w-4 shrink-0 text-teal-700" />
                    <span className="truncate">
                      Dasar Surat Tugas:{' '}
                      <strong className="font-mono">{linkedSuratTugas.nomorSuratTugas}</strong> —{' '}
                      {linkedSuratTugas.maksudTugas}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSuratTugas(linkedSuratTugas.id)}
                    className="font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                  >
                    Buka SPT
                  </button>
                </div>
              )}

              <div className="mt-5 space-y-4 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">1. Latar Belakang</h3>
                  <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.latarBelakang || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">2. Tujuan Kegiatan</h3>
                  <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.tujuanKegiatan || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    3. Hasil Pelaksanaan Kegiatan
                  </h3>
                  <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.hasilKegiatan || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    4. Kendala & Saran Tindak Lanjut
                  </h3>
                  <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.kendalaDanSaran || '-'}
                  </p>
                </div>

                <div className="rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-700">
                  <span className="text-slate-500">Pejabat Mengetahui: </span>
                  <span className="font-semibold text-slate-900">
                    {activeRecord.pejabatMengetahuiNama}
                  </span>
                  <span> ({activeRecord.pejabatMengetahuiJabatan})</span>
                  {activeRecord.pejabatMengetahuiNip && (
                    <span className="font-mono text-slate-500">
                      {' '}
                      · NIP. {activeRecord.pejabatMengetahuiNip}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                {confirmDeleteId === activeRecord.id ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-medium text-red-700">Hapus laporan kegiatan ini?</span>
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
                    Hapus Laporan
                  </button>
                )}

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Ubah Status:</span>
                  <select
                    aria-label="Ubah status laporan kegiatan"
                    value={activeRecord.status}
                    onChange={(e) =>
                      onSave({
                        ...activeRecord,
                        status: e.target.value as StatusLaporanKegiatan,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="Draf">Draf</option>
                    <option value="Dilaporkan">Dilaporkan</option>
                    <option value="Diterima">Diterima</option>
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
                  ? 'Ubah Laporan Kegiatan'
                  : 'Susun Laporan Kegiatan Baru'}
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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tautkan ke Surat Tugas (Opsional)
                  </label>
                  <select
                    value={editingRecord.suratTugasId || ''}
                    onChange={(e) => handleSelectSuratTugas(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Tidak ditautkan</option>
                    {suratTugasRecords.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nomorSuratTugas} — {st.maksudTugas.slice(0, 38)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor Laporan
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.nomorLaporan}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, nomorLaporan: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Judul Kegiatan
                </label>
                <input
                  required
                  type="text"
                  value={editingRecord.judulKegiatan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, judulKegiatan: e.target.value })
                  }
                  placeholder="Contoh: Pembinaan Posyandu Balita & Skrining PTM Desa Kebonagung"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Pelaksanaan
                  </label>
                  <input
                    required
                    type="date"
                    value={editingRecord.tanggalPelaksanaan}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        tanggalPelaksanaan: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Laporan
                  </label>
                  <input
                    required
                    type="date"
                    value={editingRecord.tanggalLaporan}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tanggalLaporan: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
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
                  <label className="block text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={editingRecord.status}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        status: e.target.value as StatusLaporanKegiatan,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Draf">Draf</option>
                    <option value="Dilaporkan">Dilaporkan</option>
                    <option value="Diterima">Diterima</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Lokasi Kegiatan
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.lokasiKegiatan}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, lokasiKegiatan: e.target.value })
                    }
                    placeholder="Contoh: Posyandu Melati I, Desa Kebonagung"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pelaksana Kegiatan
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.pelaksana}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, pelaksana: e.target.value })
                    }
                    placeholder="Nama petugas pelaksana"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Sasaran & Jumlah Peserta
                </label>
                <input
                  type="text"
                  value={editingRecord.sasaranPeserta}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, sasaranPeserta: e.target.value })
                  }
                  placeholder="Contoh: 38 balita, 5 kader posyandu, 24 warga usia produktif"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  1. Latar Belakang
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.latarBelakang}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, latarBelakang: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  2. Tujuan Kegiatan
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.tujuanKegiatan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, tujuanKegiatan: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  3. Hasil Pelaksanaan Kegiatan
                </label>
                <textarea
                  required
                  rows={3}
                  value={editingRecord.hasilKegiatan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, hasilKegiatan: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  4. Kendala & Saran Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.kendalaDanSaran}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, kendalaDanSaran: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-xs font-bold text-slate-900">Pejabat Mengetahui</h3>
                  <select
                    aria-label="Pilih pejabat mengetahui"
                    value=""
                    onChange={(e) => {
                      const found = profile.pejabat.find((p) => p.id === e.target.value);
                      if (found) {
                        setEditingRecord({
                          ...editingRecord,
                          pejabatMengetahuiNama: found.nama,
                          pejabatMengetahuiJabatan: found.jabatan,
                          pejabatMengetahuiNip: found.nip,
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
                    <label className="block text-xs font-medium text-slate-600">Nama Pejabat</label>
                    <input
                      required
                      type="text"
                      value={editingRecord.pejabatMengetahuiNama}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          pejabatMengetahuiNama: e.target.value,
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
                      value={editingRecord.pejabatMengetahuiJabatan}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          pejabatMengetahuiJabatan: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">NIP</label>
                    <input
                      type="text"
                      value={editingRecord.pejabatMengetahuiNip}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          pejabatMengetahuiNip: e.target.value,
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
                  Simpan Laporan Kegiatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
