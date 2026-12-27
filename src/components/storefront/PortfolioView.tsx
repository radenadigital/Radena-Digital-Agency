import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Globe,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import type { AppView, SiteSettings } from '../../types/cms';
import {
  PORTFOLIO_ITEMS,
  PORTFOLIO_SECTORS,
  type PortfolioItem,
  type PortfolioSector,
} from '../../lib/portfolioData';
import { normalizeWhatsAppNumber } from '../../lib/formatters';

interface PortfolioViewProps {
  settings: SiteSettings;
  onNavigate: (view: AppView) => void;
}

function getDisplayDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url.replace(/^https?:\/\//, '');
  }
}

export function PortfolioView({ settings, onNavigate }: PortfolioViewProps) {
  const [sector, setSector] = useState<'Semua' | PortfolioSector>('Semua');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PORTFOLIO_ITEMS.filter((item) => {
      const matchSector = sector === 'Semua' || item.sector === sector;
      const matchQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.typeLabel.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.sector.toLowerCase().includes(q);
      return matchSector && matchQ;
    });
  }, [search, sector]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { Semua: PORTFOLIO_ITEMS.length };
    PORTFOLIO_SECTORS.forEach((s) => {
      map[s] = PORTFOLIO_ITEMS.filter((i) => i.sector === s).length;
    });
    return map;
  }, []);

  const handleCopyLink = async (item: PortfolioItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2200);
    } catch {
      // Clipboard optional
    }
  };

  const waNumber = normalizeWhatsAppNumber(settings.whatsappNumber || '6282297658084');
  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    'Halo Admin Radena Digital, saya tertarik membuat website/landing page seperti di halaman Portofolio.'
  )}`;

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      {/* Header Band */}
      <header className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="p-7 sm:p-10 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#FACC15]">
              <Globe className="w-4 h-4 shrink-0" />
              Portofolio Landing Page Klien
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-tight">
              Karya Website UMKM &amp; Brand
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-[1.75] max-w-[62ch]">
              Koleksi {PORTFOLIO_ITEMS.length} contoh halaman penawaran, katalog kuliner, etalase brand lokal, properti, jasa, hingga portal desa digital yang telah dibangun dalam ekosistem Radena Digital.
            </p>
          </div>

          <div className="lg:col-span-4 lg:text-right space-y-3">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#FACC15] tabular-nums">
              {PORTFOLIO_ITEMS.length} Proyek Live
            </p>
            <p className="text-xs text-[#CBD5E1]">
              Klik kartu untuk membuka tampilan website secara langsung di tab baru.
            </p>
          </div>
        </div>
      </header>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#D9E1EC] pb-5">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter sektor portofolio">
          {(['Semua', ...PORTFOLIO_SECTORS] as const).map((sec) => {
            const active = sector === sec;
            return (
              <button
                key={sec}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSector(sec)}
                className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8]'
                }`}
              >
                {sec}
                <span className={`ml-1.5 font-mono text-[11px] ${active ? 'text-[#FDE047]' : 'text-[#64748B]'}`}>
                  ({counts[sec]})
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama proyek atau jenis usaha..."
            className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Portfolio Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-16 text-center px-6 space-y-2">
          <p className="font-serif text-xl text-[#0F2242]">Proyek tidak ditemukan</p>
          <p className="text-sm text-[#64748B]">Coba ubah filter sektor atau kata kunci pencarian.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item, idx) => {
            const domain = getDisplayDomain(item.url);
            const copied = copiedId === item.id;
            return (
              <article
                key={item.id}
                className="bg-white border border-[#D9E1EC] flex flex-col justify-between hover:border-[#2563EB] transition-colors group"
              >
                {/* Clean Architectural Browser Header Strip */}
                <div>
                  <div className="bg-[#0F2242] px-5 py-4 border-b border-[#2563EB]/30 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 shrink-0"
                        style={{ backgroundColor: item.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px] text-[#CBD5E1] truncate">
                        {domain}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#FACC15] font-semibold shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#1D4ED8]">{item.sector}</span>
                      <span className="text-[#64748B] truncate">{item.typeLabel}</span>
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-[#0F172A] leading-snug group-hover:text-[#1D4ED8] transition-colors">
                      {item.title}
                    </h2>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-[#EEF2F7] bg-[#F8FAFC] flex items-center justify-between gap-3">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap"
                  >
                    Buka Live
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] hover:text-[#0F2242] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Tersalin' : 'Salin Link'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Consultation CTA Band */}
      <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 p-7 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-[52ch]">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold">
            Ingin Website UMKM Seperti Ini untuk Bisnis Anda?
          </h2>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            Konsultasikan konsep halaman penawaran, katalog produk, atau profil usaha Anda. Kami siap bantu dari penyusunan copywriting hingga tampilan siap tayang di ponsel maupun desktop.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            Konsultasi via WhatsApp
          </a>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold border border-[#93C5FD]/60 text-white hover:bg-[#163366] transition-colors cursor-pointer whitespace-nowrap"
          >
            Lihat Paket di Katalog
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
}
