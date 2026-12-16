import { Printer, X } from 'lucide-react';
import {
  LaporanKegiatanRecord,
  LaporanRapatRecord,
  NotulenRecord,
  PrintDocumentPayload,
  PuskesmasProfile,
  SuratRecord,
  SuratTugasRecord,
} from '../types/archive';
import { formatTanggalIndonesia } from '../utils/storage';

interface PrintPreviewModalProps {
  payload: PrintDocumentPayload | null;
  profile: PuskesmasProfile;
  notulenRecords: NotulenRecord[];
  laporanRecords: LaporanRapatRecord[];
  suratRecords: SuratRecord[];
  suratTugasRecords: SuratTugasRecord[];
  laporanKegiatanRecords: LaporanKegiatanRecord[];
  onClose: () => void;
}

export function PrintPreviewModal({
  payload,
  profile,
  notulenRecords,
  laporanRecords,
  suratRecords,
  suratTugasRecords,
  laporanKegiatanRecords,
  onClose,
}: PrintPreviewModalProps) {
  if (!payload) return null;

  const kepalaPuskesmas = profile.pejabat[0];
  const pejabatTu = profile.pejabat[1];
  const contactLine = [
    profile.alamat,
    profile.telepon ? `Telp. ${profile.telepon}` : '',
    profile.email,
    profile.website,
  ]
    .filter((v) => v.trim().length > 0)
    .join(' · ');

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
  const suratTugas =
    payload.type === 'surat_tugas'
      ? suratTugasRecords.find((st) => st.id === payload.id)
      : undefined;
  const laporanKegiatan =
    payload.type === 'laporan_kegiatan'
      ? laporanKegiatanRecords.find((lk) => lk.id === payload.id)
      : undefined;

  if (!notulen && !laporan && !surat && !suratTugas && !laporanKegiatan) return null;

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
          <img
            src="/assets/aistudio/Logo_Pacigtan_26f6ba19.jpg"
            alt="Logo Kabupaten Pacitan"
            className="h-16 w-16 shrink-0 object-contain mix-blend-multiply"
          />
          <div className="flex-1 text-center">
            <div className="text-xs font-semibold tracking-wide text-slate-700">
              {profile.namaInstansiInduk}
            </div>
            <div className="text-lg font-bold tracking-tight text-slate-900">
              {profile.namaPuskesmas}
            </div>
            {contactLine && (
              <div className="text-xs text-slate-600">{contactLine}</div>
            )}
            {profile.kopSubjudul && (
              <div className="text-xs text-slate-500">{profile.kopSubjudul}</div>
            )}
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
                <div>
                  {profile.kotaWilayah}, {formatTanggalIndonesia(notulen.tanggal)}
                </div>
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
                <div className="font-semibold">
                  {kepalaPuskesmas?.jabatan || `Kepala ${profile.namaPuskesmas}`}
                </div>
                <div className="mt-16 font-semibold underline">
                  {kepalaPuskesmas?.nama || 'dr. Hendra Wijaya, M.Kes'}
                </div>
                {kepalaPuskesmas?.nip && (
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                    NIP. {kepalaPuskesmas.nip}
                  </div>
                )}
              </div>
              <div>
                <div>
                  {profile.kotaWilayah}, {formatTanggalIndonesia(laporan.tanggalLaporan)}
                </div>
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
                <div className="font-semibold">
                  {kepalaPuskesmas?.jabatan || `Kepala ${profile.namaPuskesmas}`}
                </div>
                <div className="mt-16 font-semibold underline">
                  {kepalaPuskesmas?.nama || 'dr. Hendra Wijaya, M.Kes'}
                </div>
                {kepalaPuskesmas?.nip && (
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                    NIP. {kepalaPuskesmas.nip}
                  </div>
                )}
              </div>
              <div>
                <div>
                  {profile.kotaWilayah}, {formatTanggalIndonesia(surat.tanggalCatat)}
                </div>
                <div className="font-semibold">
                  {pejabatTu?.jabatan || 'Petugas Tata Usaha / Arsiparis'}
                </div>
                <div className="mt-16 font-semibold underline">
                  {pejabatTu?.nama || 'Siti Aminah, S.KM'}
                </div>
                {pejabatTu?.nip && (
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                    NIP. {pejabatTu.nip}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {suratTugas && (
          <div className="mt-6 space-y-5 text-sm">
            <div className="text-center">
              <h2 className="text-base font-bold underline">SURAT PERINTAH TUGAS</h2>
              <div className="mt-0.5 font-mono text-xs text-slate-600">
                Nomor: {suratTugas.nomorSuratTugas}
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 text-sm">
              <div className="col-span-2 font-semibold text-slate-700">Dasar</div>
              <div className="col-span-10 whitespace-pre-line">
                : {suratTugas.dasarPenugasan}
              </div>
            </div>

            <div className="pt-1 text-center font-bold tracking-wide">
              MEMERINTAHKAN :
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-slate-700">Kepada :</div>
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2.5 py-2 text-left w-10">No</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">Nama</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">NIP</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">Pangkat / Gol</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">Jabatan</th>
                  </tr>
                </thead>
                <tbody>
                  {suratTugas.petugas.map((ptg, idx) => (
                    <tr key={ptg.id}>
                      <td className="border border-slate-300 px-2.5 py-1.5">{idx + 1}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-medium">
                        {ptg.nama}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                        {ptg.nip || '-'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">
                        {ptg.pangkatGolongan || '-'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{ptg.jabatan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="w-44 py-1.5 font-semibold text-slate-700 align-top">Untuk</td>
                  <td className="py-1.5">: {suratTugas.maksudTugas}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Tempat / Tujuan</td>
                  <td className="py-1.5">: {suratTugas.tujuanLokasi}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Waktu Pelaksanaan</td>
                  <td className="py-1.5">
                    :{' '}
                    {suratTugas.tanggalMulai === suratTugas.tanggalSelesai
                      ? formatTanggalIndonesia(suratTugas.tanggalMulai)
                      : `${formatTanggalIndonesia(suratTugas.tanggalMulai)} s.d. ${formatTanggalIndonesia(suratTugas.tanggalSelesai)}`}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Kendaraan / Biaya</td>
                  <td className="py-1.5">: {suratTugas.kendaraanAtauBiaya || '-'}</td>
                </tr>
              </tbody>
            </table>

            <p className="text-xs leading-relaxed text-slate-700">
              Demikian Surat Perintah Tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab dan melaporkan hasilnya setelah selesai bertugas.
            </p>

            <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs">
              <div />
              <div>
                <div>
                  Dikeluarkan di {profile.kotaWilayah}
                </div>
                <div>
                  Pada tanggal {formatTanggalIndonesia(suratTugas.tanggalSurat)}
                </div>
                <div className="mt-1 font-semibold">
                  {suratTugas.pejabatPenandatanganJabatan}
                </div>
                <div className="mt-16 font-semibold underline">
                  {suratTugas.pejabatPenandatanganNama}
                </div>
                {suratTugas.pejabatPenandatanganNip && (
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                    NIP. {suratTugas.pejabatPenandatanganNip}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {laporanKegiatan && (
          <div className="mt-6 space-y-5 text-sm">
            <div className="text-center">
              <h2 className="text-base font-bold underline">LAPORAN HASIL KEGIATAN</h2>
              <div className="mt-0.5 font-mono text-xs text-slate-600">
                Nomor: {laporanKegiatan.nomorLaporan}
              </div>
            </div>

            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="w-44 py-1.5 font-semibold text-slate-700">Judul Kegiatan</td>
                  <td className="py-1.5">: {laporanKegiatan.judulKegiatan}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Tanggal Pelaksanaan</td>
                  <td className="py-1.5">
                    : {formatTanggalIndonesia(laporanKegiatan.tanggalPelaksanaan)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Lokasi Kegiatan</td>
                  <td className="py-1.5">: {laporanKegiatan.lokasiKegiatan}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Unit Terkait</td>
                  <td className="py-1.5">: {laporanKegiatan.unitTerkait}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Pelaksana</td>
                  <td className="py-1.5">: {laporanKegiatan.pelaksana}</td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-slate-700">Sasaran / Peserta</td>
                  <td className="py-1.5">: {laporanKegiatan.sasaranPeserta || '-'}</td>
                </tr>
              </tbody>
            </table>

            <div>
              <h3 className="font-bold text-slate-900">1. Latar Belakang</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporanKegiatan.latarBelakang || '-'}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">2. Tujuan Kegiatan</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporanKegiatan.tujuanKegiatan || '-'}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">3. Hasil Pelaksanaan Kegiatan</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporanKegiatan.hasilKegiatan || '-'}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">4. Kendala & Saran Tindak Lanjut</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {laporanKegiatan.kendalaDanSaran || '-'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
              <div>
                <div>Mengetahui,</div>
                <div className="font-semibold">{laporanKegiatan.pejabatMengetahuiJabatan}</div>
                <div className="mt-16 font-semibold underline">
                  {laporanKegiatan.pejabatMengetahuiNama}
                </div>
                {laporanKegiatan.pejabatMengetahuiNip && (
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                    NIP. {laporanKegiatan.pejabatMengetahuiNip}
                  </div>
                )}
              </div>
              <div>
                <div>
                  {profile.kotaWilayah}, {formatTanggalIndonesia(laporanKegiatan.tanggalLaporan)}
                </div>
                <div className="font-semibold">Pelaksana Kegiatan</div>
                <div className="mt-16 font-semibold underline">{laporanKegiatan.pelaksana}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
