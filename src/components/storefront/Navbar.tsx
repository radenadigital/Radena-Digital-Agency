import { useEffect, useState } from 'react';
import { Check, Copy, Menu, Search, Tag, X } from 'lucide-react';
import type { AppView, SiteSettings } from '../../types/cms';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenSearch: () => void;
  settings?: SiteSettings;
  isSignedIn: boolean;
}

const NAV_ITEMS: Array<{ view: AppView; label: string; hideOnTablet?: boolean }> = [
  { view: 'home', label: 'Beranda' },
  { view: 'products', label: 'Produk' },
  { view: 'courses', label: 'Kelas' },
  { view: 'portfolio', label: 'Portofolio' },
  { view: 'tools', label: 'Tools' },
  { view: 'articles', label: 'Artikel' },
  { view: 'faq', label: 'FAQ', hideOnTablet: true },
  { view: 'disclaimer', label: 'Disclaimer', hideOnTablet: true },
];

export function Navbar({
  currentView,
  onNavigate,
  onOpenSearch,
  settings,
  isSignedIn,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const promoText = settings?.promoBarText?.trim() || '';
  const promoCode = settings?.promoBarCode?.trim().toUpperCase() || '';
  const promoCtaLabel = settings?.promoBarCtaLabel?.trim() || '';
  const promoCtaTarget: AppView = settings?.promoBarCtaTarget || 'products';
  const promoDismissKey = `radena_promo_dismissed_${promoText.slice(0, 40)}_${promoCode}`;

  const [promoDismissed, setPromoDismissed] = useState(false);

  useEffect(() => {
    try {
      setPromoDismissed(sessionStorage.getItem(promoDismissKey) === '1');
    } catch {
      setPromoDismissed(false);
    }
  }, [promoDismissKey]);

  const showPromoBar = Boolean(settings?.promoBarEnabled && promoText && !promoDismissed);

  const handleDismissPromo = () => {
    setPromoDismissed(true);
    try {
      sessionStorage.setItem(promoDismissKey, '1');
    } catch {
      // Storage optional
    }
  };

  const handleCopyPromoCode = async () => {
    if (!promoCode) return;
    try {
      await navigator.clipboard.writeText(promoCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard optional
    }
  };

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0F2242]/98 backdrop-blur border-b border-[#2563EB]/40">
      {showPromoBar && (
        <div className="bg-[#B91C1C] text-white border-b border-[#FACC15]/40">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-2 flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0 flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1.5 text-[11px] sm:text-xs">
              <span className="font-medium leading-snug text-center sm:text-left">
                {promoText}
              </span>
              {promoCode && (
                <button
                  type="button"
                  onClick={() => void handleCopyPromoCode()}
                  title="Salin kode kupon"
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold bg-[#0A1628]/80 text-[#FACC15] border border-[#FACC15]/60 hover:bg-[#0A1628] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3 h-3" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Tag className="w-3 h-3" />
                      {promoCode}
                      <Copy className="w-2.5 h-2.5 opacity-80" />
                    </>
                  )}
                </button>
              )}
              {promoCtaLabel && (
                <button
                  type="button"
                  onClick={() => handleNav(promoCtaTarget)}
                  className="inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {promoCtaLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleDismissPromo}
              aria-label="Tutup pengumuman promo"
              className="w-7 h-7 flex items-center justify-center text-white/80 hover:text-[#FACC15] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="triad-rule w-full" aria-hidden="true" />
      <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-[65px] flex items-center justify-between gap-3 lg:gap-5">
        {/* Zone 1: Brand logo (transparent background) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="Beranda Radena Digital"
          className="inline-flex items-center shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded-sm transition-opacity hover:opacity-90"
        >
          <img
            src="/assets/aistudio/radena-digital-logo-transparent.png"
            alt="Radena Digital — Your Alternative Digital Solutions"
            className="h-9 sm:h-10 w-auto object-contain select-none"
          />
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-3.5 lg:gap-5">
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`${item.hideOnTablet ? 'hidden lg:inline-block' : 'inline-block'} text-xs lg:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 cursor-pointer border-b-2 ${
                  active
                    ? 'text-[#FACC15] border-[#FACC15]'
                    : 'text-[#E2E8F0] border-transparent hover:text-white hover:border-[#DC2626]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search + Primary actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Cari produk, kelas, dan artikel"
            title="Cari (Ctrl+K)"
            className="hidden sm:inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#E2E8F0] bg-[#0A1628]/60 border border-[#2563EB]/40 hover:border-[#FACC15] hover:text-white transition-colors cursor-pointer min-h-[38px] whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
            <span className="hidden lg:inline">Cari</span>
            <kbd className="hidden xl:inline text-[10px] font-mono text-[#93C5FD] border border-[#2563EB]/40 px-1">
              ⌘K
            </kbd>
          </button>

          {!isSignedIn && (
            <button
              type="button"
              onClick={() => handleNav('register')}
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-xs font-semibold tracking-wide border border-[#FACC15]/70 text-[#FACC15] hover:bg-[#163366] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              Daftar Gratis
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-xs font-bold tracking-wide bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
          >
            {isSignedIn ? 'Dashboard' : 'Login'}
          </button>

          {/* Mobile Search + Menu */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSearch();
            }}
            aria-label="Cari produk, kelas, dan artikel"
            className="sm:hidden inline-flex items-center justify-center w-10 h-10 text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-white hover:text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0A1628] border-t border-[#2563EB]/30 px-4 py-4 space-y-1.5 max-h-[calc(100vh-70px)] overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSearch();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 mb-2 text-sm text-[#CBD5E1] bg-[#0F2242] border border-[#2563EB]/40 hover:border-[#FACC15] cursor-pointer"
          >
            <Search className="w-4 h-4 text-[#FACC15] shrink-0" />
            <span>Cari produk, kelas, atau artikel...</span>
          </button>
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`block w-full text-left py-2.5 px-3 text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#FACC15] bg-[#163366]' : 'text-[#E2E8F0] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('about')}
            className={`block w-full text-left py-2.5 px-3 text-sm font-medium transition-colors cursor-pointer ${
              currentView === 'about' ? 'text-[#FACC15] bg-[#163366]' : 'text-[#E2E8F0] hover:text-white'
            }`}
          >
            Tentang
          </button>
          <div className="pt-3 border-t border-[#2563EB]/30 space-y-2.5">
            <PWAInstallButton variant="mobile-menu" onAfterClick={() => setMobileOpen(false)} />
            {!isSignedIn && (
              <button
                type="button"
                onClick={() => handleNav('register')}
                className="w-full py-2.5 text-sm font-bold border border-[#FACC15]/70 text-[#FACC15] bg-[#0F2242] hover:bg-[#163366] transition-colors cursor-pointer"
              >
                Daftar Gratis
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="w-full py-3 text-sm font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors cursor-pointer"
            >
              {isSignedIn ? 'Dashboard' : 'Login'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
