import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, LogIn, Mail, ShieldCheck } from 'lucide-react';
import type { EmployeeUser } from '../types/archive';
import {
  apiAdminClaimPassword,
  apiAdminLogin,
  apiAdminRequestOtp,
  apiAdminVerifyOtp,
  apiGetAdminAuthStatus,
  apiLogin,
} from '../utils/apiClient';
import { PuskesmasEmblem } from './PuskesmasEmblem';

interface LoginViewProps {
  onLoginSuccess: (token: string, user: EmployeeUser) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [loginMode, setLoginMode] = useState<'employee' | 'admin'>('employee');
  const [adminMethod, setAdminMethod] = useState<'password' | 'otp' | 'claim'>('password');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [emailOtpEnabled, setEmailOtpEnabled] = useState(false);
  const [primaryAdminClaimed, setPrimaryAdminClaimed] = useState(true);
  const [primaryAdminEmail, setPrimaryAdminEmail] = useState('arisnurhidayanto@gmail.com');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiGetAdminAuthStatus()
      .then((status) => {
        if (!active) return;
        setEmailOtpEnabled(status.emailOtpEnabled);
        setPrimaryAdminClaimed(status.primaryAdminClaimed);
        setPrimaryAdminEmail(status.primaryAdminEmail);
        if (!status.primaryAdminClaimed) {
          setAdminEmail(status.primaryAdminEmail);
          setAdminMethod('claim');
        }
      })
      .catch(() => {
        // Ignore status prefetch failure
      });
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (nextMode: 'employee' | 'admin') => {
    setLoginMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
    if (nextMode === 'admin' && !primaryAdminClaimed) {
      setAdminEmail(primaryAdminEmail);
      setAdminMethod('claim');
    }
  };

  const handleEmployeeSubmit = async (e: React.FormEvent) => {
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

  const handleAdminPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      const result = await apiAdminLogin(adminEmail.trim(), adminPassword);
      onLoginSuccess(result.token, result.user);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Email admin atau kata sandi tidak sesuai.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    if (claimPassword !== claimConfirm) {
      setErrorMessage('Konfirmasi kata sandi admin tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await apiAdminClaimPassword(adminEmail.trim(), claimPassword);
      onLoginSuccess(result.token, result.user);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mengaktivasi kata sandi admin.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      const res = await apiAdminRequestOtp(adminEmail.trim());
      setOtpSent(true);
      setInfoMessage(res.message);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mengirim kode verifikasi ke email.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await apiAdminVerifyOtp(adminEmail.trim(), otpCode.trim());
      onLoginSuccess(result.token, result.user);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Kode verifikasi tidak valid atau kedaluwarsa.'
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

          <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode('employee')}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                loginMode === 'employee'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk Karyawan
            </button>
            <button
              type="button"
              onClick={() => switchMode('admin')}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                loginMode === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk Admin (Email)
            </button>
          </div>

          {loginMode === 'employee' ? (
            <>
              <div className="mt-5">
                <h2 className="text-base font-bold text-slate-900">Masuk Akun Karyawan</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Gunakan username email dan kata sandi karyawan untuk mengakses Notulen Rapat,
                  Laporan Rapat, dan Arsip Surat.
                </p>
              </div>

              <form onSubmit={handleEmployeeSubmit} className="mt-5 space-y-4">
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
            </>
          ) : (
            <>
              <div className="mt-5">
                <h2 className="text-base font-bold text-slate-900">Masuk Admin via Email</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Khusus pengelola utama sistem Puskesmas Kebonagung dengan hak akses manajemen akun dan arsip penuh.
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                {!primaryAdminClaimed && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminMethod('claim');
                      setAdminEmail(primaryAdminEmail);
                      setErrorMessage(null);
                      setInfoMessage(null);
                    }}
                    className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      adminMethod === 'claim'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Aktivasi Admin
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAdminMethod('password');
                    setErrorMessage(null);
                    setInfoMessage(null);
                  }}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    adminMethod === 'password'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Email & Sandi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminMethod('otp');
                    setErrorMessage(null);
                    setInfoMessage(null);
                  }}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    adminMethod === 'otp'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Kode OTP Email
                </button>
              </div>

              {adminMethod === 'claim' && !primaryAdminClaimed && (
                <form onSubmit={handleAdminClaimSubmit} className="mt-4 space-y-4">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                    Aktivasi pertama kali untuk email admin <span className="font-mono font-semibold">{primaryAdminEmail}</span>. Buat kata sandi baru untuk mengamankan akun admin ini.
                  </div>

                  <div>
                    <label htmlFor="claim-email" className="block text-xs font-semibold text-slate-700">
                      Email Admin
                    </label>
                    <input
                      id="claim-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="claim-password" className="block text-xs font-semibold text-slate-700">
                      Buat Kata Sandi Admin (min. 8 karakter)
                    </label>
                    <input
                      id="claim-password"
                      type="password"
                      required
                      minLength={8}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="claim-confirm" className="block text-xs font-semibold text-slate-700">
                      Ulangi Kata Sandi Admin
                    </label>
                    <input
                      id="claim-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={claimConfirm}
                      onChange={(e) => setClaimConfirm(e.target.value)}
                      placeholder="Ketik ulang kata sandi"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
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
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {submitting ? 'Mengaktifkan...' : 'Aktifkan & Masuk sebagai Admin'}
                  </button>
                </form>
              )}

              {adminMethod === 'password' && (
                <form onSubmit={handleAdminPasswordSubmit} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700">
                      Email Admin
                    </label>
                    <div className="relative mt-1.5">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="admin-email"
                        type="email"
                        required
                        autoComplete="username"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="email.admin@gmail.com"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700">
                      Kata Sandi Admin
                    </label>
                    <div className="relative mt-1.5">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="admin-password"
                        type={showAdminPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Masukkan kata sandi admin"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                        aria-label={showAdminPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      >
                        {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {submitting ? 'Memverifikasi...' : 'Masuk sebagai Admin'}
                  </button>
                </form>
              )}

              {adminMethod === 'otp' && (
                <div className="mt-4 space-y-4">
                  {!emailOtpEnabled && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                      Pengiriman kode OTP ke email membutuhkan secret <span className="font-mono font-semibold">RESEND_API_KEY</span> pada Cloudflare Worker atau <span className="font-mono font-semibold">.env</span>. Sementara belum diatur, gunakan tab <span className="font-semibold">Email & Sandi</span>.
                    </div>
                  )}

                  <form onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp} className="space-y-4">
                    <div>
                      <label htmlFor="otp-email" className="block text-xs font-semibold text-slate-700">
                        Email Admin Terdaftar
                      </label>
                      <div className="relative mt-1.5">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="otp-email"
                          type="email"
                          required
                          disabled={otpSent}
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          placeholder="email.admin@gmail.com"
                          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 disabled:bg-slate-50 focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    {otpSent && (
                      <div>
                        <label htmlFor="otp-code" className="block text-xs font-semibold text-slate-700">
                          Kode Verifikasi 6 Digit
                        </label>
                        <div className="relative mt-1.5">
                          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="otp-code"
                            type="text"
                            inputMode="numeric"
                            pattern="\d{6}"
                            maxLength={6}
                            required
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="000000"
                            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 font-mono text-sm tracking-widest text-slate-900 focus:border-teal-700 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {infoMessage && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                        {infoMessage}
                      </div>
                    )}

                    {errorMessage && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                      >
                        {errorMessage}
                      </div>
                    )}

                    <div className="flex flex-col gap-2">
                      <button
                        type="submit"
                        disabled={submitting || (!otpSent && !emailOtpEnabled)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        {submitting
                          ? 'Memproses...'
                          : otpSent
                          ? 'Verifikasi & Masuk Admin'
                          : 'Kirim Kode OTP ke Email'}
                      </button>

                      {otpSent && (
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setOtpCode('');
                            setInfoMessage(null);
                            setErrorMessage(null);
                          }}
                          className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          Ganti email atau kirim ulang kode
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          Hubungi Subbagian Tata Usaha UPTD Puskesmas Kebonagung apabila mengalami kendala akses akun.
        </p>
      </div>
    </div>
  );
}
