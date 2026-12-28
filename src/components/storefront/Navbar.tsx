import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView } from '../../types/cms';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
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

export function Navbar({ currentView, onNavigate, isSignedIn }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0F2242]/98 backdrop-blur border-b border-[#2563EB]/40">
      <div className="triad-rule w-full" aria-hidden="true" />
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-[65px] flex items-center justify-between gap-4 lg:gap-6">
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
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-4 lg:gap-5">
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

        {/* Zone 3: Primary actions */}
        <div className="flex items-center gap-2.5 shrink-0">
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

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-white hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0A1628] border-t border-[#2563EB]/30 px-5 py-5 space-y-2">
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
