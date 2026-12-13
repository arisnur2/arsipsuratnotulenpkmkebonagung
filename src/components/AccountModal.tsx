import { useEffect, useState } from 'react';
import { KeyRound, Plus, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { EmployeeUser, UnitPuskesmas } from '../types/archive';
import {
  apiChangePassword,
  apiCreateUser,
  apiDeleteUser,
  apiListUsers,
} from '../utils/apiClient';

const UNIT_LIST: UnitPuskesmas[] = [
  'Tata Usaha',
  'UKM Esensial',
  'UKM Pengembangan',
  'UKP & Laboratorium',
  'Mutu & Akreditasi',
  'Keuangan & Aset',
];

interface AccountModalProps {
  open: boolean;
  currentUser: EmployeeUser;
  onClose: () => void;
}

export function AccountModal({ open, currentUser, onClose }: AccountModalProps) {
  const [tab, setTab] = useState<'password' | 'employees'>('password');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  const [users, setUsers] = useState<EmployeeUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userMessage, setUserMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newUsername, setNewUsername] = useState('');
  const [newNamaLengkap, setNewNamaLengkap] = useState('');
  const [newJabatan, setNewJabatan] = useState('');
  const [newUnit, setNewUnit] = useState<UnitPuskesmas>('Tata Usaha');
  const [newRole, setNewRole] = useState<'staff' | 'admin'>('staff');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  useEffect(() => {
    if (!open || currentUser.role !== 'admin' || tab !== 'employees') return;
    setUsersLoading(true);
    apiListUsers()
      .then((list) => {
        setUsers(list);
        setUserMessage(null);
      })
      .catch((err) => {
        setUserMessage({
          type: 'err',
          text: err instanceof Error ? err.message : 'Gagal memuat daftar karyawan.',
        });
      })
      .finally(() => setUsersLoading(false));
  }, [open, currentUser.role, tab]);

  if (!open) return null;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (newPassword !== confirmPassword) {
      setPwMessage({ type: 'err', text: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }
    setPwSaving(true);
    try {
      await apiChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMessage({ type: 'ok', text: 'Kata sandi akun berhasil diperbarui.' });
    } catch (err) {
      setPwMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.',
      });
    } finally {
      setPwSaving(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserMessage(null);
    setCreatingUser(true);
    try {
      const created = await apiCreateUser({
        username: newUsername.trim(),
        namaLengkap: newNamaLengkap.trim(),
        jabatan: newJabatan.trim(),
        unit: newUnit,
        role: newRole,
        password: newStaffPassword,
      });
      setUsers((prev) => [...prev, created]);
      setNewUsername('');
      setNewNamaLengkap('');
      setNewJabatan('');
      setNewStaffPassword('');
      setUserMessage({ type: 'ok', text: `Akun ${created.username} berhasil ditambahkan.` });
    } catch (err) {
      setUserMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat akun karyawan.',
      });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    setUserMessage(null);
    try {
      await apiDeleteUser(id);
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      setUserMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus akun karyawan.',
      });
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Pengaturan Akun Karyawan</h2>
            <p className="text-xs text-slate-500">
              {currentUser.namaLengkap} · {currentUser.username}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup pengaturan akun"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            <button
              type="button"
              onClick={() => setTab('password')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'password'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Ubah Kata Sandi
            </button>
            {currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => setTab('employees')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'employees'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Kelola Karyawan
              </button>
            )}
          </div>

          {tab === 'password' ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-4 text-sm">
              <dl className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-slate-500">Jabatan</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{currentUser.jabatan}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Unit Kerja</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{currentUser.unit}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Peran Akses</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {currentUser.role === 'admin' ? 'Admin Tata Usaha' : 'Staf Karyawan'}
                  </dd>
                </div>
              </dl>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Kata Sandi Saat Ini
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kata Sandi Baru (min. 8 karakter)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Konfirmasi Kata Sandi Baru
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              {pwMessage && (
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                    pwMessage.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {pwMessage.text}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {pwSaving ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateEmployee}
                className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <UserPlus className="h-4 w-4 text-teal-700" />
                  Tambah Akun Karyawan Baru
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Username email (contoh: ukm.kba@gmail.com)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-700 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={newNamaLengkap}
                    onChange={(e) => setNewNamaLengkap(e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-700 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={newJabatan}
                    onChange={(e) => setNewJabatan(e.target.value)}
                    placeholder="Jabatan (contoh: Koordinator UKM)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-700 focus:outline-none"
                  />
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as UnitPuskesmas)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-700 focus:outline-none"
                  >
                    {UNIT_LIST.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as 'admin' | 'staff')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-700 focus:outline-none"
                  >
                    <option value="staff">Staf Karyawan</option>
                    <option value="admin">Admin Tata Usaha</option>
                  </select>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newStaffPassword}
                    onChange={(e) => setNewStaffPassword(e.target.value)}
                    placeholder="Kata sandi awal (min. 8 karakter)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {creatingUser ? 'Menambahkan...' : 'Daftarkan Karyawan'}
                  </button>
                </div>
              </form>

              {userMessage && (
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                    userMessage.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {userMessage.text}
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-slate-500">
                  Daftar Akun Terdaftar ({users.length})
                </h3>
                {usersLoading ? (
                  <p className="mt-2 text-xs text-slate-500">Memuat daftar akun...</p>
                ) : (
                  <div className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {users.map((u) => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">
                            {u.namaLengkap} · {u.jabatan}
                          </div>
                          <div className="mt-0.5 font-mono text-slate-500">
                            {u.username} · {u.unit} · {u.role === 'admin' ? 'Admin' : 'Staf'}
                          </div>
                        </div>
                        {u.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEmployee(u.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            aria-label={`Hapus akun ${u.username}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
