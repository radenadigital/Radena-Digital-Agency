import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MoreVertical,
  Share,
  Smartphone,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PwaInstallGuideSection() {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="panduan-install-pwa"
      aria-labelledby="panduan-pwa-heading"
      className="bg-white border border-[#D9E1EC] scroll-mt-24 overflow-hidden"
    >
      <div className="triad-rule w-full" aria-hidden="true" />

      {/* Module Header */}
      <div className="p-6 sm:p-8 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4 max-w-[60ch]">
          <img
            src="/pwa-192x192.png"
            alt="Ikon Aplikasi Radena Digital"
            className="w-12 h-12 sm:w-14 sm:h-14 border border-[#0F2242]/15 shrink-0 bg-[#01174D]"
          />
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] uppercase tracking-wider">
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              Panduan Instalasi PWA
            </p>
            <h2
              id="panduan-pwa-heading"
              className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F2242] leading-tight"
            >
              Pasang Radena Digital ke Beranda HP
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Simpan Radena Digital langsung di layar utama Android atau iPhone agar bisa dibuka sekali sentuh layaknya aplikasi, tanpa perlu mengunduh lewat Play Store atau App Store.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isInstalled ? (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Sudah Terpasang di Perangkat Ini</span>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Install Aplikasi Sekarang</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 border border-[#CBD5E1] bg-white text-[#0F2242] hover:border-[#1D4ED8] hover:bg-[#F8FAFC] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#15803D] shrink-0" />
                <span className="text-[#15803D]">Link Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" />
                <span>Salin Link</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Side-by-Side Platform Guides */}
      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
        {/* Android Card */}
        <article
          className={`p-6 sm:p-8 flex flex-col gap-5 ${
            isAndroid && !isInstalled ? 'bg-[#F8FAFF]' : 'bg-white'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                Android · Google Chrome
              </p>
              <h3 className="font-serif text-xl font-semibold text-[#0F2242]">
                Cara Pasang di HP Android
              </h3>
            </div>
            {isAndroid && !isInstalled && (
              <span className="text-[11px] font-bold text-[#1D4ED8] border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 whitespace-nowrap">
                Perangkat Anda
              </span>
            )}
          </div>

          <ol className="space-y-4 text-sm text-[#334155]">
            <li className="flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-[#FACC15] bg-[#0F2242] w-7 h-7 flex items-center justify-center shrink-0 mt-0.5">
                01
              </span>
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-semibold text-[#0F172A]">Buka langsung di browser Chrome</p>
                <p className="text-xs text-[#475569]">
                  Jika link dibuka dari WhatsApp, Google App, atau tab pratinjau (tanda <strong>X</strong> di kiri atas), tekan titik tiga{' '}
                  <MoreVertical className="w-3.5 h-3.5 inline align-text-bottom text-[#0F2242]" /> lalu pilih{' '}
                  <strong className="inline-flex items-center gap-1">
                    <ExternalLink className="w-3 h-3 inline" /> Buka di browser Chrome
                  </strong>
                  .
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-[#FACC15] bg-[#0F2242] w-7 h-7 flex items-center justify-center shrink-0 mt-0.5">
                02
              </span>
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-semibold text-[#0F172A]">Tekan menu titik tiga (⋮)</p>
                <p className="text-xs text-[#475569]">
                  Setelah terbuka penuh di Chrome, ketuk tombol menu di pojok kanan atas layar.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-[#FACC15] bg-[#0F2242] w-7 h-7 flex items-center justify-center shrink-0 mt-0.5">
                03
              </span>
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-semibold text-[#0F172A]">Pilih Instal aplikasi</p>
                <p className="text-xs text-[#475569]">
                  Ketuk <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu konfirmasi <strong>Instal</strong>. Ikon Radena Digital otomatis muncul di beranda HP.
                </p>
              </div>
            </li>
          </ol>

          <div className="mt-auto bg-[#FEFCE8] border border-[#FDE047] border-l-4 border-l-[#EAB308] px-3.5 py-2.5 text-xs text-[#713F12] flex items-start gap-2 leading-relaxed">
            <Sparkles className="w-3.5 h-3.5 text-[#A16207] shrink-0 mt-0.5" />
            <span>
              <strong>Menu tidak muncul?</strong> Pastikan tidak membuka di dalam tab pratinjau aplikasi lain (Custom Tab) atau mode Samaran (Incognito).
            </span>
          </div>
        </article>

        {/* iOS Card */}
        <article
          className={`p-6 sm:p-8 flex flex-col gap-5 ${
            isIOS && !isInstalled ? 'bg-[#F8FAFF]' : 'bg-white'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                iOS · Safari
              </p>
              <h3 className="font-serif text-xl font-semibold text-[#0F2242]">
                Cara Pasang di iPhone / iPad
              </h3>
            </div>
            {isIOS && !isInstalled && (
              <span className="text-[11px] font-bold text-[#1D4ED8] border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 whitespace-nowrap">
                Perangkat Anda
              </span>
            )}
          </div>

          <ol className="space-y-4 text-sm text-[#334155]">
            <li className="flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-white bg-[#1D4ED8] w-7 h-7 flex items-center justify-center shrink-0 mt-0.5">
                01
              </span>
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-semibold text-[#0F172A]">Pastikan dibuka lewat Safari</p>
                <p className="text-xs text-[#475569]">
                  Di perangkat Apple, fitur pasang ke layar utama hanya tersedia di browser bawaan <strong>Safari</strong> (bukan dari browser dalam WhatsApp atau Instagram).
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-white bg-[#1D4ED8] w-7 h-7 flex items-center justify-center shrink-0 mt-0.5">
                02
              </span>
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-semibold text-[#0F172A]">Ketuk ikon Bagikan (Share)</p>
                <p className="text-xs text-[#475569]">
                  Tekan tombol{' '}
                  <strong className="inline-flex items-center gap-1">
                    <Share className="w-3.5 h-3.5 inline text-[#1D4ED8]" /> Bagikan
                  </strong>{' '}
                  (kotak dengan panah ke atas) pada bilah menu bawah Safari.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-white bg-[#1D4ED8] w-7 h-7 flex items-center justify-center shrink-0 mt-0.5">
                03
              </span>
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-semibold text-[#0F172A]">Tambah ke Layar Utama</p>
                <p className="text-xs text-[#475569]">
                  Gulir daftar menu ke bawah, pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>, lalu tekan <strong>Tambah (Add)</strong> di pojok kanan atas.
                </p>
              </div>
            </li>
          </ol>

          <div className="mt-auto bg-[#EFF6FF] border border-[#BFDBFE] border-l-4 border-l-[#1D4ED8] px-3.5 py-2.5 text-xs text-[#1E3A8A] flex items-start gap-2 leading-relaxed">
            <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
            <span>
              <strong>Tips iPhone:</strong> Setelah ditambahkan, Radena Digital akan terbuka layar penuh tanpa bilah alamat Safari.
            </span>
          </div>
        </article>
      </div>

      {/* Benefits Strip */}
      <div className="bg-[#F8FAFC] border-t border-[#E2E8F0] px-6 sm:px-8 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#334155]">
        <div className="flex items-center gap-2.5">
          <Zap className="w-4 h-4 text-[#B91C1C] shrink-0" />
          <span><strong>Akses 1 Tap</strong> — langsung dari beranda HP</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-4 h-4 text-[#1D4ED8] shrink-0" />
          <span><strong>Ringan &amp; Hemat Memori</strong> — tanpa unduhan besar</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Wifi className="w-4 h-4 text-[#15803D] shrink-0" />
          <span><strong>Siap Mode Offline</strong> — simpan halaman utama otomatis</span>
        </div>
      </div>
    </section>
  );
}
