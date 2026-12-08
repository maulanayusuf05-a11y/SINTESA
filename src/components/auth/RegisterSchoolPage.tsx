import React, { useState } from 'react';
import { useAuth, RegisterSchoolData } from '../../contexts/AuthContext';
import { compressLogoImage } from '../../lib/imageUtils';
import { TutWuriLogo } from '../common/TutWuriLogo';
import {
  Building2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  User,
  Mail,
  Phone,
  Lock,
  Upload,
  RotateCcw,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react';

interface RegisterSchoolPageProps {
  onBackToLogin: () => void;
}

type StepNumber = 1 | 2 | 3;

const STEPS: { id: StepNumber; label: string }[] = [
  { id: 1, label: 'Identitas Sekolah' },
  { id: 2, label: 'Pimpinan & Logo' },
  { id: 3, label: 'Akun Admin' },
];

export const RegisterSchoolPage: React.FC<RegisterSchoolPageProps> = ({ onBackToLogin }) => {
  const { registerSchool } = useAuth();

  const [currentStep, setCurrentStep] = useState<StepNumber>(1);
  const [formData, setFormData] = useState<RegisterSchoolData>({
    school_name: '',
    npsn: '',
    education_level: 'SD',
    school_type: 'negeri',
    address: '',
    principal_name: '',
    principal_nip: '',
    academic_year: '2025/2026',
    logo_url: '',
    admin_name: '',
    email: '',
    phone: '',
    password: '',
  });

  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errorMessage) setErrorMessage(null);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage('File logo harus berupa gambar (PNG, JPG, SVG, atau WEBP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('Ukuran logo maksimal 2 MB.');
      return;
    }
    try {
      const compressed = await compressLogoImage(file);
      setErrorMessage(null);
      setFormData((prev) => ({ ...prev, logo_url: compressed }));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Gagal memproses gambar logo.');
    }
  };

  const validateStep = (step: StepNumber): string | null => {
    if (step === 1) {
      if (!formData.school_name.trim()) return 'Nama Sekolah wajib diisi.';
      if (!/^\d{8}$/.test(formData.npsn.trim())) {
        return 'NPSN harus berupa 8 digit angka sesuai pangkalan data Dapodik.';
      }
      if (!formData.academic_year.trim()) return 'Tahun Pelajaran wajib diisi.';
      if (!formData.address.trim()) return 'Alamat Sekolah wajib diisi.';
      return null;
    }
    if (step === 2) {
      if (!formData.principal_name.trim()) return 'Nama Kepala Sekolah wajib diisi.';
      return null;
    }
    if (step === 3) {
      if (!formData.admin_name.trim()) return 'Nama Admin Sekolah pengelola wajib diisi.';
      if (!formData.phone.trim()) return 'Nomor Telepon / WhatsApp wajib diisi.';
      if (!formData.email.trim()) return 'Username / Email login wajib diisi.';
      if (formData.password.length < 6) return 'Kata sandi minimal 6 karakter.';
      if (formData.password !== confirmPassword) return 'Konfirmasi kata sandi tidak cocok.';
      if (!agreedToTerms) return 'Centang pernyataan persetujuan pendaftaran terlebih dahulu.';
      return null;
    }
    return null;
  };

  const handleNextStep = () => {
    setErrorMessage(null);
    const err = validateStep(currentStep);
    if (err) {
      setErrorMessage(err);
      return;
    }
    if (currentStep < 3) {
      setCurrentStep((prev) => (prev + 1) as StepNumber);
    }
  };

  const handlePrevStep = () => {
    setErrorMessage(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as StepNumber);
    }
  };

  const handleStepTabClick = (targetStep: StepNumber) => {
    setErrorMessage(null);
    if (targetStep <= currentStep) {
      setCurrentStep(targetStep);
      return;
    }
    // Validate sequential steps up to target
    for (let s = currentStep; s < targetStep; s++) {
      const err = validateStep(s as StepNumber);
      if (err) {
        setErrorMessage(err);
        return;
      }
    }
    setCurrentStep(targetStep);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (currentStep < 3) {
      handleNextStep();
      return;
    }

    for (const s of [1, 2, 3] as StepNumber[]) {
      const err = validateStep(s);
      if (err) {
        setCurrentStep(s);
        setErrorMessage(err);
        return;
      }
    }

    setIsSubmitting(true);
    const result = await registerSchool(formData);
    setIsSubmitting(false);

    if (!result.success) {
      setErrorMessage(result.error || 'Terjadi kesalahan saat mendaftarkan sekolah.');
    } else {
      setSuccessMessage(
        'Pendaftaran sekolah berhasil! Anda otomatis dialihkan ke Portal Admin Sekolah.'
      );
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#fcfdfe] relative overflow-x-hidden flex flex-col justify-center py-4 px-4 sm:px-6 lg:px-8">
      {/* Subtle Background Accents aligned with Login Page */}
      <div className="fixed -bottom-28 -left-24 pointer-events-none z-0 opacity-85">
        <div className="w-[300px] h-[300px] bg-[#7bc0f7]/35 rounded-[3rem] -rotate-[24deg]"></div>
      </div>
      <div className="fixed -top-24 -right-24 pointer-events-none z-0 opacity-50">
        <div className="w-[260px] h-[260px] bg-[#1976d2]/10 rounded-[3rem] rotate-12"></div>
      </div>

      <div className="relative z-10 max-w-3xl w-full mx-auto flex flex-col gap-3">
        {/* Top Row: Back button + Step Indicator */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToLogin}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700 bg-white px-3.5 py-2 rounded-lg border border-slate-200 transition whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Halaman Masuk</span>
          </button>

          <span className="text-xs font-semibold text-slate-500 tabular-nums whitespace-nowrap">
            Langkah {currentStep} dari 3
          </span>
        </div>

        {/* Single-Screen Card Container */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          {/* Compact Header */}
          <div className="bg-[#1b365d] px-6 py-4 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                  Pendaftaran Sekolah Baru (SD / MI)
                </h1>
                <p className="text-xs text-blue-100 truncate">
                  SINTESA · Sistem Informasi Tes dan Asesmen Multi-Tenant
                </p>
              </div>
            </div>
          </div>

          {/* Stepper Navigation Bar */}
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-3 gap-2">
            {STEPS.map((step) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleStepTabClick(step.id)}
                  className={`flex items-center justify-center sm:justify-start gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isCompleted
                      ? 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
                      : 'bg-white text-slate-500 border border-slate-200 hover:text-slate-800'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold font-mono tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : isCompleted
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3 h-3" /> : step.id}
                  </span>
                  <span className="truncate hidden sm:inline">{step.label}</span>
                </button>
              );
            })}
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 flex flex-col justify-between gap-4">
            {/* Inline Feedback Alerts */}
            {errorMessage && (
              <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2.5 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* =============================================================== */}
            {/* STEP 1: IDENTITAS SEKOLAH                                       */}
            {/* =============================================================== */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    1. Identitas Satuan Pendidikan
                  </h2>
                  <span className="text-[11px] text-slate-400">Wajib diisi (*)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Nama Sekolah <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="school_name"
                      placeholder="Contoh: SD Negeri 01 Nusantara"
                      value={formData.school_name}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      NPSN (8 Digit) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="npsn"
                      maxLength={8}
                      placeholder="Contoh: 20101001"
                      value={formData.npsn}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono tabular-nums font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Jenjang</label>
                      <select
                        name="education_level"
                        value={formData.education_level}
                        onChange={handleChange}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="SD">SD</option>
                        <option value="MI">MI</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Status</label>
                      <select
                        name="school_type"
                        value={formData.school_type}
                        onChange={handleChange}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="negeri">Negeri</option>
                        <option value="swasta">Swasta</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Tahun Pelajaran <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="academic_year"
                      list="register-tahun-pelajaran-list"
                      placeholder="Contoh: 2025/2026"
                      value={formData.academic_year}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono tabular-nums font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                    <datalist id="register-tahun-pelajaran-list">
                      <option value="2024/2025" />
                      <option value="2025/2026" />
                      <option value="2026/2027" />
                    </datalist>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">
                      Alamat Sekolah <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      name="address"
                      placeholder="Masukkan alamat lengkap satuan pendidikan..."
                      value={formData.address}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STEP 2: PIMPINAN & LOGO SEKOLAH                                 */}
            {/* =============================================================== */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    2. Pimpinan &amp; Logo Satuan Pendidikan
                  </h2>
                  <span className="text-[11px] text-slate-400">Wajib diisi (*)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Nama Kepala Sekolah <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="principal_name"
                      placeholder="Nama lengkap beserta gelar"
                      value={formData.principal_name}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      NIP Kepala Sekolah
                    </label>
                    <input
                      type="text"
                      name="principal_nip"
                      placeholder="Contoh: 197004121994031005 (opsional)"
                      value={formData.principal_nip || ''}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono tabular-nums text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2 pt-1">
                    <label className="block text-slate-700 font-semibold mb-2">
                      Logo Sekolah (Opsional)
                    </label>
                    <div className="flex items-center gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                        {formData.logo_url ? (
                          <img
                            src={formData.logo_url}
                            alt="Preview Logo Sekolah"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <TutWuriLogo size={46} />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="text-slate-700 font-semibold truncate">
                          {formData.logo_url
                            ? 'Logo kustom sekolah aktif'
                            : 'Menggunakan logo default Tut Wuri Handayani'}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Format PNG, JPG, SVG, atau WEBP (maks. 2 MB). Dapat diubah kapan saja setelah masuk.
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-semibold cursor-pointer transition whitespace-nowrap">
                            <Upload className="w-3.5 h-3.5 text-blue-600" />
                            <span>Pilih Logo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleLogoUpload}
                              className="hidden"
                            />
                          </label>
                          {formData.logo_url && (
                            <button
                              type="button"
                              onClick={() => setFormData((prev) => ({ ...prev, logo_url: '' }))}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-semibold transition whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Reset Default</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STEP 3: AKUN ADMIN SEKOLAH & KONFIRMASI                         */}
            {/* =============================================================== */}
            {currentStep === 3 && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    3. Akun Admin Sekolah &amp; Konfirmasi
                  </h2>
                  <span className="text-[11px] text-slate-400">Wajib diisi (*)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nama Admin / Operator <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        name="admin_name"
                        placeholder="Nama penanggung jawab"
                        value={formData.admin_name}
                        onChange={handleChange}
                        className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      No. Telepon / WhatsApp <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="tel"
                        name="phone"
                        placeholder="0812xxxxxxxx"
                        value={formData.phone}
                        onChange={handleChange}
                        className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Username / Email Login Sekolah <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        name="email"
                        placeholder="admin.sdn@kemdikbud.id"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Kata Sandi <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        placeholder="Minimal 6 karakter"
                        value={formData.password}
                        onChange={handleChange}
                        className="w-full pl-9 pr-9 py-2 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        tabIndex={-1}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 transition"
                        title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Konfirmasi Kata Sandi <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder="Ulangi kata sandi"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        className={`w-full pl-9 pr-9 py-2 border rounded-lg focus:outline-hidden focus:ring-2 ${
                          confirmPassword && formData.password !== confirmPassword
                            ? 'border-red-300 focus:ring-red-500'
                            : 'border-slate-300 focus:ring-blue-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        tabIndex={-1}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 transition"
                        title={showConfirmPassword ? 'Sembunyikan konfirmasi' : 'Lihat konfirmasi'}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {confirmPassword && (
                      <span
                        className={`text-[10px] mt-0.5 block font-medium ${
                          formData.password === confirmPassword ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {formData.password === confirmPassword
                          ? 'Kata sandi cocok'
                          : 'Konfirmasi kata sandi tidak cocok'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Terms Agreement */}
                <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedToTerms}
                    onChange={(e) => {
                      setAgreedToTerms(e.target.checked);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    Saya menyatakan data pendaftaran sekolah ini benar dan sah serta bersedia mengelola akun ujian sesuai ketentuan evaluasi pendidikan jenjang Sekolah Dasar.
                  </span>
                </label>
              </div>
            )}

            {/* Wizard Footer Navigation */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
              {currentStep === 1 ? (
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition whitespace-nowrap shrink-0"
                >
                  Sudah punya akun? Masuk
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
              )}

              {currentStep < 3 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition whitespace-nowrap shrink-0"
                >
                  <span>Selanjutnya</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isSubmitting ? (
                    'Memproses Registrasi...'
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Daftarkan Sekolah</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
