import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Eye,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HOOK_FORMULAS,
  HOOK_LIBRARY,
  extractHookVariables,
  formatHookVariableLabel,
  renderHookTemplate,
  type HookTemplateItem,
} from '../../lib/hookLibrary';

interface BankHookSectionProps {
  userId?: string;
}

export function BankHookSection({ userId }: BankHookSectionProps) {
  const [formulaFilter, setFormulaFilter] = useState<string>('Semua');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [activeHook, setActiveHook] = useState<HookTemplateItem | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [copiedMode, setCopiedMode] = useState<'hook' | 'full' | null>(null);
  const [quickCopiedId, setQuickCopiedId] = useState<string | null>(null);

  const favStorageKey = `radena_fav_hook_${userId || 'guest'}`;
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

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(favStorageKey, JSON.stringify([...next]));
      } catch {
        // Storage optional
      }
      return next;
    });
  };

  const savedFavoriteCount = useMemo(
    () => HOOK_LIBRARY.filter((item) => favoriteIds.has(item.id)).length,
    [favoriteIds]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HOOK_LIBRARY.filter((item) => {
      const matchFav = !showFavoritesOnly || favoriteIds.has(item.id);
      const matchFormula = showFavoritesOnly || formulaFilter === 'Semua' || item.formula === formulaFilter;
      const matchQ =
        !q ||
        item.titleId.toLowerCase().includes(q) ||
        item.hookTemplate.toLowerCase().includes(q) ||
        item.exampleId.toLowerCase().includes(q) ||
        item.formula.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q);
      return matchFav && matchFormula && matchQ;
    });
  }, [favoriteIds, formulaFilter, search, showFavoritesOnly]);

  const formulaCounts = useMemo(() => {
    const map: Record<string, number> = { Semua: HOOK_LIBRARY.length };
    HOOK_FORMULAS.forEach((f) => {
      map[f] = HOOK_LIBRARY.filter((h) => h.formula === f).length;
    });
    return map;
  }, []);

  const activeVars = useMemo(
    () => (activeHook ? extractHookVariables(activeHook) : []),
    [activeHook]
  );

  const openBuilder = (item: HookTemplateItem) => {
    setValues({});
    setCopiedMode(null);
    setActiveHook(item);
  };

  const renderedHook = activeHook ? renderHookTemplate(activeHook.hookTemplate, values) : '';
  const renderedBody = activeHook ? renderHookTemplate(activeHook.bodyScriptTemplate, values) : '';
  const renderedCta = activeHook ? renderHookTemplate(activeHook.ctaTemplate, values) : '';

  const copyText = async (text: string, mode: 'hook' | 'full') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      // Clipboard optional
    }
  };

  const handleQuickCopyExample = async (item: HookTemplateItem) => {
    try {
      await navigator.clipboard.writeText(item.exampleId);
      setQuickCopiedId(item.id);
      window.setTimeout(() => {
        setQuickCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2200);
    } catch {
      // Clipboard optional
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro Strip */}
      <div className="bg-white border border-[#D9E1EC] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#B91C1C]">
            <Flame className="w-3.5 h-3.5" />
            <span>Bank Hook Iklan &amp; Konten (Gratis)</span>
          </div>
          <p className="text-sm text-[#334155] max-w-2xl leading-relaxed">
            Kumpulan <strong>{HOOK_LIBRARY.length} template kalimat pembuka</strong> untuk TikTok, Reels, iklan Meta, dan caption jualan. Isi variabelnya langsung atau salin contoh jadinya dalam 1 klik.
          </p>
        </div>
        <div className="font-mono text-xs font-semibold text-[#0F2242] shrink-0 tabular-nums">
          {HOOK_FORMULAS.length} Formula · {HOOK_LIBRARY.length} Template
        </div>
      </div>

      {/* Filters & Search */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['Semua', ...HOOK_FORMULAS] as const).map((formula) => {
            const active = !showFavoritesOnly && formulaFilter === formula;
            return (
              <button
                key={formula}
                type="button"
                onClick={() => {
                  setShowFavoritesOnly(false);
                  setFormulaFilter(formula);
                }}
                className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                }`}
              >
                {formula}
                <span className={`ml-1.5 font-mono text-[11px] ${active ? 'text-[#FDE047]' : 'text-[#64748B]'}`}>
                  ({formulaCounts[formula]})
                </span>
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
            Favorit ({savedFavoriteCount})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#64748B]">
            Menampilkan <strong className="text-[#0F2242] font-mono">{filtered.length}</strong> template hook.
          </p>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari hook, topik, atau platform..."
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

      {/* Hook Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-14 text-center px-6 space-y-3">
          {showFavoritesOnly && <Bookmark className="w-6 h-6 text-[#94A3B8] mx-auto" />}
          <p className="font-serif text-xl text-[#0F2242]">
            {showFavoritesOnly ? 'Belum ada hook favorit' : 'Template hook tidak ditemukan'}
          </p>
          <p className="text-sm text-[#64748B]">
            {showFavoritesOnly
              ? 'Klik ikon simpan pada kartu hook untuk mengumpulkannya di sini.'
              : 'Sesuaikan formula atau kata kunci pencarian.'}
          </p>
          {showFavoritesOnly && (
            <button
              type="button"
              onClick={() => setShowFavoritesOnly(false)}
              className="inline-flex items-center px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
            >
              Lihat Semua Hook
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((item) => {
            const isCopied = quickCopiedId === item.id;
            const isFav = favoriteIds.has(item.id);
            return (
              <article
                key={item.id}
                className="bg-white border border-[#D9E1EC] p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[#2563EB] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#B91C1C]">{item.formula}</span>
                    <span className="font-mono text-[#64748B]">
                      {item.platform} · <span className="text-[#15803D] font-semibold">{item.adSafeLevel}</span>
                    </span>
                  </div>

                  <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#0F172A] leading-snug">
                    {item.titleId}
                  </h3>

                  <div className="bg-[#F6F8FB] border border-[#E2E8F0] p-3 text-xs sm:text-sm text-[#0F172A] leading-relaxed font-medium">
                    &ldquo;{item.exampleId}&rdquo;
                  </div>

                  <p className="text-xs text-[#64748B] leading-relaxed">
                    <span className="font-semibold text-[#334155]">Template:</span> {item.hookTemplate}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EEF2F7] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.id)}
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
                    <button
                      type="button"
                      onClick={() => void handleQuickCopyExample(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] hover:text-[#0F2242] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                      {isCopied ? 'Contoh Tersalin' : 'Salin Contoh'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBuilder(item)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Susun Skrip Lengkap
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Hook Script Builder Modal */}
      {activeHook && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-[#0A1628]/75 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={activeHook.titleId}
        >
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-4xl shadow-2xl overflow-hidden my-auto">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-4 border-b border-[#2563EB]/30">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#FACC15]">
                  {activeHook.formula} · {activeHook.platform} · {activeHook.adSafeLevel}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold truncate">
                  {activeHook.titleId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveHook(null)}
                aria-label="Tutup builder hook"
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 max-h-[76vh] overflow-y-auto">
              {/* Dynamic Variables */}
              <div className="lg:col-span-5 p-6 bg-white border-b lg:border-b-0 lg:border-r border-[#D9E1EC] space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#0F2242]">
                    Isi Variabel Skrip ({activeVars.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setValues({});
                      setCopiedMode(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>

                {activeVars.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    Template ini siap pakai langsung tanpa variabel tambahan.
                  </p>
                ) : (
                  activeVars.map((key) => (
                    <div key={key}>
                      <label
                        htmlFor={`hook-var-${key}`}
                        className="block text-xs font-medium text-[#334155] mb-1"
                      >
                        {formatHookVariableLabel(key)}
                      </label>
                      <input
                        id={`hook-var-${key}`}
                        type="text"
                        value={values[key] ?? ''}
                        onChange={(e) => {
                          setValues((prev) => ({ ...prev, [key]: e.target.value }));
                          setCopiedMode(null);
                        }}
                        placeholder={`Masukkan ${key.replace(/_/g, ' ')}...`}
                        className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  ))
                )}

                {activeHook.visualDirection && (
                  <div className="bg-[#FEFCE8] border border-[#FDE047] p-3.5 text-xs text-[#713F12] space-y-1">
                    <p className="inline-flex items-center gap-1.5 font-bold text-[#854D0E]">
                      <Eye className="w-3.5 h-3.5" />
                      Arahan Visual
                    </p>
                    <p className="leading-relaxed">{activeHook.visualDirection}</p>
                  </div>
                )}
              </div>

              {/* Rendered Script Output */}
              <div className="lg:col-span-7 p-6 space-y-4 flex flex-col">
                <div className="space-y-3 flex-1">
                  <div className="bg-white border border-[#CBD5E1] p-4 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#B91C1C] uppercase tracking-wider">
                      1. Hook (0–3 Detik)
                    </p>
                    <p className="text-sm font-medium text-[#0F172A] leading-relaxed">
                      {renderedHook}
                    </p>
                  </div>

                  <div className="bg-white border border-[#CBD5E1] p-4 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                      2. Isi / Body Script
                    </p>
                    <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                      {renderedBody}
                    </p>
                  </div>

                  <div className="bg-white border border-[#CBD5E1] p-4 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#15803D] uppercase tracking-wider">
                      3. Penutup / CTA
                    </p>
                    <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                      {renderedCta}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => void copyText(renderedHook, 'hook')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedMode === 'hook' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedMode === 'hook' ? 'Hook Tersalin!' : 'Salin Hook Saja'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        `[HOOK]\n${renderedHook}\n\n[ISI]\n${renderedBody}\n\n[CTA]\n${renderedCta}`,
                        'full'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                  >
                    {copiedMode === 'full' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedMode === 'full' ? 'Skrip Lengkap Tersalin!' : 'Salin Skrip Lengkap'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
