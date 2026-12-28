import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Gift,
  GraduationCap,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Wrench,
} from 'lucide-react';
import type { AppView, SiteSettings } from '../../types/cms';
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from '../../lib/formatters';

interface RegisterFreeViewProps {
  settings: SiteSettings;
  user: User | null;
  onNavigate: (view: AppView) => void;
  onSignIn: () => Promise<void>;
  onSubmitInquiry: (payload: {
    name: string;
    whatsapp: string;
    email: string;
    topic: string;
    message: string;
  }) => Promise<void>;
}

const ROLE_OPTIONS = [
  'Pelaku UMKM / Pemilik Usaha',
  'Pemula / Pelajar / Mahasiswa',
  'Freelancer / Konten Kreator',
  'Karyawan / Profesional',
  'Lainnya',
] as const;

const INTEREST_OPTIONS = [
  'Akses Bonus & Template Gratis',
  'Belajar Digital Marketing & AI',
  'Pembuatan Website & Tools UMKM',
  'Kelas & eCourse Online',
  'Konsultasi Transformasi Digital',
] as const;

const BENEFITS = [
  {
    icon: Gift,
    title: 'Extra Bonus Gratis Member',
    desc: 'Template, panduan praktis, dan aset digital siap pakai langsung terbuka di Dashboard setelah masuk.',
  },
  {
    icon: Wrench,
    title: 'Tools UMKM & Prompt AI',
    desc: 'Akses Kalkulator Keuangan Gen Z, Kalkulator HPP UMKM, dan koleksi Prompt AI pilihan tanpa biaya.',
  },
  {
    icon: GraduationCap,
    title: 'Preview Kelas & Info Zoominar',
    desc: 'Tonton preview Materi 1 seluruh eCourse dan dapatkan jadwal kelas online gratis terbaru.',
  },
  {
    icon: ShieldCheck,
    title: 'Pendampingan Membumi',
    desc: 'Materi dan update dikirim dengan bahasa sederhana tanpa jargon rumit dan bebas spam.',
  },
] as const;

export function RegisterFreeView({
  settings,
  user,
  onNavigate,
  onSignIn,
  onSubmitInquiry,
}: RegisterFreeViewProps) {
  const [name, setName] = useState(user?.displayName || '');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [role, setRole] = useState<string>(ROLE_OPTIONS[0]);
  const [interest, setInterest] = useState<string>(INTEREST_OPTIONS[0]);
  const [city, setCity] = useState('');
  const [goal, setGoal] = useState('');
  const [agreed, setAgreed] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedData, setSubmittedData] = useState<{
    name: string;
    whatsapp: string;
    email: string;
    role: string;
    interest: string;
    city: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanWa = whatsapp.trim();
    const cleanEmail = email.trim();
    const cleanCity = city.trim();
    const cleanGoal = goal.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Nama lengkap wajib diisi (minimal 2 karakter).');
      return;
    }

    const waDigits = normalizeWhatsAppNumber(cleanWa);
    if (waDigits.length < 9 || waDigits.length > 15) {
      setErrorMsg('Nomor WhatsApp tidak valid. Contoh: 081234567890.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Alamat email aktif wajib diisi dengan format yang benar.');
      return;
    }

    if (!agreed) {
      setErrorMsg('Centang persetujuan terlebih dahulu untuk melanjutkan pendaftaran.');
      return;
    }

    const messageParts = [
      `Pendaftaran Gratis Member Radena Digital`,
      `Peran: ${role}`,
      ...(cleanCity ? [`Domisili: ${cleanCity}`] : []),
      `Minat: ${interest}`,
      ...(cleanGoal ? [`Tujuan: ${cleanGoal}`] : []),
    ];
    const composedMessage = messageParts.join(' | ').slice(0, 600);

    setSubmitting(true);
    try {
      await onSubmitInquiry({
        name: cleanName.slice(0, 80),
        whatsapp: cleanWa.slice(0, 30),
        email: cleanEmail.slice(0, 160),
        topic: `Daftar Gratis — ${interest}`.slice(0, 120),
        message: composedMessage,
      });

      setSubmittedData({
        name: cleanName,
        whatsapp: cleanWa,
        email: cleanEmail,
        role,
        interest,
        city: cleanCity,
      });
    } catch {
      setErrorMsg('Gagal mengirim pendaftaran. Periksa koneksi internet Anda lalu coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  const waAdminNumber = normalizeWhatsAppNumber(settings.whatsappNumber || '6282297658084');
  const waConfirmUrl = submittedData
    ? buildWhatsAppUrl(
        waAdminNumber,
        [
          'Halo Admin Radena Digital, saya sudah mengisi *Form Daftar Gratis*:',
          `• Nama: ${submittedData.name}`,
          `• WhatsApp: ${submittedData.whatsapp}`,
          `• Email: ${submittedData.email}`,
          `• Peran: ${submittedData.role}`,
          `• Minat: ${submittedData.interest}`,
          ...(submittedData.city ? [`• Domisili: ${submittedData.city}`] : []),
          '',
          'Mohon info akses bonus gratis & update selanjutnya ya. Terima kasih!',
        ].join('\n')
      ) || ''
    : '';

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      {/* Page Intro */}
      <div className="max-w-[70ch] space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#B91C1C] uppercase tracking-wider">
          <UserPlus className="w-4 h-4 shrink-0" />
          Pendaftaran Komunitas &amp; Member
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#0F2242] leading-[1.12] tracking-tight">
          Daftar Gratis di Radena Digital
        </h1>
        <p className="text-sm sm:text-base text-[#475569] leading-[1.75]">
          Isi data singkat di bawah untuk mendapatkan akses <strong className="text-[#0F172A]">Extra Bonus gratis</strong>, update jadwal kelas online, kupon promo khusus member, dan panduan transformasi digital praktis untuk UMKM maupun pemula.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Value Proposition */}
        <aside className="lg:col-span-5 bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
          <div className="triad-rule w-full" aria-hidden="true" />
          <div className="p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                100% Gratis · Tanpa Biaya Langganan
              </p>
              <h2 className="font-serif text-2xl font-semibold leading-snug">
                Keuntungan Menjadi Member
              </h2>
            </div>

            <ul className="space-y-5">
              {BENEFITS.map(({ icon: Icon, title, desc }) => (
                <li key={title} className="flex items-start gap-3.5">
                  <div className="w-9 h-9 bg-[#163366] border border-[#2563EB]/50 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-[#FACC15]" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-white">{title}</h3>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{desc}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="pt-5 border-t border-[#2563EB]/40 space-y-3">
              <p className="text-xs text-[#CBD5E1]">
                {user
                  ? `Anda sudah masuk sebagai ${user.displayName || user.email}.`
                  : 'Ingin langsung membuka Dashboard & Extra Bonus sekarang?'}
              </p>
              {user ? (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors cursor-pointer"
                >
                  Buka Dashboard Member
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors cursor-pointer"
                >
                  Masuk Cepat dengan Google
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Right Column: Registration Form */}
        <div className="lg:col-span-7 bg-white border border-[#D9E1EC] overflow-hidden">
          <div className="h-1 bg-[#B91C1C]" aria-hidden="true" />
          <div className="p-6 sm:p-8">
            {submittedData ? (
              <div className="space-y-6 py-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[#F0FDF4] border border-[#86EFAC] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6 text-[#15803D]" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                      Pendaftaran Berhasil
                    </p>
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F2242]">
                      Terima kasih, {submittedData.name}!
                    </h2>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      Data pendaftaran gratis Anda sudah tercatat di sistem Radena Digital. Lanjutkan dengan masuk menggunakan akun Google untuk langsung mengakses <strong>Extra Bonus</strong> dan <strong>Tools</strong> di Dashboard.
                    </p>
                  </div>
                </div>

                <dl className="bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#64748B]">WhatsApp</dt>
                    <dd className="font-mono font-semibold text-[#0F172A] mt-0.5">{submittedData.whatsapp}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Email</dt>
                    <dd className="font-mono font-semibold text-[#0F172A] mt-0.5 break-all">{submittedData.email}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Peran</dt>
                    <dd className="font-semibold text-[#0F172A] mt-0.5">{submittedData.role}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Minat Utama</dt>
                    <dd className="font-semibold text-[#0F172A] mt-0.5">{submittedData.interest}</dd>
                  </div>
                </dl>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
                    >
                      Buka Dashboard Member
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
                    >
                      Masuk Google &amp; Klaim Bonus
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <a
                    href={waConfirmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    Konfirmasi via WhatsApp
                  </a>
                </div>

                <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => onNavigate('tools')}
                    className="font-semibold text-[#1D4ED8] hover:text-[#0F2242] transition-colors cursor-pointer"
                  >
                    Coba Tools &amp; Kalkulator Gratis →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedData(null);
                      setWhatsapp('');
                      setCity('');
                      setGoal('');
                    }}
                    className="text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
                  >
                    Daftar dengan data lain
                  </button>
                </div>
              </div>
            ) : (
              <form id="form-daftar-gratis" onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="space-y-1">
                  <h2 className="font-serif text-2xl font-semibold text-[#0F2242]">
                    Form Daftar Gratis
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Kolom bertanda <span className="text-[#B91C1C] font-bold">*</span> wajib diisi. Data Anda dijaga kerahasiaannya dan hanya digunakan untuk layanan Radena Digital.
                  </p>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="bg-[#FEF2F2] border border-[#FECACA] border-l-4 border-l-[#B91C1C] px-4 py-3 text-xs font-medium text-[#991B1B]"
                  >
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-name" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                      Nama Lengkap <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full px-3.5 py-2.5 text-sm bg-white text-[#0F172A] placeholder:text-[#94A3B8] border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-wa" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                      Nomor WhatsApp Aktif <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="reg-wa"
                      type="tel"
                      required
                      maxLength={25}
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="081234567890"
                      className="w-full px-3.5 py-2.5 text-sm bg-white text-[#0F172A] placeholder:text-[#94A3B8] border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                      Alamat Email Aktif <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-white text-[#0F172A] placeholder:text-[#94A3B8] border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-role" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                      Status / Peran Anda
                    </label>
                    <select
                      id="reg-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white text-[#0F172A] border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none cursor-pointer"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="reg-interest" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                      Minat Utama
                    </label>
                    <select
                      id="reg-interest"
                      value={interest}
                      onChange={(e) => setInterest(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white text-[#0F172A] border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none cursor-pointer"
                    >
                      {INTEREST_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="reg-city" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                      Kota / Domisili <span className="text-[#64748B] font-normal">(opsional)</span>
                    </label>
                    <input
                      id="reg-city"
                      type="text"
                      maxLength={60}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Contoh: Bogor, Bandung, Surabaya"
                      className="w-full px-3.5 py-2.5 text-sm bg-white text-[#0F172A] placeholder:text-[#94A3B8] border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="reg-goal" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                      Kebutuhan atau Tujuan Anda <span className="text-[#64748B] font-normal">(opsional)</span>
                    </label>
                    <textarea
                      id="reg-goal"
                      rows={3}
                      maxLength={320}
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      placeholder="Ceritakan singkat usaha atau keterampilan digital yang ingin Anda tingkatkan..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white text-[#0F172A] placeholder:text-[#94A3B8] border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none resize-y"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#475569] cursor-pointer leading-relaxed">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 accent-[#0F2242] shrink-0"
                  />
                  <span>
                    Saya bersedia menerima informasi akses bonus gratis, jadwal kelas online/Zoominar, dan update edukasi digital dari Radena Digital melalui WhatsApp atau email.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 text-sm font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>{submitting ? 'Menyimpan Pendaftaran...' : 'Daftar Gratis Sekarang'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
