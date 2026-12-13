import { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import type { EmployeeUser } from '../types/archive';
import { apiLogin } from '../utils/apiClient';
import { PuskesmasEmblem } from './PuskesmasEmblem';

interface LoginViewProps {
  onLoginSuccess: (token: string, user: EmployeeUser) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await apiLogin(username.trim(), password);
      onLoginSuccess(result.token, result.user);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal masuk. Periksa kembali kredensial Anda.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="flex items-center gap-3.5 border-b border-slate-100 pb-6">
            <PuskesmasEmblem className="h-11 w-11 shrink-0" />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Arsip Surat dan Notulen
              </h1>
              <p className="text-xs font-medium text-slate-500">
                UPTD Puskesmas Kebonagung
              </p>
            </div>
          </div>

          <div className="mt-6">
            <h2 className="text-base font-bold text-slate-900">Masuk Akun Karyawan</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Gunakan username email dan kata sandi karyawan untuk mengakses Notulen Rapat,
              Laporan Rapat, dan Arsip Surat.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-semibold text-slate-700">
                Username Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-username"
                  type="email"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          Hubungi Subbagian Tata Usaha UPTD Puskesmas Kebonagung apabila mengalami kendala akses akun.
        </p>
      </div>
    </div>
  );
}
