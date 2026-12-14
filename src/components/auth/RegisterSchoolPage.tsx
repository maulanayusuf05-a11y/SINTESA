import React, { useState } from 'react';
import { useAuth, RegisterSchoolData } from '../../contexts/AuthContext';
import { TutWuriLogo } from '../common/TutWuriLogo';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Building2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

interface RegisterSchoolPageProps {
  onBackToLogin: () => void;
}

export const RegisterSchoolPage: React.FC<RegisterSchoolPageProps> = ({ onBackToLogin }) => {
  const { registerSchool } = useAuth();

  const [formData, setFormData] = useState<RegisterSchoolData>({
    npsn: '',
    school_name: '',
    education_level: 'SD',
    school_type: 'negeri',
    city_regency: '',
    principal_name: '',
    principal_nip: '',
    email: '',
    password: '',
  });

  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'npsn' ? value.replace(/\D/g, '').slice(0, 8) : value,
    }));
    if (errorMessage) setErrorMessage(null);
  };

  const validateForm = (): string | null => {
    if (!/^\d{8}$/.test(formData.npsn.trim())) {
      return 'NPSN wajib diisi dengan 8 digit angka.';
    }
    if (!formData.school_name.trim()) {
      return 'Nama Satuan Pendidikan wajib diisi.';
    }
    if (!formData.city_regency.trim()) {
      return 'Kabupaten/Kota wajib diisi.';
    }
    if (!formData.principal_name.trim()) {
      return 'Nama Kepala Sekolah wajib diisi.';
    }
    if (!(formData.principal_nip || '').trim()) {
      return 'NIP Kepala Sekolah wajib diisi (isi tanda "-" jika belum memiliki NIP).';
    }
    if (!formData.email.trim()) {
      return 'Username wajib diisi.';
    }
    if (/\s/.test(formData.email.trim())) {
      return 'Username tidak boleh mengandung spasi.';
    }
    if (formData.password.length < 6) {
      return 'Kata sandi minimal 6 karakter.';
    }
    if (formData.password !== confirmPassword) {
      return 'Konfirmasi kata sandi tidak cocok.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerSchool({
        ...formData,
        admin_name: formData.principal_name.trim(),
      });
      if (!result.success) {
        setErrorMessage(result.error || 'Terjadi kesalahan saat mendaftarkan satuan pendidikan.');
      } else {
        setSuccessMessage(
          'Pendaftaran satuan pendidikan berhasil. Akun terintegrasi dengan konsol Super Admin dan Anda sedang dialihkan ke portal sekolah.'
        );
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Gagal memproses pendaftaran. Silakan coba kembali.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordsMatch =
    confirmPassword.length > 0 && formData.password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && formData.password !== confirmPassword;

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] w-full bg-slate-50 text-slate-900 flex flex-col lg:overflow-hidden font-sans antialiased">
      {/* Top Bar */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={onBackToLogin}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
        >
          <TutWuriLogo size={28} className="shrink-0" />
          <span className="text-base font-extrabold tracking-tight text-slate-900">
            SINTESA
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
          <span className="text-slate-900 whitespace-nowrap shrink-0">
            Registrasi Satuan Pendidikan
          </span>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onBackToLogin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Masuk</span>
          </button>
        </div>
      </header>

      {/* Main Single-Screen Enterprise Split */}
      <main className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 sm:px-8 py-4 lg:py-6 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Panel: Enterprise Onboarding Context */}
          <aside className="lg:col-span-4 bg-slate-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-sky-400 tracking-wide">
                  Aktivasi Workspace Multi-Tenant
                </p>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug [text-wrap:balance]">
                  Daftar Sekolah Baru
                </h1>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Lengkapi profil satuan pendidikan dan akun pengelola. Data langsung terhubung ke menu Sekolah &amp; Pengguna Super Admin.
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-800 text-xs">
                <div className="flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">01. Isolasi Data Per NPSN</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                      Ruang kerja sekolah terpisah otomatis berdasarkan NPSN, jenjang, status, dan kabupaten/kota.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2.5 border-t border-slate-800/80">
                  <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">02. Terintegrasi Super Admin</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                      Data sekolah dan status verifikasi langsung muncul di daftar Sekolah &amp; Pengguna pusat.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2.5 border-t border-slate-800/80">
                  <UserCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">03. Hitung Pengguna Otomatis</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                      Jumlah Pengguna dan Jumlah Peserta terisi otomatis saat sekolah memiliki pengawas atau peserta.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between gap-2">
              <span>SINTESA Asesmen Digital</span>
              <span>·</span>
              <span>Sinkron Supabase</span>
            </div>
          </aside>

          {/* Right Panel: Compact Single-Screen Registration Form */}
          <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-center">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Form Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                    Formulir Pendaftaran Sekolah Baru
                  </h2>
                  <p className="text-xs text-slate-500">
                    Seluruh kolom diisi dalam satu layar tanpa perpindahan halaman.
                  </p>
                </div>
                <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                  Semua kolom wajib diisi
                </span>
              </div>

              {/* Error / Success Alerts */}
              {errorMessage && (
                <div
                  role="alert"
                  className="px-3.5 py-2 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs font-medium text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs font-medium text-emerald-800"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* Section 1: Identitas Satuan Pendidikan */}
              <div className="pt-3.5 border-t border-slate-200 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-900">
                  Identitas Satuan Pendidikan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="reg-npsn"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      NPSN
                    </label>
                    <input
                      id="reg-npsn"
                      type="text"
                      inputMode="numeric"
                      name="npsn"
                      maxLength={8}
                      required
                      placeholder="8 digit angka"
                      value={formData.npsn}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono tabular-nums font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label
                      htmlFor="reg-school-name"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama Satuan Pendidikan
                    </label>
                    <input
                      id="reg-school-name"
                      type="text"
                      name="school_name"
                      required
                      placeholder="Contoh: SD Negeri 01 Nusantara"
                      value={formData.school_name}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="reg-education-level"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Jenjang
                    </label>
                    <select
                      id="reg-education-level"
                      name="education_level"
                      value={formData.education_level}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    >
                      <option value="SD">SD</option>
                      <option value="MI">MI</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="reg-school-type"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Status Sekolah
                    </label>
                    <select
                      id="reg-school-type"
                      name="school_type"
                      value={formData.school_type}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    >
                      <option value="negeri">Negeri</option>
                      <option value="swasta">Swasta</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Wilayah & Pimpinan Satuan Pendidikan */}
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-900">
                  Wilayah &amp; Pimpinan Satuan Pendidikan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="reg-city-regency"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kabupaten/Kota
                    </label>
                    <input
                      id="reg-city-regency"
                      type="text"
                      name="city_regency"
                      required
                      placeholder="Kota Jakarta Pusat"
                      value={formData.city_regency}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="reg-principal-name"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama Kepala Sekolah
                    </label>
                    <input
                      id="reg-principal-name"
                      type="text"
                      name="principal_name"
                      required
                      placeholder="Nama lengkap beserta gelar"
                      value={formData.principal_name}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="reg-principal-nip"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      NIP
                    </label>
                    <input
                      id="reg-principal-nip"
                      type="text"
                      name="principal_nip"
                      required
                      placeholder="197004121994031005 atau -"
                      value={formData.principal_nip || ''}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 placeholder:font-sans focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Kredensial Akses Admin Sekolah */}
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-900">
                  Kredensial Akses Admin Sekolah
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="reg-username"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      name="email"
                      required
                      autoComplete="username"
                      placeholder="admin.sdn01"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 placeholder:font-sans focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        required
                        autoComplete="new-password"
                        placeholder="Min. 6 karakter"
                        value={formData.password}
                        onChange={handleChange}
                        className="w-full min-h-[40px] pl-3 pr-10 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-hidden focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        tabIndex={-1}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="reg-confirm-password"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Konfirmasi Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        id="reg-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        placeholder="Ulangi kata sandi"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        className={`w-full min-h-[40px] pl-3 pr-10 py-1.5 text-sm text-slate-900 bg-white border rounded-lg placeholder:text-slate-400 focus:outline-hidden focus:ring-2 transition ${
                          passwordsMismatch
                            ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                            : 'border-slate-300 focus:border-sky-600 focus:ring-sky-600/15'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        tabIndex={-1}
                        aria-label={
                          showConfirmPassword
                            ? 'Sembunyikan konfirmasi kata sandi'
                            : 'Lihat konfirmasi kata sandi'
                        }
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {(passwordsMatch || passwordsMismatch) && (
                  <p
                    className={`text-xs font-medium ${
                      passwordsMatch ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {passwordsMatch
                      ? 'Kata sandi cocok'
                      : 'Konfirmasi kata sandi belum sesuai'}
                  </p>
                )}
              </div>

              {/* System Auto-Count Note & Submit Row */}
              <div className="pt-3.5 border-t border-slate-200 flex flex-col gap-3">
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Jumlah Pengguna dan Jumlah Peserta terisi otomatis oleh sistem pada menu Sekolah &amp; Pengguna Super Admin ketika sekolah sudah memiliki peserta.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    Sudah memiliki akun satuan pendidikan?{' '}
                    <button
                      type="button"
                      onClick={onBackToLogin}
                      className="font-semibold text-sky-700 hover:text-sky-800 hover:underline cursor-pointer"
                    >
                      Masuk di sini
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[42px] px-6 py-2 bg-sky-600 hover:bg-sky-700 active:bg-sky-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSubmitting ? 'Mendaftarkan Sekolah...' : 'Daftarkan Sekolah'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
};
