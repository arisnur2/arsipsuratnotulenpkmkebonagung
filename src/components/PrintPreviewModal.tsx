import { Printer, X } from 'lucide-react';
import {
  LaporanRapatRecord,
  NotulenRecord,
  PrintDocumentPayload,
  SuratRecord,
} from '../types/archive';
import { formatTanggalIndonesia } from '../utils/storage';
import { PuskesmasEmblem } from './PuskesmasEmblem';

interface PrintPreviewModalProps {
  payload: PrintDocumentPayload | null;
  notulenRecords: NotulenRecord[];
  laporanRecords: LaporanRapatRecord[];
  suratRecords: SuratRecord[];
  onClose: () => void;
}

export function PrintPreviewModal({
  payload,
  notulenRecords,
  laporanRecords,
  suratRecords,
  onClose,
}: PrintPreviewModalProps) {
  if (!payload) return null;

  const notulen =
    payload.type === 'notulen'
      ? notulenRecords.find((n) => n.id === payload.id)
      : undefined;
  const laporan =
    payload.type === 'laporan'
      ? laporanRecords.find((l) => l.id === payload.id)
      : undefined;
  const surat =
    payload.type === 'surat'
      ? suratRecords.find((s) => s.id === payload.id)
      : undefined;

  if (!notulen && !laporan && !surat) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 p-4 print:static print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex max-w-4xl items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
        <div className="text-sm font-semibold text-slate-900">
          Pratinjau Cetak Dokumen Resmi
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Printer className="h-4 w-4" />
            Cetak Dokumen
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
            aria-label="Tutup pratinjau"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="print-sheet mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-10 text-slate-900 shadow-lg">
        <header className="flex items-center gap-4 border-b-2 border-slate-900 pb-4">
          <PuskesmasEmblem className="h-14 w-14 shrink-0" />
          <div className="flex-1 text-center">
            <div className="text-xs font-semibold tracking-wide text-slate-700">
              PEMERINTAH KABUPATEN · DINAS KESEHATAN
            </div>
            <div className="text-lg font-bold tracking-tight text-slate-900">
              UPTD PUSKESMAS KEBONAGUNG
            </div>
            <div className="text-xs text-slate-600">
              Sistem Terpadu Administrasi Persuratan, Notulen, dan Pelaporan Kegiatan
            </div>
          </div>
        </header>

        {notulen && (
          <div className="mt-6 space-y-5 text-sm">
            <div className="text-center">
              <h2 className="text-base font-bold underline">NOTULEN RAPAT</h2>
              <div className="mt-0.5 font-mono text-xs text-slate-600">
                Nomor: {notulen.nomorNotulen}
              </div>
            </div>

            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="w-44 py-1.5 font-semibold text-slate-700">Nama Rapat</td>
                  <td className="py-1.5">: {notulen.judulRapat}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Jenis Rapat</td>
                  <td className="py-1.5">: {notulen.jenisRapat}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Hari / Tanggal</td>
                  <td className="py-1.5">: {formatTanggalIndonesia(notulen.tanggal)}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Waktu & Tempat</td>
                  <td className="py-1.5">
                    : {notulen.waktuMulai} – {notulen.waktuSelesai} WIB · {notulen.tempat}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Pimpinan Rapat</td>
                  <td className="py-1.5">: {notulen.pimpinanRapat}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Jumlah Peserta</td>
                  <td className="py-1.5">
                    : {notulen.jumlahPeserta} orang ({notulen.daftarPeserta.join(', ')})
                  </td>
                </tr>
              </tbody>
            </table>

            <div>
              <h3 className="font-bold text-slate-900">I. Agenda Rapat</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{notulen.agenda}</p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">II. Pokok Pembahasan</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{notulen.pembahasan}</p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">III. Keputusan / Kesepakatan</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{notulen.keputusan}</p>
            </div>

            {notulen.tindakLanjut.length > 0 && (
              <div>
                <h3 className="font-bold text-slate-900">IV. Rencana Tindak Lanjut</h3>
                <table className="mt-2 w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2.5 py-2 text-left">No</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left">Uraian</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left">PJ / Unit</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left">Target</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notulen.tindakLanjut.map((rtl, idx) => (
                      <tr key={rtl.id}>
                        <td className="border border-slate-300 px-2.5 py-1.5">{idx + 1}</td>
                        <td className="border border-slate-300 px-2.5 py-1.5">{rtl.uraian}</td>
                        <td className="border border-slate-300 px-2.5 py-1.5">
                          {rtl.penanggungJawab} ({rtl.unit})
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 whitespace-nowrap">
                          {formatTanggalIndonesia(rtl.targetTanggal)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5">{rtl.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
              <div>
                <div>Mengetahui,</div>
                <div className="font-semibold">Pimpinan Rapat</div>
                <div className="mt-16 font-semibold underline">{notulen.pimpinanRapat}</div>
              </div>
              <div>
                <div>Kebonagung, {formatTanggalIndonesia(notulen.tanggal)}</div>
                <div className="font-semibold">Notulis</div>
                <div className="mt-16 font-semibold underline">{notulen.notulis}</div>
              </div>
            </div>
          </div>
        )}

        {laporan && (
          <div className="mt-6 space-y-5 text-sm">
            <div className="text-center">
              <h2 className="text-base font-bold underline">LAPORAN PELAKSANAAN RAPAT</h2>
              <div className="mt-0.5 font-mono text-xs text-slate-600">
                Nomor: {laporan.nomorLaporan}
              </div>
            </div>

            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="w-44 py-1.5 font-semibold text-slate-700">Judul Laporan</td>
                  <td className="py-1.5">: {laporan.judulLaporan}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Jenis & Periode</td>
                  <td className="py-1.5">
                    : {laporan.jenisRapat} · {laporan.periode}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Tanggal Laporan</td>
                  <td className="py-1.5">: {formatTanggalIndonesia(laporan.tanggalLaporan)}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Status Verifikasi</td>
                  <td className="py-1.5">: {laporan.statusVerifikasi}</td>
                </tr>
              </tbody>
            </table>

            <div>
              <h3 className="font-bold text-slate-900">1. Ringkasan Eksekutif</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporan.ringkasanEksekutif}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">2. Capaian & Evaluasi Program</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporan.capaianDanEvaluasi || '-'}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">3. Kendala & Hambatan</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporan.kendalaDanHambatan || '-'}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">4. Rekomendasi & Tindak Lanjut</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporan.rekomendasi || '-'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
              <div>
                <div>Mengetahui,</div>
                <div className="font-semibold">Kepala UPTD Puskesmas Kebonagung</div>
                <div className="mt-16 font-semibold underline">
                  dr. Hendra Wijaya, M.Kes
                </div>
              </div>
              <div>
                <div>Kebonagung, {formatTanggalIndonesia(laporan.tanggalLaporan)}</div>
                <div className="font-semibold">Penyusun Laporan</div>
                <div className="mt-16 font-semibold underline">{laporan.penyusun}</div>
              </div>
            </div>
          </div>
        )}

        {surat && (
          <div className="mt-6 space-y-5 text-sm">
            <div className="text-center">
              <h2 className="text-base font-bold underline">
                KARTU KENDALI & LEMBAR DISPOSISI SURAT
              </h2>
              <div className="mt-0.5 font-mono text-xs text-slate-600">
                Kategori: {surat.kategori} · Sifat: {surat.sifat}
              </div>
            </div>

            <table className="w-full border-collapse border border-slate-300 text-sm">
              <tbody>
                <tr>
                  <td className="w-48 border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                    Nomor Surat
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-mono">{surat.nomorSurat}</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                    Tanggal Surat / Catat
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {formatTanggalIndonesia(surat.tanggalSurat)} / Dicatat{' '}
                    {formatTanggalIndonesia(surat.tanggalCatat)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                    {surat.kategori === 'Surat Masuk' ? 'Pengirim' : 'Tujuan Surat'}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {surat.pengirimAtauTujuan}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                    Perihal
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-medium">{surat.perihal}</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                    Unit & Lokasi Arsip
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {surat.unitTerkait} · {surat.lokasiArsip}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                    Ringkasan Isi
                  </td>
                  <td className="border border-slate-300 px-3 py-2">{surat.ringkasan || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                    Isi Disposisi
                  </td>
                  <td className="border border-slate-300 px-3 py-4">{surat.disposisi || '-'}</td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
              <div>
                <div className="font-semibold">Kepala UPTD Puskesmas Kebonagung</div>
                <div className="mt-16 font-semibold underline">
                  dr. Hendra Wijaya, M.Kes
                </div>
              </div>
              <div>
                <div>Kebonagung, {formatTanggalIndonesia(surat.tanggalCatat)}</div>
                <div className="font-semibold">Petugas Tata Usaha / Arsiparis</div>
                <div className="mt-16 font-semibold underline">Siti Aminah, S.KM</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
