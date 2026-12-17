import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Check,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import type { EmployeeUser, PejabatPuskesmas, PuskesmasProfile } from '../types/archive';
import { generateId } from '../utils/storage';

interface ProfilViewProps {
  profile: PuskesmasProfile;
  currentUser: EmployeeUser;
  onSave: (nextProfile: PuskesmasProfile) => Promise<void>;
}

export function ProfilView({ profile, currentUser, onSave }: ProfilViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [draft, setDraft] = useState<PuskesmasProfile>(profile);
  const lastProfileSnapshotRef = useRef<string>(JSON.stringify(profile));
  const justSavedRef = useRef<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newJabatan, setNewJabatan] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newNip, setNewNip] = useState('');
  const [newPangkat, setNewPangkat] = useState('');

  useEffect(() => {
    const incomingSnapshot = JSON.stringify(profile);
    if (incomingSnapshot === lastProfileSnapshotRef.current) return;
    setDraft((currentDraft) => {
      const shouldSync =
        justSavedRef.current || JSON.stringify(currentDraft) === lastProfileSnapshotRef.current;
      justSavedRef.current = false;
      lastProfileSnapshotRef.current = incomingSnapshot;
      return shouldSync ? profile : currentDraft;
    });
  }, [profile]);

  const hasChanges = JSON.stringify(draft) !== JSON.stringify(profile);

  const updateField = <K extends keyof Omit<PuskesmasProfile, 'pejabat' | 'updatedAt'>>(
    field: K,
    value: PuskesmasProfile[K]
  ) => {
    setFeedback(null);
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const updatePejabatField = (
    id: string,
    field: keyof Omit<PejabatPuskesmas, 'id' | 'urutan'>,
    value: string
  ) => {
    setFeedback(null);
    setDraft((prev) => ({
      ...prev,
      pejabat: prev.pejabat.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }));
  };

  const movePejabat = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= draft.pejabat.length) return;
    setFeedback(null);
    setDraft((prev) => {
      const next = [...prev.pejabat];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return {
        ...prev,
        pejabat: next.map((p, idx) => ({ ...p, urutan: idx + 1 })),
      };
    });
  };

  const removePejabat = (id: string) => {
    setFeedback(null);
    setDraft((prev) => ({
      ...prev,
      pejabat: prev.pejabat
        .filter((p) => p.id !== id)
        .map((p, idx) => ({ ...p, urutan: idx + 1 })),
    }));
  };

  const handleAddPejabat = () => {
    if (!newJabatan.trim() || !newNama.trim()) {
      setFeedback({ type: 'err', text: 'Jabatan dan nama pejabat baru wajib diisi.' });
      return;
    }
    setFeedback(null);
    const added: PejabatPuskesmas = {
      id: generateId('pjb'),
      jabatan: newJabatan.trim(),
      nama: newNama.trim(),
      nip: newNip.trim(),
      pangkatGolongan: newPangkat.trim(),
      urutan: draft.pejabat.length + 1,
    };
    setDraft((prev) => ({
      ...prev,
      pejabat: [...prev.pejabat, added],
    }));
    setNewJabatan('');
    setNewNama('');
    setNewNip('');
    setNewPangkat('');
  };

  const handleResetDraft = () => {
    setDraft(profile);
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setFeedback(null);
    setSaving(true);
    try {
      justSavedRef.current = true;
      await onSave({
        ...draft,
        pejabat: draft.pejabat.map((p, idx) => ({ ...p, urutan: idx + 1 })),
        updatedAt: new Date().toISOString(),
      });
      setFeedback({
        type: 'ok',
        text: 'Data dasar puskesmas dan daftar pejabat berhasil disimpan ke basis data.',
      });
    } catch (err) {
      justSavedRef.current = false;
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data profil puskesmas.',
      });
    } finally {
      setSaving(false);
    }
  };

  const contactLine = [draft.alamat, draft.telepon ? `Telp. ${draft.telepon}` : '', draft.email, draft.website]
    .filter((v) => v.trim().length > 0)
    .join(' · ');

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Data Dasar Puskesmas & Pejabat
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Atur identitas instansi, kop surat resmi, serta daftar pejabat penandatangan yang
            digunakan pada cetak notulen, laporan rapat, dan kartu kendali surat.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasChanges && (
              <button
                type="button"
                onClick={handleResetDraft}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Batalkan Perubahan
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !hasChanges}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Data Puskesmas'}
            </button>
          </div>
        )}
      </section>

      {!isAdmin && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          Anda masuk sebagai Staf Karyawan. Perubahan data dasar puskesmas dan pejabat hanya dapat
          dilakukan oleh akun Admin Tata Usaha.
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {feedback.type === 'ok' && <Check className="h-4 w-4 shrink-0 text-emerald-700" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <Building2 className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">Identitas & Data Dasar Instansi</h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nama Instansi Induk / Pemerintah Daerah
              </label>
              <input
                type="text"
                required
                disabled={!isAdmin}
                maxLength={200}
                value={draft.namaInstansiInduk}
                onChange={(e) => updateField('namaInstansiInduk', e.target.value)}
                placeholder="Contoh: PEMERINTAH KABUPATEN PACITAN · DINAS KESEHATAN"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nama Puskesmas
              </label>
              <input
                type="text"
                required
                disabled={!isAdmin}
                maxLength={200}
                value={draft.namaPuskesmas}
                onChange={(e) => updateField('namaPuskesmas', e.target.value)}
                placeholder="Contoh: UPTD PUSKESMAS KEBONAGUNG"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Kode Registrasi Puskesmas
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={50}
                value={draft.kodePuskesmas}
                onChange={(e) => updateField('kodePuskesmas', e.target.value)}
                placeholder="Contoh: P3501040101"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Wilayah / Kecamatan (Tanggal TTD)
              </label>
              <input
                type="text"
                required
                disabled={!isAdmin}
                maxLength={100}
                value={draft.kotaWilayah}
                onChange={(e) => updateField('kotaWilayah', e.target.value)}
                placeholder="Contoh: Kebonagung"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Alamat Lengkap Puskesmas
              </label>
              <textarea
                rows={2}
                disabled={!isAdmin}
                maxLength={300}
                value={draft.alamat}
                onChange={(e) => updateField('alamat', e.target.value)}
                placeholder="Jl. Raya ..., Kec. ..., Kab. ..., Kode Pos ..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Telepon</label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={50}
                value={draft.telepon}
                onChange={(e) => updateField('telepon', e.target.value)}
                placeholder="(0357) 881234"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Email Resmi</label>
              <input
                type="email"
                disabled={!isAdmin}
                maxLength={150}
                value={draft.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="puskesmas@domain.go.id"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Website / Portal</label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={150}
                value={draft.website}
                onChange={(e) => updateField('website', e.target.value)}
                placeholder="puskesmas-kebonagung.go.id"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Subjudul / Keterangan Kop
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={250}
                value={draft.kopSubjudul}
                onChange={(e) => updateField('kopSubjudul', e.target.value)}
                placeholder="Keterangan tambahan pada kop cetak"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Pratinjau Kop Surat Resmi</h2>
            <p className="mt-1 text-xs text-slate-500">
              Tampilan ini langsung diterapkan pada dokumen cetak Notulen, Laporan Rapat, Disposisi Surat, Surat Tugas, dan Laporan Kegiatan.
            </p>

            <div className="mt-5 border-y-2 border-slate-900 bg-slate-50/40 px-4 py-5">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/Logo_Pacigtan_26f6ba19.jpg"
                  alt="Logo Kabupaten Pacitan"
                  className="h-14 w-14 shrink-0 object-contain mix-blend-multiply"
                />
                <div className="flex-1 text-center">
                  <div className="text-[11px] font-semibold tracking-wide text-slate-700">
                    {draft.namaInstansiInduk || 'PEMERINTAH KABUPATEN · DINAS KESEHATAN'}
                  </div>
                  <div className="mt-0.5 text-base font-bold tracking-tight text-slate-900">
                    {draft.namaPuskesmas || 'UPTD PUSKESMAS'}
                  </div>
                  {contactLine && (
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      {contactLine}
                    </div>
                  )}
                  {draft.kopSubjudul && (
                    <div className="mt-0.5 text-[11px] text-slate-500">{draft.kopSubjudul}</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs">
            <div>
              <dt className="text-slate-500">Penandatangan Utama (#1)</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {draft.pejabat[0]?.nama || '-'}
              </dd>
              <dd className="font-mono text-[11px] text-slate-500">
                {draft.pejabat[0]?.nip ? `NIP. ${draft.pejabat[0].nip}` : draft.pejabat[0]?.jabatan || ''}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Pejabat Tata Usaha (#2)</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {draft.pejabat[1]?.nama || '-'}
              </dd>
              <dd className="font-mono text-[11px] text-slate-500">
                {draft.pejabat[1]?.nip ? `NIP. ${draft.pejabat[1].nip}` : draft.pejabat[1]?.jabatan || ''}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-teal-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Pejabat & Penandatangan Resmi ({draft.pejabat.length})
              </h2>
              <p className="text-xs text-slate-500">
                Urutan #1 otomatis menjadi Kepala Puskesmas pada lembar pengesahan, dan urutan #2 menjadi Petugas Tata Usaha / Arsiparis.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="w-12 py-2.5 pr-3 font-semibold">No</th>
                <th className="py-2.5 pr-3 font-semibold">Jabatan</th>
                <th className="py-2.5 pr-3 font-semibold">Nama Lengkap & Gelar</th>
                <th className="py-2.5 pr-3 font-semibold">NIP</th>
                <th className="py-2.5 pr-3 font-semibold">Pangkat / Golongan</th>
                {isAdmin && <th className="w-28 py-2.5 text-right font-semibold">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {draft.pejabat.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-6 text-center text-slate-500">
                    Belum ada pejabat terdaftar. Tambahkan pejabat pertama melalui form di bawah.
                  </td>
                </tr>
              ) : (
                draft.pejabat.map((item, idx) => (
                  <tr key={item.id} className="align-middle">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-600 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="text"
                        required
                        disabled={!isAdmin}
                        maxLength={150}
                        value={item.jabatan}
                        onChange={(e) => updatePejabatField(item.id, 'jabatan', e.target.value)}
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none disabled:border-transparent disabled:bg-transparent disabled:px-0"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="text"
                        required
                        disabled={!isAdmin}
                        maxLength={150}
                        value={item.nama}
                        onChange={(e) => updatePejabatField(item.id, 'nama', e.target.value)}
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-teal-700 focus:outline-none disabled:border-transparent disabled:bg-transparent disabled:px-0"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="text"
                        disabled={!isAdmin}
                        maxLength={60}
                        value={item.nip}
                        onChange={(e) => updatePejabatField(item.id, 'nip', e.target.value)}
                        placeholder="-"
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700 tabular-nums focus:border-teal-700 focus:outline-none disabled:border-transparent disabled:bg-transparent disabled:px-0"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="text"
                        disabled={!isAdmin}
                        maxLength={80}
                        value={item.pangkatGolongan}
                        onChange={(e) =>
                          updatePejabatField(item.id, 'pangkatGolongan', e.target.value)
                        }
                        placeholder="-"
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-teal-700 focus:outline-none disabled:border-transparent disabled:bg-transparent disabled:px-0"
                      />
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => movePejabat(idx, -1)}
                            disabled={idx === 0}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                            aria-label={`Naikkan urutan ${item.nama}`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePejabat(idx, 1)}
                            disabled={idx === draft.pejabat.length - 1}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                            aria-label={`Turunkan urutan ${item.nama}`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removePejabat(item.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            aria-label={`Hapus ${item.nama}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {isAdmin && (
          <div className="mt-5 border-t border-slate-100 pt-5">
            <div className="text-xs font-semibold text-slate-700">Tambah Pejabat Baru</div>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                maxLength={150}
                value={newJabatan}
                onChange={(e) => setNewJabatan(e.target.value)}
                placeholder="Jabatan (contoh: Bendahara BOK)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none sm:col-span-3"
              />
              <input
                type="text"
                maxLength={150}
                value={newNama}
                onChange={(e) => setNewNama(e.target.value)}
                placeholder="Nama lengkap & gelar"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none sm:col-span-3"
              />
              <input
                type="text"
                maxLength={60}
                value={newNip}
                onChange={(e) => setNewNip(e.target.value)}
                placeholder="NIP (opsional)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none sm:col-span-2"
              />
              <input
                type="text"
                maxLength={80}
                value={newPangkat}
                onChange={(e) => setNewPangkat(e.target.value)}
                placeholder="Pangkat / Golongan"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none sm:col-span-2"
              />
              <button
                type="button"
                onClick={handleAddPejabat}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Pejabat
              </button>
            </div>
          </div>
        )}
      </section>
    </form>
  );
}
