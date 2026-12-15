import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPlus,
  Download,
  FileText,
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
  NotulenRecord,
  PuskesmasProfile,
  StatusNotulen,
  StatusRTL,
  SuratRecord,
  TindakLanjutItem,
  UnitPuskesmas,
} from '../types/archive';
import { exportNotulenCsv } from '../utils/exportUtils';
import { formatTanggalIndonesia, generateId } from '../utils/storage';

const JENIS_RAPAT_LIST: JenisRapat[] = [
  'Lokakarya Mini Bulanan',
  'Lokakarya Mini Lintas Sektor',
  'Rapat Tinjauan Manajemen & Mutu',
  'Rapat Internal UKP/UKM',
  'Rapat Koordinasi Tata Usaha',
];

const UNIT_LIST: UnitPuskesmas[] = [
  'Tata Usaha',
  'UKM Esensial',
  'UKM Pengembangan',
  'UKP & Laboratorium',
  'Mutu & Akreditasi',
  'Keuangan & Aset',
];

interface NotulenViewProps {
  profile: PuskesmasProfile;
  records: NotulenRecord[];
  suratRecords: SuratRecord[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  prefillFromSurat: SuratRecord | null;
  onClearPrefill: () => void;
  forceCreateSignal: number;
  onSave: (record: NotulenRecord) => void;
  onDelete: (id: string) => void;
  onCreateLaporanFromNotulen: (notulen: NotulenRecord) => void;
  onOpenSurat: (suratId: string) => void;
  onPrint: (id: string) => void;
}

function createEmptyNotulen(
  fromSurat: SuratRecord | null | undefined,
  profile: PuskesmasProfile
): NotulenRecord {
  const today = new Date().toISOString().slice(0, 10);
  const seq = String(Math.floor(Math.random() * 90) + 10);
  const kepala = profile.pejabat[0];
  const tu = profile.pejabat[1];
  const defaultPimpinan = kepala ? `${kepala.nama} (${kepala.jabatan})` : 'Kepala Puskesmas';
  const defaultNotulis = tu ? tu.nama : 'Kasubbag Tata Usaha';
  return {
    id: generateId('not'),
    nomorNotulen: `NOT/0${seq}/PKM-KBA/XII/2026`,
    judulRapat: fromSurat ? fromSurat.perihal.replace(/^Undangan\s+/i, '') : '',
    jenisRapat: 'Lokakarya Mini Bulanan',
    tanggal: today,
    waktuMulai: '09:00',
    waktuSelesai: '11:00',
    tempat: `Aula Pertemuan ${profile.namaPuskesmas}`,
    pimpinanRapat: defaultPimpinan,
    notulis: defaultNotulis,
    jumlahPeserta: 15,
    daftarPeserta: ['Kepala Puskesmas', 'Kasubbag Tata Usaha', 'Koordinator Program'],
    agenda: fromSurat ? `Tindak lanjut ${fromSurat.perihal}` : '',
    pembahasan: '',
    keputusan: '',
    tindakLanjut: [],
    status: 'Draf',
    linkedSuratId: fromSurat?.id,
    updatedAt: new Date().toISOString(),
  };
}

export function NotulenView({
  profile,
  records,
  suratRecords,
  selectedId,
  onSelectId,
  prefillFromSurat,
  onClearPrefill,
  forceCreateSignal,
  onSave,
  onDelete,
  onCreateLaporanFromNotulen,
  onOpenSurat,
  onPrint,
}: NotulenViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | StatusNotulen>('Semua');
  const [filterJenis, setFilterJenis] = useState<'Semua' | JenisRapat>('Semua');
  const [editingRecord, setEditingRecord] = useState<NotulenRecord | null>(() =>
    prefillFromSurat ? createEmptyNotulen(prefillFromSurat, profile) : null
  );
  const [pesertaText, setPesertaText] = useState<string>(() =>
    prefillFromSurat
      ? 'Kepala Puskesmas, Kasubbag Tata Usaha, Koordinator Program'
      : ''
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lastSignal, setLastSignal] = useState(forceCreateSignal);

  if (forceCreateSignal !== lastSignal) {
    setLastSignal(forceCreateSignal);
    const fresh = createEmptyNotulen(prefillFromSurat, profile);
    setEditingRecord(fresh);
    setPesertaText(fresh.daftarPeserta.join(', '));
    if (prefillFromSurat) onClearPrefill();
  }

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => (filterStatus === 'Semua' ? true : r.status === filterStatus))
      .filter((r) => (filterJenis === 'Semua' ? true : r.jenisRapat === filterJenis))
      .filter((r) => {
        if (!q) return true;
        return (
          r.nomorNotulen.toLowerCase().includes(q) ||
          r.judulRapat.toLowerCase().includes(q) ||
          r.pimpinanRapat.toLowerCase().includes(q) ||
          r.notulis.toLowerCase().includes(q) ||
          r.pembahasan.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [records, searchQuery, filterStatus, filterJenis]);

  const activeRecord = useMemo(() => {
    if (selectedId) {
      const found = records.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return filteredRecords[0] ?? null;
  }, [records, selectedId, filteredRecords]);

  const startCreate = (fromSurat?: SuratRecord | null) => {
    const draft = createEmptyNotulen(fromSurat, profile);
    setEditingRecord(draft);
    setPesertaText(draft.daftarPeserta.join(', '));
    if (fromSurat) onClearPrefill();
  };

  const startEdit = (record: NotulenRecord) => {
    setEditingRecord({
      ...record,
      tindakLanjut: record.tindakLanjut.map((t) => ({ ...t })),
    });
    setPesertaText(record.daftarPeserta.join(', '));
  };

  const handleAddRtlRow = () => {
    if (!editingRecord) return;
    const newItem: TindakLanjutItem = {
      id: generateId('rtl'),
      uraian: '',
      penanggungJawab: '',
      unit: 'Tata Usaha',
      targetTanggal: editingRecord.tanggal,
      status: 'Belum Mulai',
    };
    setEditingRecord({
      ...editingRecord,
      tindakLanjut: [...editingRecord.tindakLanjut, newItem],
    });
  };

  const handleUpdateRtlRow = (
    idx: number,
    patch: Partial<TindakLanjutItem>
  ) => {
    if (!editingRecord) return;
    const next = editingRecord.tindakLanjut.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    setEditingRecord({ ...editingRecord, tindakLanjut: next });
  };

  const handleRemoveRtlRow = (idx: number) => {
    if (!editingRecord) return;
    setEditingRecord({
      ...editingRecord,
      tindakLanjut: editingRecord.tindakLanjut.filter((_, i) => i !== idx),
    });
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const cleanedPeserta = pesertaText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedRtl = editingRecord.tindakLanjut.filter(
      (r) => r.uraian.trim().length > 0
    );
    const saved: NotulenRecord = {
      ...editingRecord,
      daftarPeserta: cleanedPeserta,
      tindakLanjut: cleanedRtl,
      updatedAt: new Date().toISOString(),
    };
    onSave(saved);
    onSelectId(saved.id);
    setEditingRecord(null);
  };

  const linkedSurat = activeRecord?.linkedSuratId
    ? suratRecords.find((s) => s.id === activeRecord.linkedSuratId)
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Notulen Rapat · {profile.namaPuskesmas}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pencatatan berita acara, daftar hadir, keputusan rapat, dan rencana tindak lanjut unit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportNotulenCsv(filteredRecords)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => startCreate(null)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Notulen Baru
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
            placeholder="Cari nomor notulen, judul rapat, pimpinan, atau notulis..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['Semua', 'Disahkan', 'Draf'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterStatus === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter jenis rapat"
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value as 'Semua' | JenisRapat)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
          >
            <option value="Semua">Semua Jenis Rapat</option>
            {JENIS_RAPAT_LIST.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Belum Ada Notulen yang Cocok
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Ubah kata kunci pencarian atau catat notulen rapat baru untuk Puskesmas Kebonagung.
          </p>
          <button
            type="button"
            onClick={() => startCreate(null)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Buat Notulen Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-500 tabular-nums">
              Menampilkan {filteredRecords.length} notulen rapat
            </div>
            <div className="divide-y divide-slate-100">
              {filteredRecords.map((item) => {
                const isSelected = activeRecord?.id === item.id;
                const selesaiCount = item.tindakLanjut.filter(
                  (t) => t.status === 'Selesai'
                ).length;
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
                        {item.nomorNotulen}
                      </span>
                      <span
                        className={`font-semibold ${
                          item.status === 'Disahkan' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">
                      {item.judulRapat}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{item.jenisRapat}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTanggalIndonesia(item.tanggal)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        RTL {selesaiCount}/{item.tindakLanjut.length}
                      </span>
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
                    <span className="font-mono tabular-nums">{activeRecord.nomorNotulen}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.jenisRapat}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        activeRecord.status === 'Disahkan'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {activeRecord.status}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                    {activeRecord.judulRapat}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPrint(activeRecord.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(activeRecord)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateLaporanFromNotulen(activeRecord)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    <ClipboardPlus className="h-3.5 w-3.5" />
                    Susun Laporan
                  </button>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-b border-slate-100 pb-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Tanggal & Waktu</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                    {formatTanggalIndonesia(activeRecord.tanggal)} ({activeRecord.waktuMulai} –{' '}
                    {activeRecord.waktuSelesai} WIB)
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Tempat Pelaksanaan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{activeRecord.tempat}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Pimpinan Rapat</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.pimpinanRapat}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Notulis & Kehadiran</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                    {activeRecord.notulis} · {activeRecord.jumlahPeserta} peserta
                  </dd>
                </div>
              </dl>

              {linkedSurat && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-700 min-w-0">
                    <Link2 className="h-4 w-4 shrink-0 text-teal-700" />
                    <span className="truncate">
                      Tautan Arsip Surat: <strong className="font-mono">{linkedSurat.nomorSurat}</strong> —{' '}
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

              <div className="mt-5 space-y-5 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Susunan Agenda</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.agenda || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Pokok Pembahasan</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.pembahasan || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Keputusan & Kesepakatan</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.keputusan || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    Unsur Peserta ({activeRecord.daftarPeserta.length})
                  </h3>
                  <p className="mt-1.5 text-slate-700">
                    {activeRecord.daftarPeserta.join(' · ') || '-'}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-500">
                      Rencana Tindak Lanjut ({activeRecord.tindakLanjut.length})
                    </h3>
                  </div>
                  {activeRecord.tindakLanjut.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Belum ada butir rencana tindak lanjut pada notulen ini.
                    </p>
                  ) : (
                    <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Uraian Kegiatan</th>
                            <th className="px-3 py-2 font-semibold">Penanggung Jawab</th>
                            <th className="px-3 py-2 font-semibold">Target</th>
                            <th className="px-3 py-2 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeRecord.tindakLanjut.map((rtl) => (
                            <tr key={rtl.id}>
                              <td className="px-3 py-2.5 text-slate-900">{rtl.uraian}</td>
                              <td className="px-3 py-2.5 text-slate-600">
                                <div>{rtl.penanggungJawab}</div>
                                <div className="text-slate-400">{rtl.unit}</div>
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                                {formatTanggalIndonesia(rtl.targetTanggal)}
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <span
                                  className={`font-semibold ${
                                    rtl.status === 'Selesai'
                                      ? 'text-emerald-700'
                                      : rtl.status === 'Dalam Proses'
                                      ? 'text-amber-700'
                                      : 'text-slate-600'
                                  }`}
                                >
                                  {rtl.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
                {confirmDeleteId === activeRecord.id ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-medium text-red-700">
                      Hapus notulen ini secara permanen?
                    </span>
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
                    Hapus Notulen
                  </button>
                )}

                {activeRecord.status === 'Draf' && (
                  <button
                    type="button"
                    onClick={() =>
                      onSave({
                        ...activeRecord,
                        status: 'Disahkan',
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Sahkan Notulen
                  </button>
                )}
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
                  ? 'Ubah Notulen Rapat'
                  : 'Tambah Notulen Rapat Baru'}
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
                    Nomor Notulen
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.nomorNotulen}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, nomorNotulen: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-700 focus:outline-none"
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

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Judul / Nama Rapat
                </label>
                <input
                  required
                  type="text"
                  value={editingRecord.judulRapat}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, judulRapat: e.target.value })
                  }
                  placeholder="Contoh: Lokakarya Mini Bulanan Evaluasi Kinerja Program"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tanggal</label>
                  <input
                    required
                    type="date"
                    value={editingRecord.tanggal}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tanggal: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Waktu Mulai
                  </label>
                  <input
                    required
                    type="time"
                    value={editingRecord.waktuMulai}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, waktuMulai: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Waktu Selesai
                  </label>
                  <input
                    required
                    type="time"
                    value={editingRecord.waktuSelesai}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, waktuSelesai: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tempat</label>
                  <input
                    required
                    type="text"
                    value={editingRecord.tempat}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tempat: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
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
                        {s.nomorSurat} — {s.perihal.slice(0, 48)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pimpinan Rapat
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.pimpinanRapat}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, pimpinanRapat: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Notulis</label>
                  <input
                    required
                    type="text"
                    value={editingRecord.notulis}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, notulis: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Jml. Hadir
                    </label>
                    <input
                      required
                      type="number"
                      min={1}
                      value={editingRecord.jumlahPeserta}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          jumlahPeserta: Number(e.target.value) || 1,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Status</label>
                    <select
                      value={editingRecord.status}
                      onChange={(e) =>
                        setEditingRecord({
                          ...editingRecord,
                          status: e.target.value as StatusNotulen,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Draf">Draf</option>
                      <option value="Disahkan">Disahkan</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Unsur Peserta (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={pesertaText}
                  onChange={(e) => setPesertaText(e.target.value)}
                  placeholder="Kepala Puskesmas, PJ UKM, Bidan Desa, Tim Mutu"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Susunan Agenda</label>
                <textarea
                  rows={2}
                  value={editingRecord.agenda}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, agenda: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pokok Pembahasan
                </label>
                <textarea
                  required
                  rows={3}
                  value={editingRecord.pembahasan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, pembahasan: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Keputusan & Kesepakatan
                </label>
                <textarea
                  required
                  rows={3}
                  value={editingRecord.keputusan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, keputusan: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Rencana Tindak Lanjut (RTL)
                  </span>
                  <button
                    type="button"
                    onClick={handleAddRtlRow}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah RTL
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {editingRecord.tindakLanjut.map((rtl, idx) => (
                    <div
                      key={rtl.id}
                      className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        value={rtl.uraian}
                        onChange={(e) => handleUpdateRtlRow(idx, { uraian: e.target.value })}
                        placeholder="Uraian tindak lanjut..."
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-5"
                      />
                      <input
                        type="text"
                        value={rtl.penanggungJawab}
                        onChange={(e) =>
                          handleUpdateRtlRow(idx, { penanggungJawab: e.target.value })
                        }
                        placeholder="Penanggung jawab"
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                      />
                      <select
                        value={rtl.unit}
                        onChange={(e) =>
                          handleUpdateRtlRow(idx, { unit: e.target.value as UnitPuskesmas })
                        }
                        className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs sm:col-span-2"
                      >
                        {UNIT_LIST.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={rtl.targetTanggal}
                        onChange={(e) =>
                          handleUpdateRtlRow(idx, { targetTanggal: e.target.value })
                        }
                        className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs sm:col-span-2"
                      />
                      <div className="flex items-center justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => handleRemoveRtlRow(idx)}
                          className="rounded p-1 text-slate-400 hover:text-red-700"
                          aria-label="Hapus baris RTL"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="sm:col-span-12 flex items-center gap-2 text-xs text-slate-600">
                        <span>Status:</span>
                        <select
                          value={rtl.status}
                          onChange={(e) =>
                            handleUpdateRtlRow(idx, { status: e.target.value as StatusRTL })
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="Belum Mulai">Belum Mulai</option>
                          <option value="Dalam Proses">Dalam Proses</option>
                          <option value="Selesai">Selesai</option>
                        </select>
                      </div>
                    </div>
                  ))}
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
                  Simpan Notulen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
