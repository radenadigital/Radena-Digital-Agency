import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderArchive,
  Lock,
  Search,
  Unlock,
  X,
} from 'lucide-react';
import { isSafeExternalHttpsUrl } from '../../lib/formatters';

interface AsetDigitalPlusItem {
  id: string;
  subCategory: string;
  title: string;
  description: string;
  accessUrl: string;
  source: string;
}

interface AsetDigitalPlusPayload {
  subCategories: string[];
  total: number;
  items: AsetDigitalPlusItem[];
}

interface AsetDigitalPlusPanelProps {
  user: User;
  isAdmin: boolean;
  hasPaidOrder: boolean;
  onOpenCatalog: () => void;
}

const PAGE_SIZE = 24;

export function AsetDigitalPlusPanel({
  user,
  isAdmin,
  hasPaidOrder,
  onOpenCatalog,
}: AsetDigitalPlusPanelProps) {
  const [data, setData] = useState<AsetDigitalPlusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [subCategory, setSubCategory] = useState<string>('Semua');
  const [sourceFilter, setSourceFilter] = useState<string>('Semua');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const canAccessLinks = isAdmin || hasPaidOrder;

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const token = await user.getIdToken();
        const resp = await fetch('/api/member/aset-digital-plus', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!resp.ok) {
          const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || 'Gagal memuat katalog Aset Digital Plus.');
        }
        const json = (await resp.json()) as AsetDigitalPlusPayload;
        if (!cancelled) {
          if (!Array.isArray(json.items) || !Array.isArray(json.subCategories)) {
            throw new Error('Format data Aset Digital Plus tidak valid.');
          }
          setData({
            ...json,
            items: json.items.filter((it) => isSafeExternalHttpsUrl(it.accessUrl)),
          });
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Gagal memuat Aset Digital Plus dari server.'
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
  }, [user]);

  const subCategoryCounts = useMemo(() => {
    const map: Record<string, number> = { Semua: data?.items.length ?? 0 };
    if (data) {
      data.subCategories.forEach((sc) => {
        map[sc] = 0;
      });
      data.items.forEach((it) => {
        map[it.subCategory] = (map[it.subCategory] || 0) + 1;
      });
    }
    return map;
  }, [data]);

  const sourceOptions = useMemo(() => {
    if (!data) return ['Semua'];
    const set = new Set<string>();
    data.items.forEach((it) => {
      if (subCategory === 'Semua' || it.subCategory === subCategory) {
        set.add(it.source);
      }
    });
    return ['Semua', ...Array.from(set).sort()];
  }, [data, subCategory]);

  useEffect(() => {
    if (!sourceOptions.includes(sourceFilter)) {
      setSourceFilter('Semua');
    }
  }, [sourceFilter, sourceOptions]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.items.filter((it) => {
      const matchSub = subCategory === 'Semua' || it.subCategory === subCategory;
      const matchSrc = sourceFilter === 'Semua' || it.source === sourceFilter;
      const matchQ =
        !q ||
        it.title.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q) ||
        it.subCategory.toLowerCase().includes(q) ||
        it.source.toLowerCase().includes(q);
      return matchSub && matchSrc && matchQ;
    });
  }, [data, search, sourceFilter, subCategory]);

  useEffect(() => {
    setPage(1);
  }, [search, sourceFilter, subCategory]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2200);
    } catch {
      // Clipboard optional
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Aset Digital Plus
          </h2>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            Koleksi lengkap e-Course, Audio Series Bisnis, bundle eBook, template bisnis &amp; spreadsheet, desain/slide, video konten, template Islami &amp; kutipan Canva, serta toolkit web &amp; AI GPT. Disajikan rapi per sub kategori tanpa memenuhi etalase utama.
          </p>
        </div>
        {!canAccessLinks && (
          <button
            type="button"
            onClick={onOpenCatalog}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Buka Akses via Katalog
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Total Aset Digital</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">
            {data ? data.items.length.toLocaleString('id-ID') : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Sub Kategori</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8] mt-1">
            {data ? data.subCategories.length : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Status Akses</p>
          <p
            className={`text-sm sm:text-base font-semibold mt-2 inline-flex items-center gap-1.5 ${
              canAccessLinks ? 'text-[#15803D]' : 'text-[#A16207]'
            }`}
          >
            {canAccessLinks ? (
              <>
                <Unlock className="w-4 h-4 shrink-0" />
                Terbuka
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 shrink-0" />
                Khusus Pembeli
              </>
            )}
          </p>
        </div>
      </div>

      {!canAccessLinks && (
        <div className="bg-[#FEFCE8] border border-[#FDE047] p-4 text-xs text-[#713F12] leading-relaxed">
          Anda dapat menelusuri seluruh daftar dan sub kategori <strong>Aset Digital Plus</strong> di bawah ini. Tautan unduh &amp; akses langsung terbuka otomatis begitu akun Anda memiliki minimal <strong>1 pesanan berstatus Dibayar atau Selesai</strong>.
        </div>
      )}

      {/* Sub-category Tabs & Filters */}
      {data && (
        <div className="space-y-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter sub kategori Aset Digital Plus"
          >
            {(['Semua', ...data.subCategories] as const).map((sc) => {
              const active = subCategory === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubCategory(sc)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {sc}
                  <span
                    className={`ml-1.5 font-mono text-[11px] ${
                      active ? 'text-[#FDE047]' : 'text-[#64748B]'
                    }`}
                  >
                    ({subCategoryCounts[sc] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="adp-source" className="text-xs text-[#64748B] font-medium">
                Sumber:
              </label>
              <select
                id="adp-source"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                {sourceOptions.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[#64748B] ml-1">
                <strong className="font-mono text-[#0F2242]">{filtered.length}</strong> item
              </span>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari e-course, template, atau bundle..."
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
      )}

      {/* Body */}
      {loading ? (
        <div className="bg-white border border-[#D9E1EC] py-16 text-center text-sm text-[#64748B]">
          Memuat katalog Aset Digital Plus...
        </div>
      ) : errorMsg ? (
        <div className="bg-[#FEF2F2] border border-[#FECACA] py-12 px-6 text-center space-y-2">
          <p className="font-serif text-lg text-[#991B1B]">{errorMsg}</p>
        </div>
      ) : paginated.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-16 px-6 text-center space-y-2">
          <FolderArchive className="w-7 h-7 text-[#94A3B8] mx-auto" />
          <p className="font-serif text-xl text-[#0F2242]">Aset tidak ditemukan</p>
          <p className="text-sm text-[#64748B]">
            Coba ubah sub kategori, filter sumber, atau kata kunci pencarian.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginated.map((item) => {
              const copied = copiedId === item.id;
              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#D9E1EC] flex flex-col justify-between overflow-hidden hover:border-[#2563EB] transition-colors"
                >
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#1D4ED8] truncate">
                        {item.subCategory}
                      </span>
                      <span className="font-mono text-[#64748B] shrink-0">{item.source}</span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#334155] leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>

                  <div className="px-5 py-3.5 bg-[#F6F8FB] border-t border-[#EEF2F7]">
                    {canAccessLinks ? (
                      <div className="flex items-center gap-2">
                        <a
                          href={item.accessUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          Buka Aset
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.accessUrl)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {copied ? (
                            <Check className="w-3.5 h-3.5 text-[#15803D]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copied ? 'Tersalin' : 'Salin'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenCatalog}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#A16207] text-[#A16207] bg-[#FEFCE8] hover:bg-[#FEF08A] transition-colors cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        Terkunci · Khusus Pembeli
                      </button>
                    )}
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
                <span className="font-mono">{filtered.length.toLocaleString('id-ID')}</span> aset)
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
                <label htmlFor="adp-page-jump" className="sr-only">
                  Lompat ke halaman
                </label>
                <input
                  id="adp-page-jump"
                  type="number"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    if (Number.isFinite(next) && next >= 1) {
                      setPage(Math.min(totalPages, Math.floor(next)));
                    }
                  }}
                  className="w-16 px-2 py-1.5 text-xs font-mono text-center bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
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
