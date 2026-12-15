import { useMemo, useState } from 'react';
import {
  Download,
  FilePlus2,
  Link2,
  Mail,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  JenisSurat,
  KategoriSurat,
  NotulenRecord,
  SifatSurat,
  StatusSurat,
  SuratRecord,
  UnitPuskesmas,
} from '../types/archive';
import { exportSuratCsv } from '../utils/exportUtils';
import { formatTanggalIndonesia, generateId } from '../utils/storage';

const JENIS_SURAT_LIST: JenisSurat[] = [
  'Undangan Rapat',
  'Surat Tugas',
  'Surat Edaran',
  'Laporan Resmi',
  'Nota Dinas',
  'Keputusan Kepala',
];

const UNIT_LIST: UnitPuskesmas[] = [
  'Tata Usaha',
  'UKM Esensial',
  'UKM Pengembangan',
  'UKP & Laboratorium',
  'Mutu & Akreditasi',
  'Keuangan & Aset',
];

interface SuratViewProps {
  namaPuskesmas: string;
  records: SuratRecord[];
  notulenRecords: NotulenRecord[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  forceCreateSignal: number;
  onSave: (record: SuratRecord) => void;
  onDelete: (id: string) => void;
  onCreateNotulenFromSurat: (surat: SuratRecord) => void;
  onOpenNotulen: (notulenId: string) => void;
  onPrint: (id: string) => void;
}

function createEmptySurat(): SuratRecord {
  const today = new Date().toISOString().slice(0, 10);
  const seq = String(Math.floor(Math.random() * 400) + 450);
  return {
    id: generateId('srt'),
    kategori: 'Surat Masuk',
    nomorSurat: `440/${seq}/PKM-KBA/XII/2026`,
    tanggalSurat: today,
    tanggalCatat: today,
    pengirimAtauTujuan: '',
    perihal: '',
    jenisSurat: 'Undangan Rapat',
    sifat: 'Biasa',
    unitTerkait: 'Tata Usaha',
    status: 'Baru',
    lokasiArsip: 'Ordner SM-12 / Rak TU-1',
    disposisi: '',
    ringkasan: '',
    updatedAt: new Date().toISOString(),
  };
}

export function SuratView({
  namaPuskesmas,
  records,
  notulenRecords,
  selectedId,
  onSelectId,
  forceCreateSignal,
  onSave,
  onDelete,
  onCreateNotulenFromSurat,
  onOpenNotulen,
  onPrint,
}: SuratViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKategori, setFilterKategori] = useState<'Semua' | KategoriSurat>('Semua');
  const [filterSifat, setFilterSifat] = useState<'Semua' | SifatSurat>('Semua');
  const [editingRecord, setEditingRecord] = useState<SuratRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lastSignal, setLastSignal] = useState(forceCreateSignal);

  if (forceCreateSignal !== lastSignal) {
    setLastSignal(forceCreateSignal);
    setEditingRecord(createEmptySurat());
  }

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => (filterKategori === 'Semua' ? true : r.kategori === filterKategori))
      .filter((r) => (filterSifat === 'Semua' ? true : r.sifat === filterSifat))
      .filter((r) => {
        if (!q) return true;
        return (
          r.nomorSurat.toLowerCase().includes(q) ||
          r.perihal.toLowerCase().includes(q) ||
          r.pengirimAtauTujuan.toLowerCase().includes(q) ||
          r.lokasiArsip.toLowerCase().includes(q) ||
          r.disposisi.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.tanggalSurat.localeCompare(a.tanggalSurat));
  }, [records, searchQuery, filterKategori, filterSifat]);

  const activeRecord = useMemo(() => {
    if (selectedId) {
      const found = records.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return filteredRecords[0] ?? null;
  }, [records, selectedId, filteredRecords]);

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const saved: SuratRecord = {
      ...editingRecord,
      updatedAt: new Date().toISOString(),
    };
    onSave(saved);
    onSelectId(saved.id);
    setEditingRecord(null);
  };

  const linkedNotulen = activeRecord?.linkedNotulenId
    ? notulenRecords.find((n) => n.id === activeRecord.linkedNotulenId)
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Arsip Surat · {namaPuskesmas}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Registrasi surat masuk, surat keluar, lembar disposisi, lokasi ordner, dan tautan rapat.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSuratCsv(filteredRecords)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => setEditingRecord(createEmptySurat())}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Catat Surat Baru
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
            placeholder="Cari nomor surat, perihal, pengirim/tujuan, atau ordner..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['Semua', 'Surat Masuk', 'Surat Keluar'] as const).map((kat) => (
              <button
                key={kat}
                type="button"
                onClick={() => setFilterKategori(kat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterKategori === kat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {kat}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter sifat surat"
            value={filterSifat}
            onChange={(e) => setFilterSifat(e.target.value as 'Semua' | SifatSurat)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
          >
            <option value="Semua">Semua Sifat</option>
            <option value="Biasa">Biasa</option>
            <option value="Penting">Penting</option>
            <option value="Segera">Segera</option>
            <option value="Rahasia">Rahasia</option>
          </select>
        </div>
      </div>

      {filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <Mail className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Belum Ada Arsip Surat yang Cocok
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Sesuaikan pencarian atau catat surat masuk/keluar baru ke buku agenda.
          </p>
          <button
            type="button"
            onClick={() => setEditingRecord(createEmptySurat())}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Catat Surat Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-500 tabular-nums">
              Menampilkan {filteredRecords.length} dokumen surat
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
                        {item.nomorSurat}
                      </span>
                      <span
                        className={`font-semibold ${
                          item.sifat === 'Segera'
                            ? 'text-red-700'
                            : item.sifat === 'Penting'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {item.kategori} · {item.sifat}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">
                      {item.perihal}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="truncate max-w-48">{item.pengirimAtauTujuan}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalIndonesia(item.tanggalSurat)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.status}</span>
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
                    <span className="font-mono tabular-nums">{activeRecord.nomorSurat}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.kategori}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        activeRecord.sifat === 'Segera'
                          ? 'text-red-700'
                          : activeRecord.sifat === 'Penting'
                          ? 'text-amber-700'
                          : 'text-slate-700'
                      }`}
                    >
                      Sifat: {activeRecord.sifat}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                    {activeRecord.perihal}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPrint(activeRecord.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Kartu Kendali
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRecord({ ...activeRecord })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                  {!linkedNotulen && (
                    <button
                      type="button"
                      onClick={() => onCreateNotulenFromSurat(activeRecord)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Buat Notulen
                    </button>
                  )}
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-b border-slate-100 pb-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">
                    {activeRecord.kategori === 'Surat Masuk'
                      ? 'Pengirim / Instansi Asal'
                      : 'Tujuan Surat'}
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.pengirimAtauTujuan}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Jenis & Unit Terkait</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.jenisSurat} · {activeRecord.unitTerkait}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Tanggal Surat / Tanggal Catat</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                    {formatTanggalIndonesia(activeRecord.tanggalSurat)} · Dicatat{' '}
                    {formatTanggalIndonesia(activeRecord.tanggalCatat)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Status & Lokasi Arsip Fisik</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.status} ·{' '}
                    <span className="font-mono text-xs text-slate-700">
                      {activeRecord.lokasiArsip}
                    </span>
                  </dd>
                </div>
              </dl>

              {linkedNotulen && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-700 min-w-0">
                    <Link2 className="h-4 w-4 shrink-0 text-teal-700" />
                    <span className="truncate">
                      Notulen Terkait:{' '}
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
                  <h3 className="text-xs font-semibold text-slate-500">Ringkasan Isi Surat</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.ringkasan || '-'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    Catatan Disposisi / Tindak Lanjut
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-800">
                    {activeRecord.disposisi || 'Belum ada catatan disposisi.'}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                {confirmDeleteId === activeRecord.id ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-medium text-red-700">
                      Hapus arsip surat ini?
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
                    Hapus Surat
                  </button>
                )}

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Ubah Status:</span>
                  <select
                    aria-label="Ubah status surat"
                    value={activeRecord.status}
                    onChange={(e) =>
                      onSave({
                        ...activeRecord,
                        status: e.target.value as StatusSurat,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="Baru">Baru</option>
                    <option value="Didisposisikan">Didisposisikan</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Diarsipkan">Diarsipkan</option>
                  </select>
                </div>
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
                  ? 'Ubah Arsip Surat'
                  : 'Catat Arsip Surat Baru'}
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
                    Kategori Agenda
                  </label>
                  <select
                    value={editingRecord.kategori}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        kategori: e.target.value as KategoriSurat,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Surat Masuk">Surat Masuk</option>
                    <option value="Surat Keluar">Surat Keluar</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor Surat
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.nomorSurat}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, nomorSurat: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Perihal Surat</label>
                <input
                  required
                  type="text"
                  value={editingRecord.perihal}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, perihal: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {editingRecord.kategori === 'Surat Masuk'
                    ? 'Pengirim / Instansi Asal'
                    : 'Tujuan / Penerima Surat'}
                </label>
                <input
                  required
                  type="text"
                  value={editingRecord.pengirimAtauTujuan}
                  onChange={(e) =>
                    setEditingRecord({
                      ...editingRecord,
                      pengirimAtauTujuan: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Catat
                  </label>
                  <input
                    required
                    type="date"
                    value={editingRecord.tanggalCatat}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, tanggalCatat: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Jenis Dokumen
                  </label>
                  <select
                    value={editingRecord.jenisSurat}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        jenisSurat: e.target.value as JenisSurat,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {JENIS_SURAT_LIST.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Sifat Surat</label>
                  <select
                    value={editingRecord.sifat}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        sifat: e.target.value as SifatSurat,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Biasa">Biasa</option>
                    <option value="Penting">Penting</option>
                    <option value="Segera">Segera</option>
                    <option value="Rahasia">Rahasia</option>
                  </select>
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
                        status: e.target.value as StatusSurat,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Baru">Baru</option>
                    <option value="Didisposisikan">Didisposisikan</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Diarsipkan">Diarsipkan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Lokasi Ordner / Rak Arsip
                  </label>
                  <input
                    required
                    type="text"
                    value={editingRecord.lokasiArsip}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, lokasiArsip: e.target.value })
                    }
                    placeholder="Contoh: Ordner SM-12 / Rak TU-1"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tautan Notulen Rapat (Opsional)
                  </label>
                  <select
                    value={editingRecord.linkedNotulenId || ''}
                    onChange={(e) =>
                      setEditingRecord({
                        ...editingRecord,
                        linkedNotulenId: e.target.value || undefined,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Tidak ditautkan</option>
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
                  Ringkasan Isi Surat
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.ringkasan}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, ringkasan: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan Disposisi / Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.disposisi}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, disposisi: e.target.value })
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
                  Simpan Surat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
