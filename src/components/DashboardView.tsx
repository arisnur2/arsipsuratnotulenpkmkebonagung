import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Mail,
  Plus,
} from 'lucide-react';
import {
  LaporanKegiatanRecord,
  LaporanRapatRecord,
  ModuleTab,
  NotulenRecord,
  StatusRTL,
  SuratRecord,
  SuratTugasRecord,
} from '../types/archive';
import { formatTanggalIndonesia } from '../utils/storage';

interface DashboardViewProps {
  namaPuskesmas: string;
  notulen: NotulenRecord[];
  laporan: LaporanRapatRecord[];
  surat: SuratRecord[];
  suratTugas: SuratTugasRecord[];
  laporanKegiatan: LaporanKegiatanRecord[];
  onNavigate: (tab: ModuleTab) => void;
  onCreateNew: (tab: Exclude<ModuleTab, 'dashboard' | 'profil'>) => void;
  onOpenNotulenDetail: (id: string) => void;
  onOpenLaporanDetail: (id: string) => void;
  onOpenSuratDetail: (id: string) => void;
  onUpdateRtlStatus: (notulenId: string, rtlId: string, status: StatusRTL) => void;
}

export function DashboardView({
  namaPuskesmas,
  notulen,
  laporan,
  surat,
  suratTugas,
  laporanKegiatan,
  onNavigate,
  onCreateNew,
  onOpenNotulenDetail,
  onOpenLaporanDetail,
  onOpenSuratDetail,
  onUpdateRtlStatus,
}: DashboardViewProps) {
  const allRtl = notulen.flatMap((n) =>
    n.tindakLanjut.map((rtl) => ({
      ...rtl,
      notulenId: n.id,
      judulRapat: n.judulRapat,
      nomorNotulen: n.nomorNotulen,
    }))
  );

  const rtlSelesai = allRtl.filter((r) => r.status === 'Selesai').length;
  const rtlAktif = allRtl.filter((r) => r.status !== 'Selesai');
  const persenRtl = allRtl.length > 0 ? Math.round((rtlSelesai / allRtl.length) * 100) : 0;

  const suratMasukCount = surat.filter((s) => s.kategori === 'Surat Masuk').length;
  const suratKeluarCount = surat.filter((s) => s.kategori === 'Surat Keluar').length;
  const notulenDisahkan = notulen.filter((n) => n.status === 'Disahkan').length;
  const laporanDisetujui = laporan.filter((l) => l.statusVerifikasi === 'Disetujui').length;

  const recentSurat = [...surat]
    .sort((a, b) => b.tanggalSurat.localeCompare(a.tanggalSurat))
    .slice(0, 4);

  const recentLaporan = [...laporan]
    .sort((a, b) => b.tanggalLaporan.localeCompare(a.tanggalLaporan))
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sistem Terpadu Arsip Surat dan Notulen
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Pusat administrasi {namaPuskesmas} yang menyatukan pengelolaan surat undangan,
            notulen rapat, hingga laporan evaluasi dan pelacakan rencana tindak lanjut.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onCreateNew('surat')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Catat Surat
          </button>
          <button
            type="button"
            onClick={() => onCreateNew('notulen')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Notulen
          </button>
          <button
            type="button"
            onClick={() => onCreateNew('laporan')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Susun Laporan
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('notulen')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-teal-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Notulen Rapat</span>
            <FileText className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {notulen.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {notulenDisahkan} disahkan · {notulen.length - notulenDisahkan} draf
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('laporan')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-teal-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Laporan Rapat</span>
            <ClipboardCheck className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {laporan.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {laporanDisetujui} disetujui · {laporan.length - laporanDisetujui} proses
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('surat')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-teal-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Arsip Surat</span>
            <Mail className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {surat.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {suratMasukCount} masuk · {suratKeluarCount} keluar
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('laporan')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-teal-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Penyelesaian RTL</span>
            <CheckCircle2 className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {persenRtl}%
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {rtlSelesai} dari {allRtl.length} tindak lanjut selesai
          </div>
        </button>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
          <h2 className="text-sm font-semibold text-slate-900">
            Alur Kerja Terintegrasi 5 Modul
          </h2>
          <span className="text-xs text-slate-500">
            Setiap dokumen dapat ditautkan langsung antar bagian
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-4">
            <div>
              <div className="text-xs font-semibold text-teal-700">01. Arsip Surat</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Catat surat masuk, surat keluar, dan undangan rapat lengkap dengan disposisi serta nomor ordner.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('surat')}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-teal-700"
              >
                Buka Arsip Surat
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-4">
            <div>
              <div className="text-xs font-semibold text-teal-700">02. Notulen Rapat</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Buat notulen langsung dari surat undangan, catat pembahasan, keputusan, dan daftar RTL unit.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('notulen')}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-teal-700"
              >
                Buka Notulen Rapat
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-4">
            <div>
              <div className="text-xs font-semibold text-teal-700">03. Laporan Rapat</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Kompilasi laporan resmi dari notulen, pantau progres RTL lintas unit, dan cetak lembar pengesahan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-teal-700"
              >
                Buka Laporan Rapat
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-4">
            <div>
              <div className="text-xs font-semibold text-teal-700">
                04. Surat Tugas · <span className="font-mono tabular-nums">{suratTugas.length}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Terbitkan surat perintah tugas dinas luar beserta daftar pegawai dan cetak format resmi SPT.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('surat_tugas')}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-teal-700"
              >
                Buka Surat Tugas
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-4 md:col-span-2">
            <div>
              <div className="text-xs font-semibold text-teal-700">
                05. Laporan Kegiatan · <span className="font-mono tabular-nums">{laporanKegiatan.length}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Susun laporan hasil kegiatan lapangan langsung dari Surat Tugas beserta sasaran peserta, capaian, dan kendala tindak lanjut.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('kegiatan')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-teal-700"
                >
                  Buka Laporan Kegiatan
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onCreateNew('surat_tugas')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Buat Surat Tugas Baru
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Rencana Tindak Lanjut (RTL) Aktif
              </h2>
              <p className="text-xs text-slate-500">
                Dikumpulkan otomatis dari seluruh Notulen Rapat
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Lihat Semua
            </button>
          </div>

          {rtlAktif.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-teal-700" />
              <p className="mt-2 text-sm font-medium text-slate-900">
                Semua Rencana Tindak Lanjut Telah Selesai
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Tambahkan butir RTL baru pada modul Notulen Rapat bila ada tugas lanjutan.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {rtlAktif.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenNotulenDetail(item.notulenId)}
                      className="text-left text-sm font-medium text-slate-900 hover:text-teal-700"
                    >
                      {item.uraian}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{item.penanggungJawab}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.unit}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Target {formatTanggalIndonesia(item.targetTanggal)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <select
                      aria-label={`Ubah status ${item.uraian}`}
                      value={item.status}
                      onChange={(e) =>
                        onUpdateRtlStatus(item.notulenId, item.id, e.target.value as StatusRTL)
                      }
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none transition-colors ${
                        item.status === 'Dalam Proses'
                          ? 'border-amber-300 bg-amber-50 text-amber-800'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <option value="Belum Mulai">Belum Mulai</option>
                      <option value="Dalam Proses">Dalam Proses</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Arsip Surat Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigate('surat')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                Semua Surat
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {recentSurat.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenSuratDetail(item.id)}
                  className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500 tabular-nums">{item.nomorSurat}</span>
                    <span
                      className={`font-medium ${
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
                  <div className="mt-1 line-clamp-1 text-sm font-medium text-slate-900">
                    {item.perihal}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <span className="truncate">{item.pengirimAtauTujuan}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 tabular-nums">
                      {formatTanggalIndonesia(item.tanggalSurat)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Laporan Rapat Terkini</h2>
              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                Semua Laporan
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {recentLaporan.map((lap) => (
                <button
                  key={lap.id}
                  type="button"
                  onClick={() => onOpenLaporanDetail(lap.id)}
                  className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500 tabular-nums">{lap.nomorLaporan}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        lap.statusVerifikasi === 'Disetujui'
                          ? 'text-emerald-700'
                          : lap.statusVerifikasi === 'Perlu Revisi'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {lap.statusVerifikasi}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-1 text-sm font-medium text-slate-900">
                    {lap.judulLaporan}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {lap.periode} · {lap.penyusun}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
