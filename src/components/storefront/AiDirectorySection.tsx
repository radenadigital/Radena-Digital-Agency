import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  ExternalLink,
  Layers,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { isSafeExternalHttpsUrl } from '../../lib/formatters';

type DirectoryMode = 'ai' | 'productivity';

interface DirectoryPayload {
  categories: string[];
  /** Compact tuple: [categoryIndex, title, description, url] */
  items: Array<[number, string, string, string]>;
}

interface NormalizedEntry {
  key: string;
  categoryIndex: number;
  category: string;
  title: string;
  desc: string;
  url: string;
  domain: string;
}

const PAGE_SIZE = 24;

function getDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url.replace(/^https?:\/\//i, '').split('/')[0];
  }
}

function normalizeEntries(payload: DirectoryPayload, prefix: string): NormalizedEntry[] {
  const out: NormalizedEntry[] = [];
  for (let i = 0; i < payload.items.length; i += 1) {
    const [catIdx, title, desc, url] = payload.items[i];
    if (!url || !isSafeExternalHttpsUrl(url)) continue;
    const category = payload.categories[catIdx] || 'Lainnya';
    out.push({
      key: `${prefix}-${i}`,
      categoryIndex: catIdx,
      category,
      title,
      desc,
      url,
      domain: getDomainLabel(url),
    });
  }
  return out;
}

interface AiDirectorySectionProps {
  userId?: string;
}

export function AiDirectorySection({ userId }: AiDirectorySectionProps) {
  const [mode, setMode] = useState<DirectoryMode>('ai');
  const [aiData, setAiData] = useState<DirectoryPayload | null>(null);
  const [prodData, setProdData] = useState<DirectoryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Default to "AI Populer" for AI directory so visitors immediately see ChatGPT, Claude, Gemini, etc.
  const [selectedCategory, setSelectedCategory] = useState<string>('AI Populer');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const favStorageKey = `radena_fav_aidir_${userId || 'guest'}`;
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(favStorageKey);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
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
      const parsed = JSON.parse(raw);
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
        localStorage.setItem(favStorageKey, JSON.stringify([...next]));
      } catch {
        // Storage optional
      }
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const targetLoaded = mode === 'ai' ? aiData : prodData;
    if (targetLoaded) return;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const endpoint =
          mode === 'ai' ? '/data/ai-directory.json' : '/data/productivity-tools.json';
        const resp = await fetch(endpoint);
        if (!resp.ok) throw new Error('Gagal memuat direktori.');
        const json = (await resp.json()) as DirectoryPayload;
        if (cancelled) return;
        if (!Array.isArray(json.categories) || !Array.isArray(json.items)) {
          throw new Error('Format data direktori tidak valid.');
        }
        if (mode === 'ai') {
          setAiData(json);
        } else {
          setProdData(json);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg(
            mode === 'ai'
              ? 'Direktori AI sedang tidak dapat dimuat. Silakan coba lagi.'
              : 'Direktori Tools Produktivitas sedang tidak dapat dimuat. Silakan coba lagi.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [aiData, mode, prodData]);

  const handleSwitchMode = (nextMode: DirectoryMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setSelectedCategory(nextMode === 'ai' ? 'AI Populer' : 'Semua');
    setSearch('');
    setPage(1);
  };

  const activePayload = mode === 'ai' ? aiData : prodData;

  const entries = useMemo(() => {
    if (!activePayload) return [];
    return normalizeEntries(activePayload, mode);
  }, [activePayload, mode]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { Semua: entries.length };
    if (activePayload) {
      activePayload.categories.forEach((c) => {
        map[c] = 0;
      });
    }
    entries.forEach((item) => {
      map[item.category] = (map[item.category] || 0) + 1;
    });
    return map;
  }, [activePayload, entries]);

  const categoryList = useMemo(() => {
    if (!activePayload) return ['Semua'];
    return mode === 'ai'
      ? [...activePayload.categories, 'Semua']
      : ['Semua', ...activePayload.categories];
  }, [activePayload, mode]);

  const activeModeFavCount = useMemo(
    () => entries.filter((item) => favoriteIds.has(item.key)).length,
    [entries, favoriteIds]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      const matchFav = !showFavoritesOnly || favoriteIds.has(item.key);
      // When viewing favorites, show saved tools across all categories in the active mode.
      const matchCat = showFavoritesOnly || selectedCategory === 'Semua' || item.category === selectedCategory;
      const matchQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.domain.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchFav && matchCat && matchQ;
    });
  }, [entries, favoriteIds, search, selectedCategory, showFavoritesOnly]);

  useEffect(() => {
    setPage(1);
  }, [mode, search, selectedCategory, showFavoritesOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleCopy = async (item: NormalizedEntry) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedKey(item.key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === item.key ? null : prev));
      }, 2200);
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
              <Compass className="w-3.5 h-3.5" />
              <span>Direktori AI &amp; Tools Produktivitas Terkurasi</span>
            </div>
            <p className="text-sm text-[#334155] max-w-2xl leading-relaxed">
              Jelajahi{' '}
              <strong>
                {aiData ? aiData.items.length.toLocaleString('id-ID') : '4.801'} tools AI
              </strong>{' '}
              serta{' '}
              <strong>
                {prodData ? prodData.items.length.toLocaleString('id-ID') : '321'} utilitas bisnis, SEO &amp; riset
              </strong>{' '}
              yang telah difilter rapi (HTTPS &amp; bebas duplikat).
            </p>
          </div>
          <div className="font-mono text-xs font-semibold text-[#0F2242] shrink-0 tabular-nums">
            {mode === 'ai'
              ? `${aiData ? aiData.items.length.toLocaleString('id-ID') : '4.801'} Tools AI`
              : `${prodData ? prodData.items.length.toLocaleString('id-ID') : '321'} Tools Bisnis`}
          </div>
        </div>

        {/* Sub-mode Switch */}
        <div className="pt-4 border-t border-[#EEF2F7] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchMode('ai')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              mode === 'ai'
                ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Direktori AI ({aiData ? aiData.items.length.toLocaleString('id-ID') : '4.801'})
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('productivity')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              mode === 'productivity'
                ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8]'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Tools Produktivitas &amp; SEO ({prodData ? prodData.items.length.toLocaleString('id-ID') : '321'})
          </button>
        </div>
      </div>

      {/* Category Filter & Search */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter kategori direktori">
          {categoryList.map((cat) => {
            const active = !showFavoritesOnly && selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setShowFavoritesOnly(false);
                  setSelectedCategory(cat);
                }}
                className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                }`}
              >
                {cat}
                {activePayload && (
                  <span
                    className={`ml-1.5 font-mono text-[11px] ${
                      active ? 'text-[#FDE047]' : 'text-[#64748B]'
                    }`}
                  >
                    ({(categoryCounts[cat] || 0).toLocaleString('id-ID')})
                  </span>
                )}
              </button>
            );
          })}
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
            Favorit ({activeModeFavCount})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-[#64748B]">
            Menampilkan{' '}
            <strong className="text-[#0F2242] font-mono">
              {filtered.length.toLocaleString('id-ID')}
            </strong>{' '}
            referensi
            {mode === 'ai' && selectedCategory !== 'Semua' && (
              <>
                {' '}
                ·{' '}
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Semua')}
                  className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                >
                  Cari di semua kategori
                </button>
              </>
            )}
          </p>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                mode === 'ai'
                  ? 'Cari nama AI, fungsi, atau domain...'
                  : 'Cari tool desain, SEO, CRM...'
              }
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

      {/* Content Grid */}
      {loading ? (
        <div className="bg-white border border-[#D9E1EC] py-16 text-center text-sm text-[#64748B]">
          Memuat {mode === 'ai' ? 'Direktori AI terkurasi' : 'Tools Produktivitas & SEO'}...
        </div>
      ) : errorMsg ? (
        <div className="bg-[#FEF2F2] border border-[#FECACA] py-12 text-center px-6 space-y-2">
          <p className="font-serif text-lg text-[#991B1B]">{errorMsg}</p>
        </div>
      ) : paginated.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-14 text-center px-6 space-y-3">
          {showFavoritesOnly ? (
            <Bookmark className="w-7 h-7 text-[#94A3B8] mx-auto" />
          ) : (
            <Layers className="w-7 h-7 text-[#94A3B8] mx-auto" />
          )}
          <p className="font-serif text-xl text-[#0F2242]">
            {showFavoritesOnly
              ? `Belum ada ${mode === 'ai' ? 'tools AI' : 'tools produktivitas'} favorit`
              : 'Tidak ditemukan di kategori ini'}
          </p>
          <p className="text-sm text-[#64748B]">
            {showFavoritesOnly ? (
              'Klik ikon simpan pada kartu tool untuk mengumpulkannya di sini.'
            ) : (
              <>
                Coba ubah kata kunci pencarian atau buka filter{' '}
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Semua')}
                  className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Semua kategori
                </button>
                .
              </>
            )}
          </p>
          {showFavoritesOnly && (
            <button
              type="button"
              onClick={() => setShowFavoritesOnly(false)}
              className="inline-flex items-center px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
            >
              Lihat Semua Tools
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginated.map((item) => {
              const copied = copiedKey === item.key;
              const isFav = favoriteIds.has(item.key);
              return (
                <article
                  key={item.key}
                  className="bg-white border border-[#D9E1EC] p-5 flex flex-col justify-between gap-4 hover:border-[#2563EB] transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`font-semibold truncate ${
                          item.category === 'AI Populer' ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'
                        }`}
                      >
                        {item.category}
                      </span>
                      <span className="font-mono text-[#64748B] truncate shrink-0 max-w-[140px]">
                        {item.domain}
                      </span>
                    </div>

                    <h3 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-xs text-[#334155] leading-relaxed line-clamp-3">
                      {item.desc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EEF2F7] flex items-center justify-between gap-2">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors whitespace-nowrap"
                    >
                      Kunjungi
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(item.key)}
                        aria-pressed={isFav}
                        aria-label={isFav ? `Hapus ${item.title} dari favorit` : `Simpan ${item.title} ke favorit`}
                        title={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                        className={`inline-flex items-center justify-center w-8 h-8 border transition-colors cursor-pointer shrink-0 ${
                          isFav
                            ? 'bg-[#0F2242] border-[#0F2242] text-[#FACC15]'
                            : 'bg-white border-[#CBD5E1] text-[#475569] hover:border-[#2563EB] hover:text-[#1D4ED8]'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isFav ? 'fill-[#FACC15]' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] hover:text-[#0F2242] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copied ? (
                          <Check className="w-3 h-3 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copied ? 'Tersalin' : 'Salin'}
                      </button>
                    </div>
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
                <span className="font-mono">{filtered.length.toLocaleString('id-ID')}</span> tools)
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
    </div>
  );
}
