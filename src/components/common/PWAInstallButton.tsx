import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, ExternalLink, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'mobile-menu' | 'footer';
  onAfterClick?: () => void;
}

export function PWAInstallButton({ variant = 'footer', onAfterClick }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAfterClick?.();
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const label = isInstallable ? 'Install Aplikasi' : 'Pasang di HP';

  const triggerButton =
    variant === 'mobile-menu' ? (
      <button
        type="button"
        onClick={handleClick}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold text-[#FACC15] border border-[#FACC15]/50 bg-[#0F2242] hover:bg-[#163366] transition-colors cursor-pointer"
      >
        {isInstallable ? <Download className="w-4 h-4 shrink-0" /> : <Smartphone className="w-4 h-4 shrink-0" />}
        <span>{label}</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 text-[#FACC15] hover:text-[#FDE047] transition-colors cursor-pointer font-semibold"
      >
        {isInstallable ? <Download className="w-3.5 h-3.5 shrink-0" /> : <Smartphone className="w-3.5 h-3.5 shrink-0" />}
        <span>{label}</span>
      </button>
    );

  return (
    <>
      {triggerButton}

      {showGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0A1628]/75 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-md bg-white text-[#0F172A] border border-[#CBD5E1] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="triad-rule w-full" aria-hidden="true" />
              <div className="bg-[#0F2242] px-5 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="Ikon Radena Digital"
                    className="w-9 h-9 rounded-md border border-[#FACC15]/40 shrink-0"
                  />
                  <div>
                    <h3 id="pwa-guide-title" className="text-sm font-bold text-white leading-tight">
                      Pasang Radena Digital di Layar Utama
                    </h3>
                    <p className="text-[11px] text-[#CBD5E1] mt-0.5">Akses lebih cepat seperti aplikasi biasa</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Tutup panduan instalasi"
                  className="text-[#CBD5E1] hover:text-[#FACC15] transition-colors p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-sm">
                {isIOS ? (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Pengguna iPhone / iPad (Safari)
                    </p>
                    <ol className="space-y-2 text-[#334155] list-decimal list-inside">
                      <li>
                        Pastikan halaman dibuka di <strong>Safari</strong>.
                      </li>
                      <li className="inline-flex items-start gap-1.5 flex-wrap">
                        <span>
                          Tekan tombol <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Bagikan (Share)</strong> di bawah layar.
                        </span>
                      </li>
                      <li>
                        Gulir lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                      </li>
                    </ol>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="border-l-4 border-[#EAB308] bg-[#FEFCE8] px-3.5 py-2.5 text-xs text-[#422006]">
                      <strong>Catatan penting:</strong> Jika link dibuka dari dalam WhatsApp, Google App, atau tab pratinjau
                      (ada tanda <strong>X</strong> di kiri atas), menu <em>Install aplikasi</em> disembunyikan otomatis.
                    </div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Pengguna Android (Chrome)
                    </p>
                    <ol className="space-y-2 text-[#334155] text-[13px] list-decimal list-inside">
                      <li>
                        Tekan menu <strong>titik tiga</strong>{' '}
                        <MoreVertical className="w-3.5 h-3.5 inline align-text-bottom text-[#0F2242]" /> di pojok kanan atas,
                        lalu pilih{' '}
                        <strong className="inline-flex items-center gap-1">
                          <ExternalLink className="w-3.5 h-3.5 inline" /> Buka di browser Chrome
                        </strong>
                        .
                      </li>
                      <li>
                        Setelah terbuka penuh di Chrome, tekan lagi <strong>titik tiga (⋮)</strong>.
                      </li>
                      <li>
                        Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                      </li>
                    </ol>
                  </div>
                )}

                <div className="pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold border border-[#CBD5E1] text-[#0F2242] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Link Tersalin' : 'Salin Link Halaman'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGuide(false)}
                    className="flex-1 py-2.5 px-3 text-xs font-bold bg-[#0F2242] text-white hover:bg-[#163366] transition-colors cursor-pointer"
                  >
                    Mengerti
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
