import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, BookOpen, Briefcase, CheckCircle2, Clock, GraduationCap, Heart, Lock, Play, Search, ShoppingBag, Unlock, Wrench } from 'lucide-react';
import type { AppView, Article, Course, Order, Product, SiteSettings } from '../../types/cms';
import { ASSET_IMAGES } from '../../lib/seedData';
import { formatDateID, formatIDR, getYouTubeThumbnailUrl } from '../../lib/formatters';
import { COURSE_PROGRESS_EVENT, getCourseProgressStats } from '../../lib/courseProgress';
import { WISHLIST_EVENT, getWishlistProductIds, toggleWishlistProduct } from '../../lib/productWishlist';
import { SafeImage } from '../common/SafeImage';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { OfflineIndicator } from '../common/OfflineIndicator';
import { FinancialCalculatorView } from './FinancialCalculatorView';
import { MyOrdersView } from './MyOrdersView';
import { PortfolioView } from './PortfolioView';
import { FaqView } from './FaqView';
import { DisclaimerView } from './DisclaimerView';
import { AboutView } from './AboutView';
import { RegisterFreeView } from './RegisterFreeView';
import { AllAccessPromoCard } from './AllAccessPromoCard';

interface StorefrontViewProps {
  currentView: AppView;
  settings: SiteSettings;
  products: Product[];
  courses: Course[];
  articles: Article[];
  orders: Order[];
  user: User | null;
  isAdmin?: boolean;
  hasCourseAccess?: boolean;
  ownedProductIds?: Set<string>;
  pendingProductIds?: Set<string>;
  cartCount: number;
  onNavigate: (view: AppView) => void;
  onOpenProductAccess?: () => void;
  onOpenCart: () => void;
  onSelectProduct: (product: Product) => void;
  onSelectCourse: (course: Course) => void;
  onAddToCart: (product: Product, qty: number) => void;
  onSelectArticle: (article: Article) => void;
  onSignIn: () => Promise<void>;
  onSubmitInquiry: (payload: {
    name: string;
    whatsapp: string;
    email: string;
    topic: string;
    message: string;
  }) => Promise<void>;
  isPreviewData: boolean;
}

export function StorefrontView({
  currentView,
  settings,
  products,
  courses,
  articles,
  orders,
  user,
  isAdmin = false,
  hasCourseAccess = false,
  ownedProductIds,
  pendingProductIds,
  cartCount,
  onNavigate,
  onOpenProductAccess,
  onOpenCart,
  onSelectProduct,
  onSelectCourse,
  onAddToCart,
  onSelectArticle,
  onSignIn,
  onSubmitInquiry,
  isPreviewData,
}: StorefrontViewProps) {
  const [productSearch, setProductSearch] = useState('');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [productSort, setProductSort] = useState<'default' | 'price-asc' | 'price-desc' | 'discount' | 'featured'>('default');
  const [courseSearch, setCourseSearch] = useState('');
  const [courseCategory, setCourseCategory] = useState('Semua');
  const [articleSearch, setArticleSearch] = useState('');
  const [articleCategory, setArticleCategory] = useState('Semua');
  const [progressTick, setProgressTick] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(() => getWishlistProductIds(user?.uid));

  useEffect(() => {
    setWishlistIds(getWishlistProductIds(user?.uid));
  }, [user?.uid]);

  useEffect(() => {
    const onProgress = () => setProgressTick((t) => t + 1);
    const onWishlist = () => setWishlistIds(getWishlistProductIds(user?.uid));
    window.addEventListener(COURSE_PROGRESS_EVENT, onProgress);
    window.addEventListener(WISHLIST_EVENT, onWishlist);
    return () => {
      window.removeEventListener(COURSE_PROGRESS_EVENT, onProgress);
      window.removeEventListener(WISHLIST_EVENT, onWishlist);
    };
  }, [user?.uid]);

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

  const matchesQuickProductFilter = (category: string, filterKey: string) => {
    const c = category.toLowerCase();
    if (filterKey === 'all') return true;
    if (filterKey === 'ebook') return /e-?\s?book|buku|panduan/.test(c);
    if (filterKey === 'ecourse') return /e-?\s?course|course|kelas|kursus|video/.test(c);
    if (filterKey === 'tools-web') return /tool|web|app|utilit|software|saas|prompt/.test(c);
    if (filterKey === 'jasa') return /jasa|layanan|service|konsultasi|agency|agensi/.test(c);
    return category === filterKey;
  };

  const quickProductFilters = useMemo(() => {
    const presets = [
      { key: 'all', label: 'Semua', icon: null },
      { key: 'ebook', label: 'E-Book', icon: BookOpen },
      { key: 'ecourse', label: 'E-Course', icon: GraduationCap },
      { key: 'tools-web', label: 'Tools Web', icon: Wrench },
      { key: 'jasa', label: 'Jasa', icon: Briefcase },
    ] as const;

    const base = presets.map((p) => ({
      ...p,
      count: publishedProducts.filter((item) => matchesQuickProductFilter(item.category, p.key)).length,
    }));

    const extraCats = Array.from(
      new Set(
        publishedProducts
          .map((item) => item.category)
          .filter(
            (cat) =>
              !['ebook', 'ecourse', 'tools-web', 'jasa'].some((k) =>
                matchesQuickProductFilter(cat, k)
              )
          )
      )
    ).map((cat) => ({
      key: cat,
      label: cat,
      icon: null,
      count: publishedProducts.filter((item) => item.category === cat).length,
    }));

    return [...base, ...extraCats];
  }, [publishedProducts]);

  const courseCategories = useMemo(() => {
    const cats = new Set(publishedCourses.map((c) => c.category));
    return ['Semua', ...Array.from(cats)];
  }, [publishedCourses]);

  const articleCategories = useMemo(() => {
    const cats = new Set(publishedArticles.map((a) => a.category));
    return ['Semua', ...Array.from(cats)];
  }, [publishedArticles]);

  const savedProductCount = useMemo(
    () => publishedProducts.filter((p) => wishlistIds.has(p.id)).length,
    [publishedProducts, wishlistIds]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = publishedProducts.filter((p) => {
      const matchCat =
        productFilter === 'wishlist'
          ? wishlistIds.has(p.id)
          : matchesQuickProductFilter(p.category, productFilter);
      const matchQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
    if (productSort === 'default') return list;
    const copy = [...list];
    if (productSort === 'price-asc') {
      copy.sort((a, b) => a.price - b.price);
    } else if (productSort === 'price-desc') {
      copy.sort((a, b) => b.price - a.price);
    } else if (productSort === 'discount') {
      const disc = (p: Product) =>
        p.comparePrice && p.comparePrice > p.price
          ? (p.comparePrice - p.price) / p.comparePrice
          : 0;
      copy.sort((a, b) => disc(b) - disc(a) || a.price - b.price);
    } else if (productSort === 'featured') {
      copy.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    }
    return copy;
  }, [publishedProducts, productFilter, productSearch, productSort, wishlistIds]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return publishedCourses.filter((c) => {
      const matchCat = courseCategory === 'Semua' || c.category === courseCategory;
      const matchQ =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.shortDesc.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.instructor.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [publishedCourses, courseCategory, courseSearch]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return publishedArticles.filter((a) => {
      const matchCat = articleCategory === 'Semua' || a.category === articleCategory;
      const matchQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [publishedArticles, articleCategory, articleSearch]);

  const renderCourseCard = (course: Course) => {
    const thumb =
      course.imageUrl ||
      getYouTubeThumbnailUrl(course.previewYoutubeUrl || course.youtubeUrl) ||
      '';
    const hasPreview = !hasCourseAccess && Boolean(course.previewYoutubeUrl);
    const progress =
      progressTick >= 0 && hasCourseAccess
        ? getCourseProgressStats(user?.uid, course.id, course.lessonCount ?? 0)
        : null;
    return (
      <article
        key={course.id}
        className="group bg-white border border-[#D9E1EC] flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#2563EB]/60"
      >
        <button
          type="button"
          onClick={() => onSelectCourse(course)}
          className="block w-full aspect-video overflow-hidden bg-[#0F2242] cursor-pointer text-left relative"
        >
          <SafeImage
            src={thumb}
            alt={course.title}
            fallbackTitle={course.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <span className="absolute inset-0 bg-[#0A1628]/25 group-hover:bg-[#0A1628]/40 transition-colors flex items-center justify-center">
            <span
              className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105 ${
                hasCourseAccess
                  ? 'bg-[#B91C1C]/95 text-white'
                  : hasPreview
                    ? 'bg-[#1D4ED8]/95 text-white'
                    : 'bg-[#0F2242]/95 text-[#FACC15] border border-[#FACC15]/60'
              }`}
            >
              {hasCourseAccess || hasPreview ? (
                <Play className="w-5 h-5 ml-0.5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </span>
          </span>
        </button>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
              <span className="text-[#1D4ED8] font-semibold truncate">{course.category}</span>
              <span className="shrink-0">
                {hasPreview ? 'Preview Materi 1' : course.level}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectCourse(course)}
              className="text-left block w-full cursor-pointer"
            >
              <h3 className="font-serif text-[19px] font-semibold text-[#0F172A] leading-snug group-hover:text-[#B91C1C] transition-colors">
                {course.title}
              </h3>
            </button>
            <p className="text-sm text-[#334155] line-clamp-2 leading-relaxed">{course.shortDesc}</p>
            {progress && progress.completed > 0 && (
              <div className="pt-1 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className={progress.isComplete ? 'text-[#15803D] font-semibold' : 'text-[#1D4ED8] font-semibold'}>
                    {progress.isComplete
                      ? 'Selesai 100%'
                      : `${progress.completed}/${progress.total} materi selesai`}
                  </span>
                  <span className="text-[#64748B]">{progress.percent}%</span>
                </div>
                <div className="w-full h-1.5 bg-[#E2E8F0] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      progress.isComplete ? 'bg-[#15803D]' : 'bg-[#1D4ED8]'
                    }`}
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#EEF2F7] flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5 text-xs text-[#64748B]">
              <p className="inline-flex items-center gap-1.5 text-[#0F172A] font-medium truncate max-w-full">
                <GraduationCap className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                <span className="truncate">{course.instructor}</span>
              </p>
              <p className="inline-flex items-center gap-1 text-[11px]">
                <Clock className="w-3 h-3 text-[#A16207] shrink-0" />
                <span>
                  {course.lessonCount && course.lessonCount > 0
                    ? `${course.lessonCount} materi${course.duration ? ` · ${course.duration}` : ''}`
                    : course.duration || 'Video kelas'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectCourse(course)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hasCourseAccess
                  ? 'bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white'
                  : hasPreview
                    ? 'bg-[#1D4ED8] text-white hover:bg-[#0F2242]'
                    : 'bg-[#EEF2F7] text-[#0F2242] border border-[#CBD5E1] hover:border-[#0F2242] hover:bg-[#0F2242] hover:text-[#FACC15]'
              }`}
            >
              {hasCourseAccess ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Tonton
                </>
              ) : hasPreview ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Preview
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Terkunci
                </>
              )}
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderProductCard = (product: Product) => {
    const isOwned = Boolean(ownedProductIds?.has(product.id));
    const isPending = !isOwned && Boolean(pendingProductIds?.has(product.id));
    const isSaved = wishlistIds.has(product.id);
    return (
      <article
        key={product.id}
        className="group bg-white border border-[#D9E1EC] flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#2563EB]/60"
      >
        <div className="relative w-full aspect-[4/3] overflow-hidden bg-[#0F2242]">
          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            className="block w-full h-full cursor-pointer text-left"
          >
            <SafeImage
              src={product.imageUrl}
              alt={product.title}
              fallbackTitle={product.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </button>
          {isOwned && product.price > 0 && (
            <span className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold tracking-wide bg-[#15803D] text-white shadow-sm">
              <CheckCircle2 className="w-3 h-3" />
              Sudah Dimiliki
            </span>
          )}
          {isPending && product.price > 0 && (
            <span className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold tracking-wide bg-[#FACC15] text-[#0F172A] shadow-sm">
              <Clock className="w-3 h-3" />
              Menunggu Bayar
            </span>
          )}
          {product.price === 0 && (
            <span className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold tracking-wide bg-[#15803D] text-white shadow-sm">
              <CheckCircle2 className="w-3 h-3" />
              Gratis Member
            </span>
          )}
          <button
            type="button"
            onClick={() => setWishlistIds(toggleWishlistProduct(user?.uid, product.id))}
            aria-pressed={isSaved}
            aria-label={isSaved ? `Hapus ${product.title} dari favorit` : `Simpan ${product.title} ke favorit`}
            title={isSaved ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            className={`absolute top-2.5 right-2.5 w-8 h-8 flex items-center justify-center border shadow-sm transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                : 'bg-white/95 border-[#CBD5E1] text-[#334155] hover:border-[#B91C1C] hover:text-[#B91C1C]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-white' : ''}`} />
          </button>
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
              <span className="text-[#1D4ED8] font-semibold">{product.category}</span>
              <span>{product.stock > 0 ? 'Tersedia' : 'Habis'}</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectProduct(product)}
              className="text-left block w-full cursor-pointer"
            >
              <h3 className="font-serif text-[19px] font-semibold text-[#0F172A] leading-snug group-hover:text-[#B91C1C] transition-colors">
                {product.title}
              </h3>
            </button>
            <p className="text-sm text-[#334155] line-clamp-2 leading-relaxed">{product.shortDesc}</p>
            {product.price === 0 ? (
              <p className="text-[11px] font-semibold text-[#15803D]">
                Terbuka gratis untuk pendaftar Daftar Gratis
              </p>
            ) : (
              <>
                {isOwned && (
                  <button
                    type="button"
                    onClick={() => (onOpenProductAccess ? onOpenProductAccess() : onNavigate('my-orders'))}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] hover:underline cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Buka akses di Dashboard
                  </button>
                )}
                {isPending && (
                  <button
                    type="button"
                    onClick={() => onNavigate('my-orders')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A16207] hover:underline cursor-pointer"
                  >
                    <Clock className="w-3 h-3" />
                    Cek status &amp; konfirmasi bayar
                  </button>
                )}
              </>
            )}
          </div>

          <div className="pt-4 border-t border-[#EEF2F7] flex items-center justify-between gap-3">
            <div>
              <p
                className={`font-mono text-[15px] font-semibold tabular-nums ${
                  product.price === 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {formatIDR(product.price)}
              </p>
              {product.comparePrice && product.comparePrice > product.price && (
                <p className="font-mono text-xs tabular-nums text-[#64748B] line-through">
                  {formatIDR(product.comparePrice)}
                </p>
              )}
            </div>
            {product.price === 0 ? (
              <button
                type="button"
                onClick={() => onSelectProduct(product)}
                className="px-4 py-2 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buka Gratis
              </button>
            ) : (
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => onAddToCart(product, 1)}
                className={`px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                  isOwned || isPending
                    ? 'border border-[#0F2242] bg-white text-[#0F2242] hover:bg-[#0F2242] hover:text-[#FACC15]'
                    : 'bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white'
                }`}
              >
                {isOwned || isPending ? 'Pesan Lagi' : 'Pesan'}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const renderArticleCard = (article: Article) => (
    <article
      key={article.id}
      className="group bg-white border border-[#D9E1EC] flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#EAB308]"
    >
      <button
        type="button"
        onClick={() => onSelectArticle(article)}
        className="block w-full aspect-[4/3] overflow-hidden bg-[#0F2242] cursor-pointer text-left"
      >
        <SafeImage
          src={article.imageUrl}
          alt={article.title}
          fallbackTitle={article.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </button>
      <div className="p-6 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
            <span className="text-[#A16207] font-semibold">{article.category}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDateID(article.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{article.readTimeMinutes} menit baca</span>
          </div>
          <button
            type="button"
            onClick={() => onSelectArticle(article)}
            className="text-left block w-full cursor-pointer"
          >
            <h3 className="font-serif text-xl font-semibold text-[#0F172A] leading-snug group-hover:text-[#1D4ED8] transition-colors">
              {article.title}
            </h3>
          </button>
          <p className="text-sm text-[#334155] leading-relaxed line-clamp-3">{article.excerpt}</p>
        </div>

        <div className="pt-4 border-t border-[#EEF2F7] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">Oleh {article.authorName}</span>
          <button
            type="button"
            onClick={() => onSelectArticle(article)}
            className="inline-flex items-center gap-1.5 font-semibold text-[#B91C1C] hover:text-[#0F2242] transition-colors cursor-pointer"
          >
            Baca Selengkapnya
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );

  return (
    <div className="min-h-[calc(100vh-68px)] flex flex-col justify-between">
      <main className="flex-1">
        {/* HOME VIEW */}
        {currentView === 'home' && (
          <>
            {/* Cyclops Blue, Deadpool Red & Wolverine Yellow Split Hero */}
            <section className="bg-[#0F2242] text-white border-b border-[#2563EB]/40">
              <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-6 px-5 sm:px-8 lg:pr-12 py-14 sm:py-20 lg:py-24 flex flex-col justify-center space-y-6">
                  <p className="text-xs font-semibold tracking-wider text-[#FACC15]">
                    {settings.heroEyebrow}
                  </p>
                  <h1
                    className="font-serif font-semibold text-white leading-[1.12] tracking-tight"
                    style={{ fontSize: 'clamp(2.2rem, 4vw, 3.5rem)' }}
                  >
                    {settings.heroTitle}
                  </h1>
                  <div className="triad-rule w-28" aria-hidden="true" />
                  <p className="text-[15.5px] text-[#CBD5E1] leading-[1.7] max-w-[52ch]">
                    {settings.heroSubtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-5 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('products')}
                      className="px-6 py-3 text-sm font-bold bg-[#B91C1C] text-white hover:bg-[#DC2626] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {settings.heroCtaText}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('articles')}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#FACC15] border-b-2 border-[#FACC15]/70 pb-0.5 hover:text-[#FDE047] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Baca Jurnal Editorial
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 relative min-h-[300px] sm:min-h-[380px] lg:min-h-full bg-[#0A1628] overflow-hidden">
                  <SafeImage
                    src={ASSET_IMAGES.hero}
                    alt="Pria Indonesia mengetik di depan laptop dengan tablet, smartphone, dan visualisasi AI di studio modern Radena Digital"
                    fallbackTitle="Radena Digital"
                    className="w-full h-full object-cover object-[65%_center]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0F2242]/65 via-[#0F2242]/10 to-transparent pointer-events-none hidden lg:block" />
                </div>
              </div>
            </section>

            {/* Full-width 4-column Quantitative Strip */}
            <section className="bg-white border-b border-[#D9E1EC]">
              <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#B91C1C]">
                    {publishedProducts.length}
                  </p>
                  <p className="text-xs sm:text-sm text-[#334155] mt-1">Produk Digital Aktif</p>
                </div>
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D4ED8]">
                    {publishedCourses.length}
                  </p>
                  <p className="text-xs sm:text-sm text-[#334155] mt-1">Kelas &amp; eCourse Video</p>
                </div>
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#A16207]">
                    {publishedArticles.length}
                  </p>
                  <p className="text-xs sm:text-sm text-[#334155] mt-1">Artikel Jurnal Terbit</p>
                </div>
                <div>
                  <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#0F2242]">
                    1x Beli
                  </p>
                  <p className="text-xs sm:text-sm text-[#334155] mt-1">Buka Semua Kelas &amp; Bonus</p>
                </div>
              </div>
            </section>

            {/* Featured Products */}
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D9E1EC] pb-5">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#B91C1C]">Koleksi Pilihan</p>
                  <h2 className="font-serif text-3xl font-semibold text-[#0F172A]">Produk Digital Unggulan</h2>
                </div>
                <div className="flex items-center gap-4">
                  {cartCount > 0 && (
                    <button
                      type="button"
                      onClick={onOpenCart}
                      className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Keranjang ({cartCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#B91C1C] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Lihat Semua Produk
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isPreviewData && (
                <p className="text-xs text-[#64748B]">
                  Menampilkan katalog kurasi awal. Masuk ke Dashboard untuk mengelola produk dan artikel secara langsung.
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {publishedProducts.slice(0, 3).map(renderProductCard)}
              </div>
            </section>

            {/* Featured Kelas & eCourse */}
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-16 sm:pb-20 space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D9E1EC] pb-5">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#1D4ED8]">Bonus Pembelian Produk</p>
                  <h2 className="font-serif text-3xl font-semibold text-[#0F172A]">Kelas &amp; eCourse Unggulan</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#B91C1C] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Lihat Semua Kelas
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {publishedCourses.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {publishedCourses.slice(0, 3).map(renderCourseCard)}
                </div>
              ) : (
                <div className="py-14 text-center bg-white border border-[#D9E1EC] space-y-2 px-6">
                  <p className="font-serif text-xl text-[#0F2242]">Kelas &amp; eCourse segera hadir</p>
                  <p className="text-sm text-[#64748B]">
                    Materi video pilihan akan tampil di sini setelah diterbitkan melalui Dashboard.
                  </p>
                </div>
              )}

              <AllAccessPromoCard courseCount={publishedCourses.length} onNavigate={onNavigate} />
            </section>

            {/* Featured Articles */}
            <section className="bg-[#EEF2F7]/80 border-y border-[#D9E1EC]">
              <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#CBD5E1] pb-5">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#A16207]">Publikasi CMS</p>
                    <h2 className="font-serif text-3xl font-semibold text-[#0F172A]">Jurnal &amp; Artikel Terbaru</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('articles')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#B91C1C] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Semua Artikel
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {publishedArticles.slice(0, 3).map(renderArticleCard)}
                </div>
              </div>
            </section>

            {/* Brand Philosophy */}
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-5 aspect-[4/3] overflow-hidden bg-[#0F2242]">
                  <SafeImage
                    src={ASSET_IMAGES.editorialDesk}
                    alt="Studio editorial Radena Digital"
                    fallbackTitle="Radena Digital Studio"
                  />
                </div>
                <div className="lg:col-span-7 space-y-5 lg:pl-4">
                  <p className="text-xs font-semibold text-[#1D4ED8]">
                    Tentang Radena Digital · Hadir Sejak 2021
                  </p>
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
                    {settings.aboutTitle}
                  </h2>
                  <div className="triad-rule w-20" aria-hidden="true" />
                  <p className="text-[15.5px] text-[#334155] leading-[1.75] max-w-[60ch]">
                    {settings.aboutBody}
                  </p>
                  <p className="text-xs font-mono text-[#0F2242] bg-white border border-[#D9E1EC] px-3 py-2 inline-block">
                    Legalitas NIB: <strong className="text-[#B91C1C]">1207220048734</strong> · KBLI 62090
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={() => onNavigate('about')}
                      className="px-5 py-2.5 text-sm font-semibold bg-[#0F2242] text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      Kenali Lebih Dekat
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="text-sm font-semibold text-[#B91C1C] hover:text-[#0F2242] border-b-2 border-[#FACC15] pb-0.5 transition-colors cursor-pointer"
                    >
                      Masuk Dashboard
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* PRODUCTS VIEW */}
        {currentView === 'products' && (
          <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#D9E1EC] pb-6">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs font-semibold text-[#B91C1C]">Mesin Aset Digital</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
                  E-Book, E-Course, Tools &amp; Jasa UMKM
                </h1>
                <p className="text-sm text-[#334155] leading-relaxed">
                  Dapatkan panduan praktis, tools siap pakai, dan layanan digital untuk mempercepat kerja serta pertumbuhan bisnis Anda—lengkap dengan akses terpusat di Dashboard, pembaruan materi, dan bonus tambahan untuk pembeli terverifikasi.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
              >
                <ShoppingBag className="w-4 h-4" />
                Keranjang ({cartCount})
              </button>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Filter kategori produk"
                className="flex flex-wrap items-center gap-1.5"
              >
                {quickProductFilters.map((f) => {
                  const Icon = f.icon;
                  const active = productFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setProductFilter(f.key)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                          : 'bg-white text-[#334155] border-[#D9E1EC] hover:border-[#0F2242]/50 hover:text-[#0F172A]'
                      }`}
                    >
                      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                      <span>{f.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-[#FDE047]/80' : 'text-[#64748B]'
                        }`}
                      >
                        ({f.count})
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="tab"
                  aria-selected={productFilter === 'wishlist'}
                  onClick={() => setProductFilter((prev) => (prev === 'wishlist' ? 'all' : 'wishlist'))}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    productFilter === 'wishlist'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-white text-[#334155] border-[#D9E1EC] hover:border-[#B91C1C] hover:text-[#B91C1C]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 shrink-0 ${productFilter === 'wishlist' ? 'fill-white' : ''}`} />
                  <span>Favorit</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      productFilter === 'wishlist' ? 'text-white/90' : 'text-[#64748B]'
                    }`}
                  >
                    ({savedProductCount})
                  </span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto shrink-0">
                <select
                  aria-label="Urutkan produk"
                  value={productSort}
                  onChange={(e) =>
                    setProductSort(
                      e.target.value as 'default' | 'price-asc' | 'price-desc' | 'discount' | 'featured'
                    )
                  }
                  className="px-3 py-2 text-xs font-semibold bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none cursor-pointer sm:w-44 shrink-0"
                >
                  <option value="default">Urutan: Rekomendasi</option>
                  <option value="price-asc">Harga: Termurah</option>
                  <option value="price-desc">Harga: Termahal</option>
                  <option value="discount">Diskon Terbesar</option>
                  <option value="featured">Produk Unggulan</option>
                </select>
                <div className="relative w-full sm:w-64 shrink-0">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Cari produk digital..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-16 px-6 text-center bg-white border border-[#D9E1EC] space-y-4">
                <div className="space-y-1.5">
                  <p className="font-serif text-xl text-[#0F2242]">
                    {productFilter === 'wishlist' ? 'Belum ada produk favorit' : 'Produk tidak ditemukan'}
                  </p>
                  <p className="text-sm text-[#64748B]">
                    {productFilter === 'wishlist'
                      ? 'Klik ikon hati pada produk yang kamu incar untuk menyimpannya di sini.'
                      : productFilter === 'ecourse' && publishedCourses.length > 0
                      ? `Saat ini belum ada produk di kategori E-Course, tetapi tersedia ${publishedCourses.length} kelas video di halaman eCourse.`
                      : 'Coba gunakan kata kunci pencarian atau pilih kategori lainnya.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {(productFilter !== 'all' || productSearch.trim().length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setProductFilter('all');
                        setProductSearch('');
                      }}
                      className="px-4 py-2 text-xs font-semibold border border-[#0F2242] text-[#0F2242] hover:bg-[#0F2242] hover:text-[#FACC15] transition-colors cursor-pointer"
                    >
                      Tampilkan Semua Produk
                    </button>
                  )}
                  {productFilter === 'ecourse' && publishedCourses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigate('courses')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                    >
                      Buka Halaman eCourse
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredProducts.map(renderProductCard)}
              </div>
            )}
          </section>
        )}

        {/* COURSES / eCOURSE VIEW */}
        {currentView === 'courses' && (
          <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#D9E1EC] pb-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold text-[#B91C1C]">Kelas &amp; eCourse Video</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
                  Belajar Praktis Kapan Saja
                </h1>
                <p className="text-sm text-[#334155] leading-relaxed">
                  Kumpulan kelas video terarah untuk membantu Anda menguasai pemasaran digital, produktivitas AI, website UMKM, dan strategi bisnis secara langsung dari layar Anda.{' '}
                  <strong className="text-[#0F2242]">
                    Semua Kelas &amp; eCourse dapat dibuka dengan membeli salah satu Produk yang tersedia di katalog Radena Digital.
                  </strong>
                </p>
              </div>
              <p className="text-xs font-mono text-[#64748B] whitespace-nowrap self-start md:self-auto">
                <strong className="text-[#0F2242]">{publishedCourses.length}</strong> kelas tersedia
              </p>
            </div>

            {/* Access Status Notice Banner */}
            <div
              className={`border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                hasCourseAccess
                  ? 'bg-[#EFF6FF] border-[#93C5FD]'
                  : 'bg-[#FFFBEB] border-[#EAB308]/70'
              }`}
            >
              <div className="flex items-start gap-3">
                {hasCourseAccess ? (
                  <Unlock className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
                ) : (
                  <Lock className="w-5 h-5 text-[#A16207] shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#0F2242]">
                    {hasCourseAccess
                      ? 'Akses Semua Kelas & eCourse Aktif'
                      : 'Syarat Membuka Kelas & eCourse'}
                  </p>
                  <p className="text-xs text-[#334155] leading-relaxed">
                    {hasCourseAccess
                      ? 'Akun Anda memiliki akses penuh untuk menonton seluruh kelas beserta daftar materinya.'
                      : 'Pengguna/pelanggan dapat membuka semua Kelas & eCourse cukup dengan membeli salah satu Produk yang tersedia (setelah pesanan berstatus Dibayar atau Selesai).'}
                  </p>
                </div>
              </div>
              {!hasCourseAccess && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Lihat Produk
                  </button>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => {
                        void onSignIn();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#0F2242] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Login
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC]">
                {courseCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCourseCategory(cat)}
                    className={`px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      courseCategory === cat
                        ? 'bg-[#0F2242] text-[#FACC15]'
                        : 'text-[#334155] hover:text-[#0F172A]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Cari judul kelas atau pemateri..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {filteredCourses.length === 0 ? (
              <div className="py-16 text-center bg-white border border-[#D9E1EC] space-y-2 px-6">
                <p className="font-serif text-xl text-[#0F2242]">
                  {publishedCourses.length === 0 ? 'Belum ada kelas yang diterbitkan' : 'Kelas tidak ditemukan'}
                </p>
                <p className="text-sm text-[#64748B]">
                  {publishedCourses.length === 0
                    ? 'Admin dapat menambahkan kelas atau eCourse video YouTube melalui menu CMS Kelas di Dashboard.'
                    : 'Coba gunakan kata kunci pencarian atau kategori kelas lainnya.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredCourses.map(renderCourseCard)}
              </div>
            )}
          </section>
        )}

        {/* INTERACTIVE FINANCIAL CALCULATOR TOOL */}
        {currentView === 'tools' && (
          <FinancialCalculatorView
            products={publishedProducts}
            orders={orders}
            isSignedIn={Boolean(user)}
            userId={user?.uid}
            isAdmin={isAdmin}
            onSignIn={onSignIn}
            onSelectProduct={onSelectProduct}
            onNavigate={onNavigate}
          />
        )}

        {/* BUYER ORDERS PORTAL */}
        {currentView === 'my-orders' && (
          <MyOrdersView
            user={user}
            orders={orders}
            settings={settings}
            onSignIn={onSignIn}
            onNavigate={onNavigate}
          />
        )}

        {/* ARTICLES VIEW */}
        {currentView === 'articles' && (
          <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
            <div className="border-b border-[#D9E1EC] pb-6 space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-[#A16207]">Jurnal &amp; Edukasi</p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
                Panduan Aset Digital, AI &amp; UMKM
              </h1>
              <p className="text-sm text-[#334155]">
                Artikel edukasi seputar e-book interaktif, produktivitas AI, dan pengelolaan website UMKM langsung dari CMS Radena Digital.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC]">
                {articleCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setArticleCategory(cat)}
                    className={`px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      articleCategory === cat
                        ? 'bg-[#0F2242] text-[#FACC15]'
                        : 'text-[#334155] hover:text-[#0F172A]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  placeholder="Cari judul atau penulis..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {filteredArticles.length === 0 ? (
              <div className="py-16 text-center bg-white border border-[#D9E1EC] space-y-2">
                <p className="font-serif text-xl text-[#0F2242]">Artikel tidak ditemukan</p>
                <p className="text-sm text-[#64748B]">Sesuaikan kata kunci atau pilih kategori artikel lainnya.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredArticles.map(renderArticleCard)}
              </div>
            )}
          </section>
        )}

        {/* ABOUT VIEW */}
        {currentView === 'about' && (
          <AboutView settings={settings} onNavigate={onNavigate} />
        )}

        {/* PORTFOLIO VIEW */}
        {currentView === 'portfolio' && (
          <PortfolioView settings={settings} onNavigate={onNavigate} />
        )}

        {/* FAQ VIEW */}
        {currentView === 'faq' && (
          <FaqView settings={settings} onNavigate={onNavigate} />
        )}

        {/* REGISTER FREE VIEW */}
        {currentView === 'register' && (
          <RegisterFreeView
            settings={settings}
            user={user}
            onNavigate={onNavigate}
            onSignIn={onSignIn}
            onSubmitInquiry={onSubmitInquiry}
          />
        )}

        {/* DISCLAIMER VIEW */}
        {currentView === 'disclaimer' && (
          <DisclaimerView settings={settings} onNavigate={onNavigate} />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#0A1628] text-[#CBD5E1]">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-label="Kembali ke beranda Radena Digital"
              className="inline-flex items-center cursor-pointer transition-opacity hover:opacity-90"
            >
              <img
                src="/assets/aistudio/radena-digital-logo-transparent.png"
                alt="Radena Digital — Your Alternative Digital Solutions"
                className="h-11 sm:h-12 w-auto object-contain select-none"
              />
            </button>
            <p className="text-xs text-[#94A3B8]">
              © {new Date().getFullYear()} Radena Digital · {settings.contactEmail}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Beranda
            </button>
            <button type="button" onClick={() => onNavigate('products')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Produk
            </button>
            <button type="button" onClick={() => onNavigate('courses')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Kelas
            </button>
            <button type="button" onClick={() => onNavigate('portfolio')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Portofolio
            </button>
            <button type="button" onClick={() => onNavigate('tools')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Tools Gratis
            </button>
            <button type="button" onClick={() => onNavigate('articles')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Artikel
            </button>
            <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Tentang
            </button>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Daftar Gratis
            </button>
            <button type="button" onClick={() => onNavigate('faq')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              FAQ
            </button>
            <button type="button" onClick={() => onNavigate('disclaimer')} className="hover:text-[#FACC15] transition-colors cursor-pointer">
              Disclaimer
            </button>
            <PWAInstallButton variant="footer" />
          </div>
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
}
