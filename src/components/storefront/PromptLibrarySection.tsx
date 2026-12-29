import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import type { AppView, Product } from '../../types/cms';
import {
  PROMPT_CATEGORIES,
  PROMPT_LIBRARY,
  renderPromptTemplate,
  type PromptCategory,
  type PromptTemplateItem,
} from '../../lib/promptLibrary';
import { formatIDR } from '../../lib/formatters';

interface PromptLibrarySectionProps {
  products: Product[];
  hasPremiumAccess: boolean;
  isSignedIn: boolean;
  userId?: string;
  onSignIn: () => Promise<void>;
  onSelectProduct: (product: Product) => void;
  onNavigate: (view: AppView) => void;
}

interface CatalogPromptItem {
  id: string;
  titleId: string;
  titleEn: string;
  category: string;
  summaryId: string;
  promptId: string;
  promptEn: string;
  tier: 'free' | 'premium';
}

const CATALOG_PAGE_SIZE = 18;

export function PromptLibrarySection({
  products,
  hasPremiumAccess,
  isSignedIn,
  userId,
  onSignIn,
  onSelectProduct,
  onNavigate,
}: PromptLibrarySectionProps) {
  const [viewMode, setViewMode] = useState<'catalog' | 'builder'>('catalog');
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'premium'>('all');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const favStorageKey = `radena_fav_prompt_${userId || (isSignedIn ? 'member' : 'guest')}`;
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`radena_fav_prompt_${userId || (isSignedIn ? 'member' : 'guest')}`);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw) as unknown;
      return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(favStorageKey);
      if (!raw) {
        setFavoriteIds(new Set());
        return;
      }
      const parsed = JSON.parse(raw) as unknown;
      setFavoriteIds(new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []));
    } catch {
      setFavoriteIds(new Set());
    }
  }, [favStorageKey]);

  const toggleFavorite = (key: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        localStorage.setItem(favStorageKey, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Interactive builder state (existing 8 templates)
  const [builderCategory, setBuilderCategory] = useState<'Semua' | PromptCategory>('Semua');
  const [activePrompt, setActivePrompt] = useState<PromptTemplateItem | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  // Extended 427-prompt catalog state (lazy-fetched from /data/prompts.json)
  const [catalogItems, setCatalogItems] = useState<CatalogPromptItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogCategory, setCatalogCategory] = useState<string>('Semua');
  const [page, setPage] = useState(1);
  const [activeCatalogPrompt, setActiveCatalogPrompt] = useState<CatalogPromptItem | null>(null);
  const [lang, setLang] = useState<'id' | 'en'>('id');
  const [catalogCopied, setCatalogCopied] = useState(false);

  // Shared locked modal
  const [lockedMeta, setLockedMeta] = useState<{
    title: string;
    category: string;
    summary: string;
    teaserBullets?: string[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const resp = await fetch('/data/prompts.json');
        if (!resp.ok) throw new Error('Gagal memuat koleksi prompt.');
        const data = (await resp.json()) as CatalogPromptItem[];
        if (active) setCatalogItems(Array.isArray(data) ? data : []);
      } catch {
        if (active) setCatalogError('Koleksi 427 prompt sedang tidak dapat dimuat.');
      } finally {
        if (active) setCatalogLoading(false);
      }
    };
    void loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const recommendedProduct = useMemo(
    () =>
      products.find((p) => p.status === 'published' && p.featured) ||
      products.find((p) => p.status === 'published'),
    [products]
  );

  // Builder filters
  const filteredBuilder = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PROMPT_LIBRARY.filter((item) => {
      const matchCat = builderCategory === 'Semua' || item.category === builderCategory;
      const matchTier = tierFilter === 'all' || item.tier === tierFilter;
      const matchFav = !showFavoritesOnly || favoriteIds.has(`b:${item.id}`);
      const matchQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchTier && matchFav && matchQ;
    });
  }, [builderCategory, favoriteIds, search, showFavoritesOnly, tierFilter]);

  // Catalog filters
  const catalogCategories = useMemo(() => {
    const counts: Record<string, number> = { Semua: catalogItems.length };
    catalogItems.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return {
      list: ['Semua', ...Object.keys(counts).filter((k) => k !== 'Semua').sort()],
      counts,
    };
  }, [catalogItems]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogItems.filter((item) => {
      const matchCat = catalogCategory === 'Semua' || item.category === catalogCategory;
      const matchTier = tierFilter === 'all' || item.tier === tierFilter;
      const matchFav = !showFavoritesOnly || favoriteIds.has(`c:${item.id}`);
      const matchQ =
        !q ||
        item.titleId.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.summaryId.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchTier && matchFav && matchQ;
    });
  }, [catalogCategory, catalogItems, favoriteIds, search, showFavoritesOnly, tierFilter]);

  const activeFavCount = useMemo(() => {
    if (viewMode === 'catalog') {
      return catalogItems.reduce((acc, it) => acc + (favoriteIds.has(`c:${it.id}`) ? 1 : 0), 0);
    }
    return PROMPT_LIBRARY.reduce((acc, it) => acc + (favoriteIds.has(`b:${it.id}`) ? 1 : 0), 0);
  }, [catalogItems, favoriteIds, viewMode]);

  useEffect(() => {
    setPage(1);
  }, [catalogCategory, search, showFavoritesOnly, tierFilter, viewMode]);

  const totalPages = Math.max(1, Math.ceil(filteredCatalog.length / CATALOG_PAGE_SIZE));
  const paginatedCatalog = useMemo(() => {
    const start = (page - 1) * CATALOG_PAGE_SIZE;
    return filteredCatalog.slice(start, start + CATALOG_PAGE_SIZE);
  }, [filteredCatalog, page]);

  const totalFree =
    viewMode === 'catalog'
      ? catalogItems.filter((p) => p.tier === 'free').length
      : PROMPT_LIBRARY.filter((p) => p.tier === 'free').length;
  const totalCount = viewMode === 'catalog' ? catalogItems.length : PROMPT_LIBRARY.length;
  const totalPremium = Math.max(0, totalCount - totalFree);

  const isUnlocked = (tier: 'free' | 'premium') => tier === 'free' || hasPremiumAccess;

  const openBuilderPrompt = (item: PromptTemplateItem) => {
    if (!isUnlocked(item.tier)) {
      setLockedMeta({
        title: item.title,
        category: item.category,
        summary: item.summary,
        teaserBullets: item.teaserBullets,
      });
      return;
    }
    const defaults: Record<string, string> = {};
    item.variables.forEach((v) => {
      defaults[v.key] = v.defaultValue;
    });
    setValues(defaults);
    setCopied(false);
    setActivePrompt(item);
  };

  const openCatalogPrompt = (item: CatalogPromptItem) => {
    if (!isUnlocked(item.tier)) {
      setLockedMeta({
        title: item.titleId,
        category: item.category,
        summary: item.summaryId,
        teaserBullets: [
          'Tersedia lengkap dalam Bahasa Indonesia & Bahasa Inggris',
          'Siap salin dalam 1 klik untuk Gemini, ChatGPT, atau Claude',
          `Termasuk bagian dari ${catalogItems.length} koleksi prompt terkurasi`,
        ],
      });
      return;
    }
    setLang('id');
    setCatalogCopied(false);
    setActiveCatalogPrompt(item);
  };

  const resetVariables = () => {
    if (!activePrompt) return;
    const defaults: Record<string, string> = {};
    activePrompt.variables.forEach((v) => {
      defaults[v.key] = v.defaultValue;
    });
    setValues(defaults);
    setCopied(false);
  };

  const renderedOutput = activePrompt
    ? renderPromptTemplate(activePrompt.template, values)
    : '';

  const handleCopyPrompt = async (text: string, mode: 'builder' | 'catalog') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (mode === 'builder') {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      } else {
        setCatalogCopied(true);
        window.setTimeout(() => setCatalogCopied(false), 2500);
      }
    } catch {
      // Clipboard optional
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro & Mode Switch Strip */}
      <div className="bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Pustaka Prompt AI Terkurasi</span>
            </div>
            <p className="text-sm text-[#334155] max-w-2xl leading-relaxed">
              Pilih dari <strong>{catalogItems.length || 427} prompt bilingual</strong> (Indonesia &amp; Inggris) atau gunakan <strong>8 template Builder Interaktif</strong> dengan pengisian variabel otomatis.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:items-end md:flex-col gap-1.5 text-xs shrink-0">
            <span className="font-mono tabular-nums text-[#0F2242] font-semibold">
              {totalFree} Gratis · {totalPremium} Premium
            </span>
            {hasPremiumAccess ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                <Unlock className="w-3.5 h-3.5" />
                Akses Penuh Aktif
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B]">
                <Lock className="w-3.5 h-3.5" />
                Premium terbuka setelah pesanan Dibayar/Selesai
              </span>
            )}
          </div>
        </div>

        {/* Sub-mode Switch */}
        <div className="pt-4 border-t border-[#EEF2F7] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('catalog')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              viewMode === 'catalog'
                ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Koleksi Lengkap ({catalogItems.length || 427})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('builder')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              viewMode === 'builder'
                ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Builder Interaktif ({PROMPT_LIBRARY.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === 'catalog'
            ? catalogCategories.list.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatalogCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    catalogCategory === cat
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {cat}
                  <span
                    className={`ml-1.5 font-mono text-[11px] ${
                      catalogCategory === cat ? 'text-[#FDE047]' : 'text-[#64748B]'
                    }`}
                  >
                    ({catalogCategories.counts[cat] || 0})
                  </span>
                </button>
              ))
            : (['Semua', ...PROMPT_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setBuilderCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    builderCategory === cat
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {cat}
                </button>
              ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 self-start">
            <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC]">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'free', label: 'Gratis' },
                  { key: 'premium', label: 'Premium' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTierFilter(item.key)}
                  className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tierFilter === item.key
                      ? 'bg-[#0F2242] text-[#FACC15]'
                      : 'text-[#334155] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowFavoritesOnly((prev) => !prev)}
              aria-pressed={showFavoritesOnly}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                showFavoritesOnly
                  ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                  : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-[#FACC15] text-[#FACC15]' : ''}`} />
              Favorit ({activeFavCount})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau fungsi prompt..."
              className="w-full pl-9 pr-8 py-1.5 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mode 1: 427-Prompt Catalog */}
      {viewMode === 'catalog' && (
        <>
          {catalogLoading ? (
            <div className="bg-white border border-[#D9E1EC] py-16 text-center text-sm text-[#64748B]">
              Memuat koleksi 427 prompt AI...
            </div>
          ) : catalogError ? (
            <div className="bg-[#FEF2F2] border border-[#FECACA] py-12 text-center px-6 space-y-2">
              <p className="font-serif text-lg text-[#991B1B]">{catalogError}</p>
              <p className="text-xs text-[#7F1D1D]">
                Anda tetap dapat menggunakan 8 template di tab Builder Interaktif.
              </p>
            </div>
          ) : paginatedCatalog.length === 0 ? (
            <div className="bg-white border border-[#D9E1EC] py-14 text-center px-6 space-y-3">
              {showFavoritesOnly && <Bookmark className="w-6 h-6 text-[#94A3B8] mx-auto" />}
              <p className="font-serif text-xl text-[#0F2242]">
                {showFavoritesOnly ? 'Belum ada prompt favorit' : 'Prompt tidak ditemukan'}
              </p>
              <p className="text-sm text-[#64748B]">
                {showFavoritesOnly
                  ? 'Klik ikon simpan (bookmark) pada kartu prompt agar cepat dibuka kembali di sini.'
                  : 'Coba ubah kategori, filter akses, atau kata kunci pencarian.'}
              </p>
              {showFavoritesOnly && (
                <button
                  type="button"
                  onClick={() => setShowFavoritesOnly(false)}
                  className="inline-flex items-center px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                >
                  Tampilkan Semua Prompt
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {paginatedCatalog.map((item) => {
                  const unlocked = isUnlocked(item.tier);
                  const favKey = `c:${item.id}`;
                  const isFav = favoriteIds.has(favKey);
                  return (
                    <article
                      key={item.id}
                      className="bg-white border border-[#D9E1EC] p-5 flex flex-col justify-between gap-4 hover:border-[#2563EB] transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#1D4ED8] truncate">{item.category}</span>
                          {item.tier === 'free' ? (
                            <span className="font-semibold text-[#15803D] shrink-0">Gratis</span>
                          ) : unlocked ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] shrink-0">
                              <Unlock className="w-3 h-3" />
                              Terbuka
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#A16207] shrink-0">
                              <Lock className="w-3 h-3" />
                              Premium
                            </span>
                          )}
                        </div>
                        <h3 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug">
                          {item.titleId}
                        </h3>
                        <p className="text-[11px] font-mono text-[#64748B] truncate">{item.titleEn}</p>
                        <p className="text-xs text-[#334155] leading-relaxed line-clamp-3">
                          {item.summaryId}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#EEF2F7] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-[#64748B]">ID · EN</span>
                          <button
                            type="button"
                            onClick={() => toggleFavorite(favKey)}
                            aria-pressed={isFav}
                            aria-label={isFav ? `Hapus ${item.titleId} dari favorit` : `Simpan ${item.titleId} ke favorit`}
                            title={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                            className={`inline-flex items-center justify-center w-8 h-8 border transition-colors cursor-pointer shrink-0 ${
                              isFav
                                ? 'bg-[#0F2242] border-[#0F2242] text-[#FACC15]'
                                : 'bg-white border-[#CBD5E1] text-[#475569] hover:border-[#2563EB] hover:text-[#1D4ED8]'
                            }`}
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${isFav ? 'fill-[#FACC15]' : ''}`} />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => openCatalogPrompt(item)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            unlocked
                              ? 'bg-[#0F2242] text-[#FACC15] hover:bg-[#163366]'
                              : 'border border-[#A16207] text-[#A16207] bg-[#FEFCE8] hover:bg-[#FEF08A]'
                          }`}
                        >
                          {unlocked ? (
                            <>
                              Buka &amp; Salin
                              <ArrowRight className="w-3 h-3" />
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              Lihat Akses
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-[#D9E1EC]">
                  <p className="text-xs text-[#64748B]">
                    Halaman <strong className="text-[#0F2242] font-mono">{page}</strong> dari{' '}
                    <strong className="text-[#0F2242] font-mono">{totalPages}</strong> (
                    <span className="font-mono">{filteredCatalog.length}</span> prompt)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Berikutnya
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Mode 2: Interactive 8 Builder Templates */}
      {viewMode === 'builder' && (
        <>
          {filteredBuilder.length === 0 ? (
            <div className="bg-white border border-[#D9E1EC] py-14 text-center px-6 space-y-3">
              {showFavoritesOnly && <Bookmark className="w-6 h-6 text-[#94A3B8] mx-auto" />}
              <p className="font-serif text-xl text-[#0F2242]">
                {showFavoritesOnly ? 'Belum ada template builder favorit' : 'Prompt tidak ditemukan'}
              </p>
              <p className="text-sm text-[#64748B]">
                {showFavoritesOnly
                  ? 'Klik ikon simpan (bookmark) pada template builder agar cepat dibuka kembali di sini.'
                  : 'Coba ubah kategori, filter akses, atau kata kunci pencarian.'}
              </p>
              {showFavoritesOnly && (
                <button
                  type="button"
                  onClick={() => setShowFavoritesOnly(false)}
                  className="inline-flex items-center px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                >
                  Tampilkan Semua Template
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredBuilder.map((item) => {
                const unlocked = isUnlocked(item.tier);
                const favKey = `b:${item.id}`;
                const isFav = favoriteIds.has(favKey);
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-[#D9E1EC] p-6 flex flex-col justify-between gap-5 hover:border-[#2563EB] transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-[#1D4ED8]">{item.category}</span>
                        {item.tier === 'free' ? (
                          <span className="font-semibold text-[#15803D]">Gratis</span>
                        ) : unlocked ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                            <Unlock className="w-3 h-3" />
                            Premium · Terbuka
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#A16207]">
                            <Lock className="w-3 h-3" />
                            Premium
                          </span>
                        )}
                      </div>

                      <h3 className="font-serif text-xl font-semibold text-[#0F172A] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">{item.summary}</p>
                    </div>

                    <div className="pt-4 border-t border-[#EEF2F7] flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] font-mono text-[#64748B]">
                        {item.variables.length} variabel · {item.modelHint.split('·')[0].trim()}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(favKey)}
                          aria-pressed={isFav}
                          aria-label={isFav ? `Hapus ${item.title} dari favorit` : `Simpan ${item.title} ke favorit`}
                          title={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                          className={`inline-flex items-center justify-center w-9 h-9 border transition-colors cursor-pointer shrink-0 ${
                            isFav
                              ? 'bg-[#0F2242] border-[#0F2242] text-[#FACC15]'
                              : 'bg-white border-[#CBD5E1] text-[#475569] hover:border-[#2563EB] hover:text-[#1D4ED8]'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isFav ? 'fill-[#FACC15]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openBuilderPrompt(item)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            unlocked
                              ? 'bg-[#0F2242] text-[#FACC15] hover:bg-[#163366]'
                              : 'border border-[#A16207] text-[#A16207] bg-[#FEFCE8] hover:bg-[#FEF08A]'
                          }`}
                        >
                          {unlocked ? (
                            <>
                              Gunakan &amp; Salin
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              Lihat Cara Buka
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Catalog Bilingual Prompt Modal */}
      {activeCatalogPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-[#0A1628]/75 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={activeCatalogPrompt.titleId}
        >
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-2xl shadow-2xl overflow-hidden my-auto">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-4 border-b border-[#2563EB]/30">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#FACC15]">
                  {activeCatalogPrompt.category}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold truncate">
                  {activeCatalogPrompt.titleId}
                </h3>
                <p className="text-[11px] font-mono text-[#CBD5E1] truncate">
                  {activeCatalogPrompt.titleEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCatalogPrompt(null)}
                aria-label="Tutup dialog prompt"
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                {activeCatalogPrompt.summaryId}
              </p>

              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC]">
                  <button
                    type="button"
                    onClick={() => {
                      setLang('id');
                      setCatalogCopied(false);
                    }}
                    className={`px-3 py-1 text-xs font-semibold cursor-pointer ${
                      lang === 'id' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155]'
                    }`}
                  >
                    Bahasa Indonesia
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLang('en');
                      setCatalogCopied(false);
                    }}
                    className={`px-3 py-1 text-xs font-semibold cursor-pointer ${
                      lang === 'en' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155]'
                    }`}
                  >
                    English
                  </button>
                </div>

                <span className="text-[11px] font-mono text-[#64748B]">
                  {(lang === 'id' ? activeCatalogPrompt.promptId : activeCatalogPrompt.promptEn)
                    .split(/\s+/)
                    .filter(Boolean).length}{' '}
                  kata
                </span>
              </div>

              <div className="bg-white border border-[#CBD5E1] p-4 text-xs sm:text-sm font-mono leading-relaxed text-[#0F172A] whitespace-pre-wrap max-h-[320px] overflow-y-auto">
                {lang === 'id' ? activeCatalogPrompt.promptId : activeCatalogPrompt.promptEn}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveCatalogPrompt(null)}
                  className="px-4 py-2 text-xs border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyPrompt(
                      lang === 'id' ? activeCatalogPrompt.promptId : activeCatalogPrompt.promptEn,
                      'catalog'
                    )
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                >
                  {catalogCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {catalogCopied ? 'Prompt Tersalin!' : 'Salin Prompt (1 Klik)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Dynamic Prompt Builder Modal */}
      {activePrompt && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-[#0A1628]/75 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={activePrompt.title}
        >
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-4xl shadow-2xl overflow-hidden my-auto">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-4 border-b border-[#2563EB]/30">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#FACC15]">
                  {activePrompt.category} · {activePrompt.modelHint}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold truncate">
                  {activePrompt.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePrompt(null)}
                aria-label="Tutup builder prompt"
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 max-h-[75vh] overflow-y-auto">
              <div className="lg:col-span-5 p-6 bg-white border-b lg:border-b-0 lg:border-r border-[#D9E1EC] space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#0F2242]">Sesuaikan Variabel</p>
                  <button
                    type="button"
                    onClick={resetVariables}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Contoh
                  </button>
                </div>

                {activePrompt.variables.map((v) => (
                  <div key={v.key}>
                    <label
                      htmlFor={`prompt-var-${v.key}`}
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      {v.label}
                    </label>
                    {v.multiline ? (
                      <textarea
                        id={`prompt-var-${v.key}`}
                        rows={2}
                        value={values[v.key] ?? ''}
                        onChange={(e) => {
                          setValues((prev) => ({ ...prev, [v.key]: e.target.value }));
                          setCopied(false);
                        }}
                        placeholder={v.placeholder}
                        className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                      />
                    ) : (
                      <input
                        id={`prompt-var-${v.key}`}
                        type="text"
                        value={values[v.key] ?? ''}
                        onChange={(e) => {
                          setValues((prev) => ({ ...prev, [v.key]: e.target.value }));
                          setCopied(false);
                        }}
                        placeholder={v.placeholder}
                        className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>

              <div className="lg:col-span-7 p-6 space-y-4 flex flex-col">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-[#0F2242]">Hasil Prompt Siap Salin</p>
                  <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                    {renderedOutput.split(/\s+/).filter(Boolean).length} kata
                  </span>
                </div>

                <div className="flex-1 bg-white border border-[#CBD5E1] p-4 text-xs sm:text-sm font-mono leading-relaxed text-[#0F172A] whitespace-pre-wrap max-h-[340px] overflow-y-auto">
                  {renderedOutput}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setActivePrompt(null)}
                    className="px-4 py-2 text-xs border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt(renderedOutput, 'builder')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Prompt Tersalin!' : 'Salin Prompt (1 Klik)'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Locked Premium Modal */}
      {lockedMeta && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-[#0A1628]/75 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Prompt Premium: ${lockedMeta.title}`}
        >
          <div className="bg-white border border-[#D9E1EC] w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-4 border-b border-[#2563EB]/30">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-[#FACC15] shrink-0" />
                <h3 className="font-serif text-xl font-semibold">Prompt Premium Terkunci</h3>
              </div>
              <button
                type="button"
                onClick={() => setLockedMeta(null)}
                aria-label="Tutup dialog"
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#1D4ED8]">{lockedMeta.category}</p>
                <h4 className="font-serif text-xl font-semibold text-[#0F172A]">
                  {lockedMeta.title}
                </h4>
                <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                  {lockedMeta.summary}
                </p>
              </div>

              {lockedMeta.teaserBullets && lockedMeta.teaserBullets.length > 0 && (
                <div className="bg-[#F6F8FB] border border-[#D9E1EC] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#0F2242]">Yang Didapat di Dalam Template:</p>
                  <ul className="space-y-1.5 text-xs text-[#334155] list-disc pl-4">
                    {lockedMeta.teaserBullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-xs text-[#64748B] leading-relaxed">
                Seluruh prompt premium di Pustaka Prompt otomatis terbuka untuk pelanggan yang memiliki minimal 1 pesanan berstatus <strong>Dibayar</strong> atau <strong>Selesai</strong>.
              </p>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setLockedMeta(null);
                    if (recommendedProduct) {
                      onSelectProduct(recommendedProduct);
                    } else {
                      onNavigate('products');
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                >
                  {recommendedProduct
                    ? `Buka Akses lewat ${recommendedProduct.title} · ${formatIDR(recommendedProduct.price)}`
                    : 'Jelajahi Katalog Produk Digital'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLockedMeta(null);
                      onNavigate('my-orders');
                    }}
                    className="w-full py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                  >
                    Cek Status di Pesanan Saya
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setLockedMeta(null);
                      void onSignIn();
                    }}
                    className="w-full py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                  >
                    Sudah Beli? Masuk dengan Google
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
