import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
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
  JenisRapat,
  LaporanRapatRecord,
  NotulenRecord,
  PuskesmasProfile,
  StatusRTL,
  StatusVerifikasiLaporan,
} from '../types/archive';
import { exportLaporanCsv } from '../utils/exportUtils';
import { formatTanggalIndonesia, generateId } from '../utils/storage';

const JENIS_RAPAT_LIST: JenisRapat[] = [
  'Lokakarya Mini Bulanan',
  'Lokakarya Mini Lintas Sektor',
  'Rapat Tinjauan Manajemen & Mutu',
  'Rapat Internal UKP/UKM',
  'Rapat Koordinasi Tata Usaha',
];

interface LaporanViewProps {
  profile: PuskesmasProfile;
  records: LaporanRapatRecord[];
  notulenRecords: NotulenRecord[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  prefillFromNotulen: NotulenRecord | null;
  onClearPrefill: () => void;
  forceCreateSignal: number;
  onSave: (record: LaporanRapatRecord) => void;
  onDelete: (id: string) => void;
  onUpdateRtlStatus: (notulenId: string, rtlId: string, status: StatusRTL) => void;
  onOpenNotulen: (notulenId: string) => void;
  onPrint: (id: string) => void;
}

function createEmptyLaporan(
  fromNotulen: NotulenRecord | null | undefined,
  profile: PuskesmasProfile
): LaporanRapatRecord {
  const today = new Date().toISOString().slice(0, 10);
  const seq = String(Math.floor(Math.random() * 80) + 21);
  const pejabatTu = profile.pejabat[1];
  const defaultPenyusun = pejabatTu
    ? `${pejabatTu.nama} (${pejabatTu.jabatan})`
    : 'Kasubbag Tata Usaha';
  return {
    id: generateId('lap'),
    nomorLaporan: `LAP/0${seq}/PKM-KBA/XII/2026`,
    judulLaporan: fromNotulen ? `Laporan Pelaksanaan ${fromNotulen.judulRapat}` : '',
    periode: 'Desember 2026',
    tanggalLaporan: today,
    jenisRapat: fromNotulen ? fromNotulen.jenisRapat : 'Lokakarya Mini Bulanan',
    notulenId: fromNotulen?.id,
    penyusun: fromNotulen ? fromNotulen.notulis : defaultPenyusun,
    ringkasanEksekutif: fromNotulen
      ? `Rapat dilaksanakan pada ${formatTanggalIndonesia(fromNotulen.tanggal)} di ${fromNotulen.tempat} dengan dihadiri oleh ${fromNotulen.jumlahPeserta} peserta. Agenda utama: ${fromNotulen.agenda.replace(/\n/g, '; ')}.`
      : '',
    capaianDanEvaluasi: fromNotulen ? fromNotulen.pembahasan : '',
    kendalaDanHambatan: '',
    rekomendasi: fromNotulen ? fromNotulen.keputusan : '',
    statusVerifikasi: 'Menunggu Verifikasi',
    catatanKepala: '',
    updatedAt: new Date().toISOString(),
  };
}

export function LaporanView({
  profile,
  records,
  notulenRecords,
  selectedId,
  onSelectId,
  prefillFromNotulen,
  onClearPrefill,
  forceCreateSignal,
  onSave,
  onDelete,
  onUpdateRtlStatus,
  onOpenNotulen,
  onPrint,
}: LaporanViewProps) {
  const [subMode, setSubMode] = useState<'laporan' | 'rtl'>('laporan');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | StatusVerifikasiLaporan>('Semua');
  const [filterRtlStatus, setFilterRtlStatus] = useState<'Semua' | StatusRTL>('Semua');
  const [editingRecord, setEditingRecord] = useState<LaporanRapatRecord | null>(() =>
    prefillFromNotulen ? createEmptyLaporan(prefillFromNotulen, profile) : null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lastSignal, setLastSignal] = useState(forceCreateSignal);

  if (forceCreateSignal !== lastSignal) {
    setLastSignal(forceCreateSignal);
    setSubMode('laporan');
    setEditingRecord(createEmptyLaporan(prefillFromNotulen, profile));
    if (prefillFromNotulen) onClearPrefill();
  }

  const filteredLaporan = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => (filterStatus === 'Semua' ? true : r.statusVerifikasi === filterStatus))
      .filter((r) => {
        if (!q) return true;
        return (
          r.nomorLaporan.toLowerCase().includes(q) ||
          r.judulLaporan.toLowerCase().includes(q) ||
          r.periode.toLowerCase().includes(q) ||
          r.penyusun.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.tanggalLaporan.localeCompare(a.tanggalLaporan));
  }, [records, searchQuery, filterStatus]);

  const activeLaporan = useMemo(() => {
    if (selectedId) {
      const found = records.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return filteredLaporan[0] ?? null;
  }, [records, selectedId, filteredLaporan]);

  const allRtl = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notulenRecords
      .flatMap((n) =>
        n.tindakLanjut.map((rtl) => ({
          ...rtl,
          notulenId: n.id,
          nomorNotulen: n.nomorNotulen,
          judulRapat: n.judulRapat,
          jenisRapat: n.jenisRapat,
        }))
      )
      .filter((item) => (filterRtlStatus === 'Semua' ? true : item.status === filterRtlStatus))
      .filter((item) => {
        if (!q) return true;
        return (
          item.uraian.toLowerCase().includes(q) ||
          item.penanggungJawab.toLowerCase().includes(q) ||
          item.unit.toLowerCase().includes(q) ||
          item.judulRapat.toLowerCase().includes(q)
        );
      });
  }, [notulenRecords, searchQuery, filterRtlStatus]);

  const rekapByJenis = useMemo(() => {
    return JENIS_RAPAT_LIST.map((jenis) => {
      const matchingNotulen = notulenRecords.filter((n) => n.jenisRapat === jenis);
      const totalPeserta = matchingNotulen.reduce((acc, n) => acc + n.jumlahPeserta, 0);
      const totalRtl = matchingNotulen.reduce((acc, n) => acc + n.tindakLanjut.length, 0);
      const rtlSelesai = matchingNotulen.reduce(
        (acc, n) => acc + n.tindakLanjut.filter((r) => r.status === 'Selesai').length,
        0
      );
      return {
        jenis,
        jumlahRapat: matchingNotulen.length,
        totalPeserta,
        totalRtl,
        rtlSelesai,
      };
    });
  }, [notulenRecords]);

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const saved: LaporanRapatRecord = {
      ...editingRecord,
      updatedAt: new Date().toISOString(),
    };
    onSave(saved);
    onSelectId(saved.id);
    setEditingRecord(null);
  };

  const linkedNotulen = activeLaporan?.notulenId
    ? notulenRecords.find((n) => n.id === activeLaporan.notulenId)
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Laporan Rapat & Tindak Lanjut · {profile.namaPuskesmas}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Penyusunan laporan resmi hasil rapat, verifikasi pimpinan, dan pemantauan RTL lintas unit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportLaporanCsv(filteredLaporan)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setSubMode('laporan');
              setEditingRecord(createEmptyLaporan(null, profile));
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Susun Laporan Baru
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubMode('laporan')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subMode === 'laporan'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dokumen Laporan ({records.length})
            </button>
            <button
              type="button"
              onClick={() => setSubMode('rtl')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subMode === 'rtl'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap & Pelacakan RTL
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                subMode === 'laporan'
                  ? 'Cari nomor, judul, periode laporan...'
                  : 'Cari uraian RTL, PJ, atau unit...'
              }
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
            />
          </div>
        </div>

        {subMode === 'laporan' ? (
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['Semua', 'Disetujui', 'Menunggu Verifikasi', 'Perlu Revisi'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterStatus === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['Semua', 'Belum Mulai', 'Dalam Proses', 'Selesai'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterRtlStatus(st)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterRtlStatus === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {subMode === 'rtl' ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Rekapitulasi Penyelenggaraan Rapat per Jenis
              </h2>
              <p className="text-xs text-slate-500">
                Dihitung otomatis dari data Notulen Rapat yang tersimpan
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Jenis Rapat</th>
                    <th className="px-5 py-3 text-right font-semibold">Jumlah Rapat</th>
                    <th className="px-5 py-3 text-right font-semibold">Total Kehadiran</th>
                    <th className="px-5 py-3 text-right font-semibold">RTL Selesai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rekapByJenis.map((row) => (
                    <tr key={row.jenis} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">{row.jenis}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                        {row.jumlahRapat}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                        {row.totalPeserta}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                        {row.rtlSelesai} / {row.totalRtl}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Pelacakan Rencana Tindak Lanjut (RTL) Lintas Rapat
              </h2>
            </div>
            {allRtl.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Tidak ada item RTL yang cocok dengan filter saat ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Uraian Tindak Lanjut</th>
                      <th className="px-5 py-3 font-semibold">Sumber Rapat</th>
                      <th className="px-5 py-3 font-semibold">Penanggung Jawab</th>
                      <th className="px-5 py-3 font-semibold">Target</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allRtl.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-medium text-slate-900">{item.uraian}</td>
                        <td className="px-5 py-3 text-xs">
                          <button
                            type="button"
                            onClick={() => onOpenNotulen(item.notulenId)}
                            className="font-mono text-teal-700 hover:underline"
                          >
                            {item.nomorNotulen}
                          </button>
                          <div className="text-slate-500">{item.jenisRapat}</div>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-700">
                          <div className="font-medium text-slate-900">
                            {item.penanggungJawab}
                          </div>
                          <div className="text-slate-500">{item.unit}</div>
                        </td>
                        <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          {formatTanggalIndonesia(item.targetTanggal)}
                        </td>
                        <td className="px-5 py-3">
                          <select
                            aria-label={`Ubah status ${item.uraian}`}
                            value={item.status}
                            onChange={(e) =>
                              onUpdateRtlStatus(
                                item.notulenId,
                                item.id,
                                e.target.value as StatusRTL
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none ${
                              item.status === 'Selesai'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : item.status === 'Dalam Proses'
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : 'border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            <option value="Belum Mulai">Belum Mulai</option>
                            <option value="Dalam Proses">Dalam Proses</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : filteredLaporan.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <ClipboardCheck className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Belum Ada Laporan Rapat
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Susun laporan resmi baru atau buat langsung dari dokumen Notulen Rapat.
          </p>
          <button
            type="button"
            onClick={() => setEditingRecord(createEmptyLaporan(null, profile))}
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
              Menampilkan {filteredLaporan.length} laporan rapat
            </div>
            <div className="divide-y divide-slate-100">
              {filteredLaporan.map((item) => {
                const isSelected = activeLaporan?.id === item.id;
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
                          item.statusVerifikasi === 'Disetujui'
                            ? 'text-emerald-700'
                            : item.statusVerifikasi === 'Perlu Revisi'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {item.statusVerifikasi}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">
                      {item.judulLaporan}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{item.periode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.jenisRapat}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalIndonesia(item.tanggalLaporan)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeLaporan && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">{activeLaporan.nomorLaporan}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeLaporan.periode}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        activeLaporan.statusVerifikasi === 'Disetujui'
                          ? 'text-emerald-700'
                          : activeLaporan.statusVerifikasi === 'Perlu Revisi'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {activeLaporan.statusVerifikasi}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                    {activeLaporan.judulLaporan}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPrint(activeLaporan.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRecord({ ...activeLaporan })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-b border-slate-100 pb-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">Jenis Rapat</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeLaporan.jenisRapat}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Tanggal Laporan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                    {formatTanggalIndonesia(activeLaporan.tanggalLaporan)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Penyusun</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{activeLaporan.penyusun}</dd>
                </div>
              </dl>

              {linkedNotulen && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-700 min-w-0">
                    <Link2 className="h-4 w-4 shrink-0 text-teal-700" />
                    <span className="truncate">
                      Sumber Notulen:{' '}
                      <strong className="font-mono">{linkedNotulen.nomorNotulen}</strong> —{' '}
                      {linkedNotulen.judulRapat}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenNotulen(linkedNotulen.id)}
                    className="font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                  >
                    Buka Notulen
                  </button>
                </div>
              )}

              <div className="mt-5 space-y-4 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Ringkasan Eksekutif</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeLaporan.ringkasanEksekutif || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    Capaian & Evaluasi Program
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeLaporan.capaianDanEvaluasi || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Kendala & Hambatan</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeLaporan.kendalaDanHambatan || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    Rekomendasi & Rencana Lanjutan
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeLaporan.rekomendasi || '-'}
                  </p>
                </div>

                {activeLaporan.catatanKepala && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <div className="text-xs font-semibold text-slate-700">
                      Catatan Verifikasi Kepala Puskesmas
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {activeLaporan.catatanKepala}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                {confirmDeleteId === activeLaporan.id ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-medium text-red-700">
                      Hapus laporan rapat ini?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(activeLaporan.id);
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
                    onClick={() => setConfirmDeleteId(activeLaporan.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Laporan
                  </button>
                )}

                {activeLaporan.statusVerifikasi !== 'Disetujui' && (
                  <button
                    type="button"
                    onClick={() =>
                      onSave({
                        ...activeLaporan,
                        statusVerifikasi: 'Disetujui',
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Tandai Disetujui Kepala Puskesmas
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h2 className="text-base font-bold text-slate-900">
                {records.some((r) => r.id === editingRecord.id)
                  ? 'Ubah Laporan Rapat'
                  : 'Susun Laporan Rapat Baru'}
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tautkan ke Notulen Rapat
                  </label>
                  <select
                    value={editingRecord.notulenId || ''}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        notulenId: e.target.value || undefined,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Laporan Mandiri (Tanpa Notulen)</option>
                    {notulenRecords.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.nomorNotulen} — {n.judulRapat.slice(0, 42)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Judul Laporan Rapat
                </label>
                <input
                  required
                  type="text"
                  value={editingRecord.judulLaporan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, judulLaporan: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Periode</label>
                  <input
                    required
                    type="text"
                    value={editingRecord.periode}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, periode: e.target.value })
                    }
                    placeholder="Contoh: Desember 2026"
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
                    Jenis Rapat
                  </label>
                  <select
                    value={editingRecord.jenisRapat}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        jenisRapat: e.target.value as JenisRapat,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {JENIS_RAPAT_LIST.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Penyusun</label>
                  <input
                    required
                    type="text"
                    value={editingRecord.penyusun}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, penyusun: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Status Verifikasi
                  </label>
                  <select
                    value={editingRecord.statusVerifikasi}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        statusVerifikasi: e.target.value as StatusVerifikasiLaporan,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Perlu Revisi">Perlu Revisi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Ringkasan Eksekutif
                </label>
                <textarea
                  required
                  rows={3}
                  value={editingRecord.ringkasanEksekutif}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, ringkasanEksekutif: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Capaian & Evaluasi Program
                </label>
                <textarea
                  rows={3}
                  value={editingRecord.capaianDanEvaluasi}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, capaianDanEvaluasi: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Kendala & Hambatan
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.kendalaDanHambatan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, kendalaDanHambatan: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Rekomendasi & Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.rekomendasi}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, rekomendasi: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan Kepala Puskesmas (Opsional)
                </label>
                <input
                  type="text"
                  value={editingRecord.catatanKepala || ''}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, catatanKepala: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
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
                  Simpan Laporan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
