import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FileText,
  Package,
  PlayCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Article, Course, Product } from '../../types/cms';
import { formatIDR } from '../../lib/formatters';
import { SafeImage } from '../common/SafeImage';

interface GlobalSearchModalProps {
  open: boolean;
  products: Product[];
  courses: Course[];
  articles: Article[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onSelectCourse: (course: Course) => void;
  onSelectArticle: (article: Article) => void;
}

type SearchTab = 'all' | 'products' | 'courses' | 'articles';

const QUICK_KEYWORDS = ['E-Book', 'AI', 'Prompt', 'Web App', 'Keuangan', 'SEO'];

export function GlobalSearchModal({
  open,
  products,
  courses,
  articles,
  onClose,
  onSelectProduct,
  onSelectCourse,
  onSelectArticle,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab('all');
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === 'published'),
    [products]
  );
  const publishedCourses = useMemo(
    () => courses.filter((c) => c.status === 'published'),
    [courses]
  );
  const publishedArticles = useMemo(
    () => articles.filter((a) => a.status === 'published'),
    [articles]
  );

  const q = query.trim().toLowerCase();

  const matchedProducts = useMemo(() => {
    if (!q) return publishedProducts.slice(0, 4);
    return publishedProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [publishedProducts, q]);

  const matchedCourses = useMemo(() => {
    if (!q) return publishedCourses.slice(0, 3);
    return publishedCourses.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.shortDesc.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.instructor.toLowerCase().includes(q)
    );
  }, [publishedCourses, q]);

  const matchedArticles = useMemo(() => {
    if (!q) return publishedArticles.slice(0, 3);
    return publishedArticles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q)
    );
  }, [publishedArticles, q]);

  if (!open) return null;

  const totalMatches =
    matchedProducts.length + matchedCourses.length + matchedArticles.length;

  const showProducts = activeTab === 'all' || activeTab === 'products';
  const showCourses = activeTab === 'all' || activeTab === 'courses';
  const showArticles = activeTab === 'all' || activeTab === 'articles';

  const handleCloseAndReset = () => {
    setQuery('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-6 sm:pt-16 bg-[#0A1628]/75 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian global Radena Digital"
      onClick={handleCloseAndReset}
    >
      <div
        className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="triad-rule w-full shrink-0" aria-hidden="true" />

        {/* Search Input Row */}
        <div className="bg-white px-4 sm:px-5 py-3.5 border-b border-[#D9E1EC] flex items-center gap-3 shrink-0">
          <Search className="w-5 h-5 text-[#1D4ED8] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari produk digital, kelas video, atau artikel..."
            className="flex-1 min-w-0 text-sm sm:text-base text-[#0F172A] placeholder:text-[#94A3B8] bg-transparent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus kata kunci"
              className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer px-1.5 py-1"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={handleCloseAndReset}
            aria-label="Tutup pencarian"
            className="w-8 h-8 flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs + Quick Keywords */}
        <div className="bg-white px-4 sm:px-5 py-2.5 border-b border-[#EEF2F7] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: `Semua (${totalMatches})` },
                { key: 'products', label: `Produk (${matchedProducts.length})` },
                { key: 'courses', label: `Kelas (${matchedCourses.length})` },
                { key: 'articles', label: `Artikel (${matchedArticles.length})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-[#F8FAFC] text-[#475569] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {!q && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#64748B] mr-1">Cepat:</span>
              {QUICK_KEYWORDS.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => setQuery(kw)}
                  className="px-2 py-0.5 text-[11px] font-medium bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                >
                  {kw}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Results */}
        <div className="overflow-y-auto flex-1 p-4 sm:p-5 space-y-5">
          {totalMatches === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-serif text-lg font-semibold text-[#0F2242]">
                Tidak ada hasil untuk &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-xs text-[#64748B]">
                Coba gunakan kata kunci lebih singkat seperti &ldquo;E-Book&rdquo;, &ldquo;AI&rdquo;, atau &ldquo;Keuangan&rdquo;.
              </p>
            </div>
          ) : (
            <>
              {showProducts && matchedProducts.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C] flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    {q ? `Produk Digital (${matchedProducts.length})` : 'Produk Pilihan'}
                  </p>
                  <div className="divide-y divide-[#E2E8F0] bg-white border border-[#D9E1EC]">
                    {matchedProducts.slice(0, activeTab === 'products' ? 24 : 5).map((product) => {
                      const discount =
                        product.comparePrice && product.comparePrice > product.price
                          ? Math.round(
                              ((product.comparePrice - product.price) / product.comparePrice) * 100
                            )
                          : 0;
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => {
                            handleCloseAndReset();
                            onSelectProduct(product);
                          }}
                          className="w-full p-3 flex items-center gap-3 text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer group"
                        >
                          <div className="w-14 h-11 bg-[#0F2242] shrink-0 overflow-hidden">
                            <SafeImage
                              src={product.imageUrl}
                              alt={product.title}
                              fallbackTitle={product.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-semibold text-[#1D4ED8] truncate">
                              {product.category}
                            </p>
                            <p className="text-sm font-semibold text-[#0F172A] truncate group-hover:text-[#B91C1C]">
                              {product.title}
                            </p>
                            <div className="flex items-center gap-2 text-xs font-mono">
                              <span className="font-semibold text-[#B91C1C]">
                                {formatIDR(product.price)}
                              </span>
                              {discount >= 1 && (
                                <span className="text-[10px] font-bold text-[#15803D]">
                                  Hemat {discount}%
                                </span>
                              )}
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1D4ED8] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {showCourses && matchedCourses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
                    <PlayCircle className="w-3.5 h-3.5" />
                    {q ? `Kelas & eCourse (${matchedCourses.length})` : 'Kelas Video Populer'}
                  </p>
                  <div className="divide-y divide-[#E2E8F0] bg-white border border-[#D9E1EC]">
                    {matchedCourses.slice(0, activeTab === 'courses' ? 24 : 4).map((course) => (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => {
                          handleCloseAndReset();
                          onSelectCourse(course);
                        }}
                        className="w-full p-3 flex items-center gap-3 text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer group"
                      >
                        <div className="w-14 h-11 bg-[#0F2242] shrink-0 overflow-hidden">
                          <SafeImage
                            src={course.imageUrl}
                            alt={course.title}
                            fallbackTitle={course.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-semibold text-[#1D4ED8] truncate">
                            {course.category} · {course.level}
                          </p>
                          <p className="text-sm font-semibold text-[#0F172A] truncate group-hover:text-[#1D4ED8]">
                            {course.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {course.instructor}
                            {course.duration ? ` · ${course.duration}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1D4ED8] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showArticles && matchedArticles.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F2242] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    {q ? `Artikel & Jurnal (${matchedArticles.length})` : 'Artikel Terbaru'}
                  </p>
                  <div className="divide-y divide-[#E2E8F0] bg-white border border-[#D9E1EC]">
                    {matchedArticles.slice(0, activeTab === 'articles' ? 24 : 4).map((article) => (
                      <button
                        key={article.id}
                        type="button"
                        onClick={() => {
                          handleCloseAndReset();
                          onSelectArticle(article);
                        }}
                        className="w-full p-3 flex items-center gap-3 text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer group"
                      >
                        <div className="w-14 h-11 bg-[#0F2242] shrink-0 overflow-hidden">
                          <SafeImage
                            src={article.imageUrl}
                            alt={article.title}
                            fallbackTitle={article.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-semibold text-[#64748B] truncate">
                            {article.category} · {article.readTimeMinutes} mnt baca
                          </p>
                          <p className="text-sm font-semibold text-[#0F172A] truncate group-hover:text-[#B91C1C]">
                            {article.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate">{article.excerpt}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1D4ED8] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Quiet Trust Footer */}
        <div className="bg-white border-t border-[#D9E1EC] px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] shrink-0">
          <span className="inline-flex items-center gap-1.5 text-[#0F2242] font-medium">
            <Sparkles className="w-3.5 h-3.5 text-[#B91C1C]" />
            1x beli produk membuka semua Kelas Video &amp; bonus All-Access
          </span>
          <span className="hidden sm:inline font-mono text-[10px] text-[#94A3B8]">
            ESC untuk tutup
          </span>
        </div>
      </div>
    </div>
  );
}
