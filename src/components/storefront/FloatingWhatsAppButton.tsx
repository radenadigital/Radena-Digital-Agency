import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, Send, X } from 'lucide-react';
import type { Product } from '../../types/cms';
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from '../../lib/formatters';

interface FloatingWhatsAppButtonProps {
  whatsappNumber?: string;
  products?: Product[];
  defaultName?: string;
  defaultEmail?: string;
  onSubmitInquiry?: (payload: {
    name: string;
    whatsapp: string;
    email: string;
    topic: string;
    message: string;
  }) => Promise<void>;
}

const GENERAL_TOPICS = [
  'Konsultasi Umum',
  'E-Book Interaktif',
  'E-Course',
  'Tools & Utilitas',
  'Jasa Website UMKM',
  'Konfirmasi / Status Pesanan',
];

export function FloatingWhatsAppButton({
  whatsappNumber,
  products = [],
  defaultName = '',
  defaultEmail = '',
  onSubmitInquiry,
}: FloatingWhatsAppButtonProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState(defaultEmail);
  const [topic, setTopic] = useState(GENERAL_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [sentNotice, setSentNotice] = useState(false);
  const [copied, setCopied] = useState(false);

  const normalizedAdminWa = normalizeWhatsAppNumber(whatsappNumber);

  // Pre-fill name/email when user signs in and fields are still empty
  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
  }, [defaultName, name]);

  useEffect(() => {
    if (defaultEmail && !email) setEmail(defaultEmail);
  }, [defaultEmail, email]);

  // Close with Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const productTitles = useMemo(
    () => products.map((p) => p.title).filter(Boolean).slice(0, 12),
    [products]
  );

  const formattedMessage = useMemo(() => {
    const cleanName = name.trim();
    const cleanWa = whatsapp.trim();
    const cleanEmail = email.trim();
    const cleanMsg = message.trim();

    return [
      'Halo Admin Radena Digital, saya ingin bertanya:',
      '',
      cleanName ? `Nama: ${cleanName}` : '',
      cleanWa ? `No. WhatsApp: ${cleanWa}` : '',
      cleanEmail ? `Email: ${cleanEmail}` : '',
      `Topik: ${topic}`,
      '',
      'Pertanyaan:',
      cleanMsg || '-',
    ]
      .filter((line, idx, arr) => {
        if (line !== '') return true;
        return idx > 0 && arr[idx - 1] !== '';
      })
      .join('\n');
  }, [name, whatsapp, email, topic, message]);

  const waUrl = buildWhatsAppUrl(whatsappNumber, formattedMessage);
  const isFormReady = name.trim().length >= 2 && message.trim().length >= 5;

  if (!normalizedAdminWa || normalizedAdminWa.length < 8) return null;

  const handleContinueClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setErrorMsg('');
    if (name.trim().length < 2) {
      e.preventDefault();
      setErrorMsg('Mohon isi nama Anda (minimal 2 karakter).');
      return;
    }
    if (message.trim().length < 5) {
      e.preventDefault();
      setErrorMsg('Mohon tulis pertanyaan singkat (minimal 5 karakter).');
      return;
    }
    const cleanWa = whatsapp.trim();
    const cleanEmail = email.trim();
    if (cleanWa && normalizeWhatsAppNumber(cleanWa).length < 8) {
      e.preventDefault();
      setErrorMsg('Nomor WhatsApp kurang lengkap (minimal 8 digit) atau kosongkan jika tidak diisi.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      e.preventDefault();
      setErrorMsg('Format email belum valid atau kosongkan jika tidak diisi.');
      return;
    }
    if (onSubmitInquiry) {
      void onSubmitInquiry({
        name: name.trim().slice(0, 80),
        whatsapp: cleanWa.slice(0, 30),
        email: cleanEmail.slice(0, 160),
        topic: topic.slice(0, 120),
        message: message.trim().slice(0, 600),
      }).catch(() => {
        // Non-blocking: WhatsApp link still proceeds even if lead capture fails offline
      });
    }
    setSentNotice(true);
  };

  const handleCopyMessage = async () => {
    if (!isFormReady) {
      setErrorMsg('Isi nama dan pertanyaan terlebih dahulu sebelum menyalin pesan.');
      return;
    }
    setErrorMsg('');
    try {
      await navigator.clipboard.writeText(formattedMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard optional
    }
  };

  const handleReset = () => {
    setMessage('');
    setErrorMsg('');
    setSentNotice(false);
    setCopied(false);
  };

  return (
    <div className="no-print">
      {/* Floating Form Panel */}
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Form Tanya Admin"
          className="fixed bottom-[76px] right-5 z-40 w-[calc(100vw-2.5rem)] max-w-[360px] bg-white border border-[#D9E1EC] shadow-2xl overflow-hidden"
        >
          <div className="triad-rule w-full" aria-hidden="true" />

          {/* Header */}
          <div className="bg-[#0F2242] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-[#2563EB]/40">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/assets/aistudio/radena-digital-mark-transparent.png"
                alt="Radena Digital"
                className="w-8 h-8 object-contain shrink-0 select-none"
              />
              <div className="min-w-0">
                <h3 className="font-serif text-base font-semibold leading-tight text-white">Tanya Admin</h3>
                <p className="text-[11px] text-[#FACC15] truncate">Lanjut otomatis ke WhatsApp</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup form Tanya Admin"
              className="w-8 h-8 flex items-center justify-center text-[#E2E8F0] hover:text-[#FACC15] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Body */}
          <div className="p-5 bg-[#F6F8FB] space-y-3.5 max-h-[65vh] overflow-y-auto">
            <div>
              <label htmlFor="wa-inquiry-name" className="block text-xs font-medium text-[#334155] mb-1">
                Nama Lengkap <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="wa-inquiry-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                  if (sentNotice) setSentNotice(false);
                }}
                placeholder="Contoh: Budi Santoso"
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="wa-inquiry-whatsapp" className="block text-xs font-medium text-[#334155] mb-1">
                No. WhatsApp (Opsional)
              </label>
              <input
                id="wa-inquiry-whatsapp"
                type="tel"
                inputMode="tel"
                maxLength={30}
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(e.target.value);
                  if (errorMsg) setErrorMsg('');
                  if (sentNotice) setSentNotice(false);
                }}
                placeholder="Contoh: 081234567890"
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="wa-inquiry-email" className="block text-xs font-medium text-[#334155] mb-1">
                Email (Opsional)
              </label>
              <input
                id="wa-inquiry-email"
                type="email"
                maxLength={160}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg('');
                  if (sentNotice) setSentNotice(false);
                }}
                placeholder="Contoh: email@domain.id"
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="wa-inquiry-topic" className="block text-xs font-medium text-[#334155] mb-1">
                Topik / Produk
              </label>
              <select
                id="wa-inquiry-topic"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  if (sentNotice) setSentNotice(false);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                <optgroup label="Kategori Layanan">
                  {GENERAL_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </optgroup>
                {productTitles.length > 0 && (
                  <optgroup label="Produk di Katalog">
                    {productTitles.map((title) => (
                      <option key={title} value={`Produk: ${title}`}>
                        {title}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="wa-inquiry-message" className="block text-xs font-medium text-[#334155] mb-1">
                Pertanyaan Anda <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                id="wa-inquiry-message"
                rows={3}
                maxLength={600}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (errorMsg) setErrorMsg('');
                  if (sentNotice) setSentNotice(false);
                }}
                placeholder="Tulis pertanyaan singkat seputar produk, harga, promo, atau layanan..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none resize-none"
              />
              <p className="text-[11px] text-[#64748B] mt-1 font-mono tabular-nums text-right">
                {message.length}/600
              </p>
            </div>

            {errorMsg && (
              <p className="text-[11px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-2">
                {errorMsg}
              </p>
            )}

            {sentNotice && (
              <div className="text-[11px] text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 flex items-center justify-between gap-2">
                <span>Pesan terbuka di WhatsApp.</span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="font-semibold underline underline-offset-2 hover:text-[#15803D] whitespace-nowrap cursor-pointer"
                >
                  Tanya Lagi
                </button>
              </div>
            )}

            <div className="space-y-2 pt-1">
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleContinueClick}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white transition-colors ${
                    isFormReady
                      ? 'bg-[#15803D] hover:bg-[#166534] cursor-pointer'
                      : 'bg-[#15803D]/70 hover:bg-[#15803D]/80 cursor-pointer'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  Lanjut ke WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleCopyMessage()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-[11px] font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Pesan Tersalin' : 'Salin Format Pesan'}
              </button>
            </div>

            <p className="text-[11px] text-[#64748B] text-center font-mono">
              WhatsApp Admin: +{normalizedAdminWa}
            </p>
          </div>
        </section>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Tutup form Tanya Admin' : 'Buka form Tanya Admin via WhatsApp'}
        className={`fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 sm:px-4 sm:py-2.5 text-white text-xs font-semibold shadow-lg transition-colors cursor-pointer ${
          open ? 'bg-[#0F2242] hover:bg-[#163366]' : 'bg-[#15803D] hover:bg-[#166534]'
        }`}
      >
        {open ? (
          <>
            <X className="w-4 h-4 shrink-0 text-[#FACC15]" />
            <span className="whitespace-nowrap">Tutup</span>
          </>
        ) : (
          <>
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Tanya Admin</span>
          </>
        )}
      </button>
    </div>
  );
}
