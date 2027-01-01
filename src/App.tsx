import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CheckCircle2, X } from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './lib/firebase';
import {
  DEFAULT_SITE_SETTINGS,
  DEMO_ORDERS_SEED,
  PREVIEW_ARTICLES,
  PREVIEW_PRODUCTS,
} from './lib/seedData';
import {
  extractErrorMessage,
  formatDateID,
  normalizeWhatsAppNumber,
  slugifyClient,
  sortProductsByOrder,
} from './lib/formatters';
import { computeAnalyticsSummary } from './lib/analytics';
import {
  cacheProductImage,
  isProductImageRef,
  makeProductImageRef,
  removeCachedProductImage,
} from './lib/productImage';
import type {
  AdminTab,
  AnalyticsSummary,
  AppView,
  Article,
  CartItem,
  Coupon,
  Course,
  CoursePrivate,
  ExtraBonus,
  Inquiry,
  InquiryStatus,
  Order,
  OrderStatus,
  PaymentProofUpload,
  Product,
  ProductAccess,
  PromoBarTarget,
  SiteSettings,
  UserProfile,
  UserRole,
} from './types/cms';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Navbar } from './components/storefront/Navbar';
import { GlobalSearchModal } from './components/storefront/GlobalSearchModal';
import { StorefrontView } from './components/storefront/StorefrontView';
import { CartDrawer, type AppliedCoupon } from './components/storefront/CartDrawer';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { CoursePlayerModal } from './components/storefront/CoursePlayerModal';
import { ArticleReaderModal } from './components/storefront/ArticleReaderModal';
import { FloatingWhatsAppButton } from './components/storefront/FloatingWhatsAppButton';
import { AdminDashboard } from './components/admin/AdminDashboard';
import type { ProductFormInput } from './components/admin/ProductCmsPanel';
import type { CourseFormInput } from './components/admin/CourseCmsPanel';
import type { ArticleFormInput } from './components/admin/ArticleCmsPanel';
import type { CouponFormInput } from './components/admin/CouponsPanel';
import type { ExtraBonusFormInput } from './components/admin/ExtraBonusPanel';
import type { CustomerFormInput, CustomerSummaryRow } from './components/admin/UsersPanel';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeOrderCode(): string {
  const yr = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RDN-${yr}-${rand}`;
}

type PendingModalRoute = {
  type: 'product' | 'article' | 'course';
  slug: string;
};

interface ParsedRoute {
  view: AppView;
  adminTab: AdminTab | null;
  pendingModal: PendingModalRoute | null;
}

const VIEW_TO_PATH: Record<AppView, string> = {
  home: '/',
  products: '/produk',
  courses: '/kelas',
  portfolio: '/portofolio',
  tools: '/tools',
  articles: '/artikel',
  'my-orders': '/pesanan',
  about: '/tentang',
  register: '/daftar',
  faq: '/faq',
  disclaimer: '/disclaimer',
  admin: '/dashboard',
};

const VIEW_TITLES: Record<AppView, string> = {
  home: 'Radena Digital — Mesin Aset Digital & Edukasi UMKM',
  products: 'Katalog Produk Digital — Radena Digital',
  courses: 'Kelas & eCourse — Radena Digital',
  portfolio: 'Portofolio Karya — Radena Digital',
  tools: 'Tools & Pustaka Prompt AI — Radena Digital',
  articles: 'Artikel & Panduan — Radena Digital',
  'my-orders': 'Pesanan Saya — Radena Digital',
  about: 'Tentang Kami — Radena Digital',
  register: 'Daftar Gratis — Radena Digital',
  faq: 'FAQ & Bantuan — Radena Digital',
  disclaimer: 'Disclaimer — Radena Digital',
  admin: 'Dashboard — Radena Digital',
};

function safeDecodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg).trim();
  } catch {
    return seg.trim();
  }
}

function parseAppRoute(rawPathname: string): ParsedRoute {
  const path = (rawPathname || '/').replace(/\/+$/, '') || '/';
  if (path.startsWith('/produk/')) {
    const slug = safeDecodeSegment(path.slice('/produk/'.length));
    return {
      view: 'products',
      adminTab: null,
      pendingModal: slug ? { type: 'product', slug } : null,
    };
  }
  if (path.startsWith('/artikel/')) {
    const slug = safeDecodeSegment(path.slice('/artikel/'.length));
    return {
      view: 'articles',
      adminTab: null,
      pendingModal: slug ? { type: 'article', slug } : null,
    };
  }
  if (path.startsWith('/kelas/')) {
    const slug = safeDecodeSegment(path.slice('/kelas/'.length));
    return {
      view: 'courses',
      adminTab: null,
      pendingModal: slug ? { type: 'course', slug } : null,
    };
  }
  if (path === '/produk' || path === '/katalog') return { view: 'products', adminTab: null, pendingModal: null };
  if (path === '/artikel' || path === '/blog') return { view: 'articles', adminTab: null, pendingModal: null };
  if (path === '/disclaimer') return { view: 'disclaimer', adminTab: null, pendingModal: null };
  if (path === '/tentang' || path === '/about') return { view: 'about', adminTab: null, pendingModal: null };
  if (path === '/faq' || path === '/bantuan') return { view: 'faq', adminTab: null, pendingModal: null };
  if (path === '/daftar' || path === '/daftar-gratis') return { view: 'register', adminTab: null, pendingModal: null };
  if (path === '/portofolio' || path === '/portfolio') return { view: 'portfolio', adminTab: null, pendingModal: null };
  if (path === '/kelas' || path === '/ecourse' || path === '/kursus') {
    return { view: 'courses', adminTab: null, pendingModal: null };
  }
  if (path === '/pesanan' || path === '/orders') return { view: 'admin', adminTab: 'orders', pendingModal: null };
  if (path === '/dashboard' || path === '/admin') return { view: 'admin', adminTab: null, pendingModal: null };
  if (
    path === '/tools' ||
    path === '/bank-hook' ||
    path === '/pustaka-prompt' ||
    path === '/direktori-ai' ||
    path === '/tools-ai'
  ) {
    return { view: 'tools', adminTab: null, pendingModal: null };
  }
  return { view: 'home', adminTab: null, pendingModal: null };
}

function pushAppUrl(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  const current = window.location.pathname || '/';
  if (current === path) return;
  try {
    if (replace) {
      window.history.replaceState({}, '', path);
    } else {
      window.history.pushState({}, '', path);
    }
  } catch {
    // Ignore history restrictions in sandboxed environments
  }
}

export function RadenaApp() {
  const initialRoute = useMemo(
    () => (typeof window === 'undefined' ? parseAppRoute('/') : parseAppRoute(window.location.pathname)),
    []
  );
  const [currentView, setCurrentView] = useState<AppView>(initialRoute.view);
  const [requestedAdminTab, setRequestedAdminTab] = useState<AdminTab | null>(initialRoute.adminTab);
  const [pendingRoute, setPendingRoute] = useState<PendingModalRoute | null>(initialRoute.pendingModal);
  const initialPublicLoadedRef = useRef(false);
  const [publicLoaded, setPublicLoaded] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('member');
  const [isAdminSentinel, setIsAdminSentinel] = useState(false);
  const [courseAccessGranted, setCourseAccessGranted] = useState(false);

  const [publicProducts, setPublicProducts] = useState<Product[]>([]);
  const [publicCourses, setPublicCourses] = useState<Course[]>([]);
  const [publicArticles, setPublicArticles] = useState<Article[]>([]);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [productAccessMap, setProductAccessMap] = useState<Record<string, ProductAccess>>({});
  const [freeProductAccessMap, setFreeProductAccessMap] = useState<Record<string, ProductAccess>>({});
  const [adminCourses, setAdminCourses] = useState<Course[]>([]);
  const [coursePrivateMap, setCoursePrivateMap] = useState<Record<string, CoursePrivate>>({});
  const [adminArticles, setAdminArticles] = useState<Article[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [bonuses, setBonuses] = useState<ExtraBonus[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const notify = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const isBootstrappedAdmin = Boolean(
    user?.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL
  );
  const isAdmin = isBootstrappedAdmin || isAdminSentinel || userRole === 'admin';
  const canEditCms = isAdmin || userRole === 'editor';
  const hasPaidOrder = orders.some(
    (o) =>
      (!user || o.buyerUid === user.uid) &&
      (o.status === 'paid' || o.status === 'completed') &&
      o.totalAmount > 0
  );
  const hasCourseAccess = canEditCms || courseAccessGranted || hasPaidOrder;

  const { ownedProductIds, pendingProductIds } = useMemo(() => {
    const owned = new Set<string>();
    const pending = new Set<string>();
    if (!user) return { ownedProductIds: owned, pendingProductIds: pending };
    for (const o of orders) {
      if (o.buyerUid !== user.uid || !o.productId) continue;
      if ((o.status === 'paid' || o.status === 'completed') && o.totalAmount > 0) {
        owned.add(o.productId);
      } else if (o.status === 'pending') {
        pending.add(o.productId);
      }
    }
    return { ownedProductIds: owned, pendingProductIds: pending };
  }, [orders, user]);

  // Load public content (products, articles, site settings)
  const fetchPublicData = useCallback(async () => {
    try {
      const prodSnap = await getDocs(
        query(collection(db, 'products'), where('status', '==', 'published'), limit(50))
      );
      setPublicProducts(
        sortProductsByOrder(
          prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        )
      );
    } catch (err) {
      console.warn('Public products read skipped:', err);
    }

    try {
      const courseSnap = await getDocs(
        query(collection(db, 'courses'), where('status', '==', 'published'), limit(50))
      );
      const list = courseSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }));
      list.sort((a, b) => {
        const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
      setPublicCourses(list);
    } catch (err) {
      console.warn('Public courses read skipped:', err);
    }

    try {
      const artSnap = await getDocs(
        query(collection(db, 'articles'), where('status', '==', 'published'), limit(50))
      );
      setPublicArticles(artSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Article, 'id'>) })));
    } catch (err) {
      console.warn('Public articles read skipped:', err);
    }

    try {
      const settingsSnap = await getDoc(doc(db, 'siteSettings', 'main'));
      if (settingsSnap.exists()) {
        const data = settingsSnap.data() as SiteSettings;
        const storedWa = data.whatsappNumber?.trim() || '';
        const normalizedStoredWa = normalizeWhatsAppNumber(storedWa);
        setSettings({
          ...DEFAULT_SITE_SETTINGS,
          ...data,
          whatsappNumber:
            !normalizedStoredWa || normalizedStoredWa === '6285811391953'
              ? DEFAULT_SITE_SETTINGS.whatsappNumber
              : storedWa,
        });
      }
    } catch (err) {
      console.warn('Public settings read skipped:', err);
    } finally {
      if (!initialPublicLoadedRef.current) {
        initialPublicLoadedRef.current = true;
        setPublicLoaded(true);
      }
    }
  }, []);

  // Load privileged admin/editor data
  const fetchAdminData = useCallback(
    async (activeUser: User, roleIsAdmin: boolean, roleCanEdit: boolean) => {
      if (roleCanEdit) {
        try {
          const pSnap = await getDocs(query(collection(db, 'products'), limit(100)));
          setAdminProducts(
            sortProductsByOrder(
              pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
            )
          );
        } catch (err) {
          console.warn('Admin products load error:', err);
        }

        try {
          const accessSnap = await getDocs(query(collection(db, 'productAccess'), limit(100)));
          const nextMap: Record<string, ProductAccess> = {};
          accessSnap.docs.forEach((d) => {
            nextMap[d.id] = { id: d.id, ...(d.data() as Omit<ProductAccess, 'id'>) };
          });
          setProductAccessMap(nextMap);
        } catch (err) {
          console.warn('Product access load skipped:', err);
        }

        try {
          const cSnap = await getDocs(query(collection(db, 'courses'), limit(100)));
          const list = cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }));
          list.sort((a, b) => {
            const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
          setAdminCourses(list);
        } catch (err) {
          console.warn('Admin courses load error:', err);
        }

        try {
          const cpSnap = await getDocs(query(collection(db, 'coursePrivate'), limit(100)));
          const nextPrivMap: Record<string, CoursePrivate> = {};
          cpSnap.docs.forEach((d) => {
            nextPrivMap[d.id] = { id: d.id, ...(d.data() as Omit<CoursePrivate, 'id'>) };
          });
          setCoursePrivateMap(nextPrivMap);
        } catch (err) {
          console.warn('Course private load skipped:', err);
        }

        try {
          const aSnap = await getDocs(query(collection(db, 'articles'), limit(100)));
          setAdminArticles(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Article, 'id'>) })));
        } catch (err) {
          console.warn('Admin articles load error:', err);
        }
      }

      if (roleIsAdmin) {
        try {
          const oSnap = await getDocs(query(collection(db, 'orders'), limit(200)));
          const list = oSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
          list.sort((a, b) => {
            const ta =
              a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
                ? a.createdAt.toMillis()
                : a.createdAt
                  ? Date.parse(String(a.createdAt)) || 0
                  : 0;
            const tb =
              b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
                ? b.createdAt.toMillis()
                : b.createdAt
                  ? Date.parse(String(b.createdAt)) || 0
                  : 0;
            if (ta !== tb) return tb - ta;
            return b.monthKey.localeCompare(a.monthKey);
          });
          setOrders(list);
        } catch (err) {
          console.warn('Admin orders load error:', err);
        }

        try {
          const uSnap = await getDocs(query(collection(db, 'users'), limit(100)));
          setUsersList(uSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) })));
        } catch (err) {
          console.warn('Admin users load error:', err);
        }

        try {
          const cSnap = await getDocs(query(collection(db, 'coupons'), limit(100)));
          setCoupons(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) })));
        } catch (err) {
          console.warn('Admin coupons load error:', err);
        }

        try {
          const iSnap = await getDocs(query(collection(db, 'inquiries'), limit(200)));
          const list = iSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Inquiry, 'id'>) }));
          list.sort((a, b) => {
            const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
          setInquiries(list);
        } catch (err) {
          console.warn('Admin inquiries load error:', err);
        }

        try {
          const bSnap = await getDocs(query(collection(db, 'bonuses'), limit(100)));
          const list = bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExtraBonus, 'id'>) }));
          list.sort((a, b) => {
            const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
          setBonuses(list);
        } catch (err) {
          console.warn('Admin bonuses load error:', err);
        }
      } else {
        // Non-admin only queries their own orders and active bonuses
        try {
          const ownOrdersSnap = await getDocs(
            query(collection(db, 'orders'), where('buyerUid', '==', activeUser.uid), limit(50))
          );
          setOrders(ownOrdersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
        } catch (err) {
          console.warn('User orders load skipped:', err);
        }

        try {
          const activeBonusSnap = await getDocs(
            query(collection(db, 'bonuses'), where('status', '==', 'active'), limit(100))
          );
          const list = activeBonusSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExtraBonus, 'id'>) }));
          list.sort((a, b) => {
            const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
          setBonuses(list);
        } catch (err) {
          console.warn('User bonuses load skipped:', err);
        }
        try {
          const accessDoc = await getDoc(doc(db, 'courseAccess', activeUser.uid));
          setCourseAccessGranted(accessDoc.exists() && accessDoc.data()?.active === true);
        } catch {
          setCourseAccessGranted(false);
        }
      }
    },
    []
  );

  // Sync Firebase auth & user profile
  useEffect(() => {
    void fetchPublicData();

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setUserRole('member');
        setIsAdminSentinel(false);
        setCourseAccessGranted(false);
        setAdminProducts([]);
        setProductAccessMap({});
        setFreeProductAccessMap({});
        setAdminCourses([]);
        setCoursePrivateMap({});
        setAdminArticles([]);
        setCoupons([]);
        setBonuses([]);
        setInquiries([]);
        setOrders([]);
        setUsersList([]);
        setAuthReady(true);
        return;
      }

      const bootstrapped = Boolean(
        nextUser.emailVerified && nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL
      );
      let sentinelExists = false;
      let resolvedRole: UserRole = bootstrapped ? 'admin' : 'member';

      try {
        const sentinelSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        sentinelExists = sentinelSnap.exists();
        if (sentinelExists) resolvedRole = 'admin';
      } catch {
        // Sentinel check optional
      }

      try {
        const profileRef = doc(db, 'users', nextUser.uid);
        const profileSnap = await getDoc(profileRef);
        if (profileSnap.exists()) {
          const data = profileSnap.data() as UserProfile;
          if (!bootstrapped && !sentinelExists) {
            resolvedRole = data.role;
          }
        } else if (nextUser.email && nextUser.emailVerified) {
          await setDoc(profileRef, {
            displayName: (nextUser.displayName || nextUser.email.split('@')[0]).slice(0, 100),
            email: nextUser.email.slice(0, 160),
            role: bootstrapped ? 'admin' : 'member',
            status: 'active',
            photoUrl: nextUser.photoURL?.startsWith('https://') ? nextUser.photoURL : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('Profile sync error:', err);
      }

      setIsAdminSentinel(sentinelExists);
      setUserRole(resolvedRole);
      setAuthReady(true);
      await fetchAdminData(nextUser, bootstrapped || sentinelExists || resolvedRole === 'admin', bootstrapped || sentinelExists || resolvedRole === 'admin' || resolvedRole === 'editor');
    });

    return () => unsub();
  }, [fetchAdminData, fetchPublicData]);

  // Load individual productAccess docs ONLY for published free (Rp 0) products when signed in as non-admin member
  useEffect(() => {
    if (!user || canEditCms) {
      setFreeProductAccessMap({});
      return;
    }
    const freeProducts = publicProducts
      .filter((p) => p.status === 'published' && p.price === 0 && /^[a-zA-Z0-9_-]{1,128}$/.test(p.id))
      .slice(0, 30);
    if (freeProducts.length === 0) {
      setFreeProductAccessMap({});
      return;
    }
    let active = true;
    const loadFreeAccess = async () => {
      const nextMap: Record<string, ProductAccess> = {};
      await Promise.all(
        freeProducts.map(async (prod) => {
          try {
            const snap = await getDoc(doc(db, 'productAccess', prod.id));
            if (snap.exists()) {
              nextMap[prod.id] = { id: snap.id, ...(snap.data() as Omit<ProductAccess, 'id'>) };
            }
          } catch {
            // Skip if access doc missing or rule denies (never falls back to paid products)
          }
        })
      );
      if (active) setFreeProductAccessMap(nextMap);
    };
    void loadFreeAccess();
    return () => {
      active = false;
    };
  }, [user, canEditCms, publicProducts]);

  // Compute sales analytics immediately client-side so revenue & charts always work on static hosting,
  // and optionally sync with Node.js API when available.
  const localAnalytics = useMemo(() => computeAnalyticsSummary(orders), [orders]);

  useEffect(() => {
    let active = true;
    setAnalytics(localAnalytics);

    const computeAnalytics = async () => {
      setAnalyticsLoading(false);
      try {
        const resp = await fetch('/api/analytics/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orders: orders.map((o) => ({
              orderCode: o.orderCode,
              category: o.category,
              totalAmount: o.totalAmount,
              monthKey: o.monthKey,
              status: o.status,
            })),
          }),
        });
        const contentType = resp.headers.get('content-type') || '';
        if (resp.ok && contentType.includes('application/json') && active) {
          const json = (await resp.json()) as AnalyticsSummary;
          if (
            json &&
            typeof json.totalRevenue === 'number' &&
            Array.isArray(json.categoryBreakdown) &&
            Array.isArray(json.monthlySeries)
          ) {
            setAnalytics(json);
          }
        }
      } catch {
        // Fallback already populated via localAnalytics
      }
    };
    void computeAnalytics();
    return () => {
      active = false;
    };
  }, [orders, localAnalytics]);

  // Public display data falls back to curated preview only when Firestore has no published entries yet
  const displayProducts = useMemo(
    () => (publicProducts.length > 0 ? publicProducts : PREVIEW_PRODUCTS),
    [publicProducts]
  );
  const displayArticles = useMemo(
    () => (publicArticles.length > 0 ? publicArticles : PREVIEW_ARTICLES),
    [publicArticles]
  );
  const isPreviewData = publicProducts.length === 0 && publicArticles.length === 0;

  // Navigation & shareable deep-link modal helpers
  const navigateToView = useCallback((view: AppView, adminTabOverride?: AdminTab) => {
    setSelectedProduct(null);
    setSelectedCourse(null);
    setSelectedArticle(null);
    setPendingRoute(null);
    if (view === 'my-orders') {
      setRequestedAdminTab('orders');
      setCurrentView('admin');
      pushAppUrl('/pesanan');
    } else {
      if (adminTabOverride) {
        setRequestedAdminTab(adminTabOverride);
      }
      setCurrentView(view);
      pushAppUrl(view === 'admin' && adminTabOverride === 'orders' ? '/pesanan' : VIEW_TO_PATH[view]);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openProductModal = useCallback((product: Product) => {
    setSelectedCourse(null);
    setSelectedArticle(null);
    setPendingRoute(null);
    setSelectedProduct(product);
    const slug = (product.slug || product.id).trim();
    pushAppUrl(`/produk/${encodeURIComponent(slug)}`);
  }, []);

  const closeProductModal = useCallback(() => {
    setSelectedProduct(null);
    setPendingRoute(null);
    pushAppUrl(VIEW_TO_PATH[currentView] || '/', true);
  }, [currentView]);

  const openCourseModal = useCallback((course: Course) => {
    setSelectedProduct(null);
    setSelectedArticle(null);
    setPendingRoute(null);
    setSelectedCourse(course);
    const slug = (course.slug || course.id).trim();
    pushAppUrl(`/kelas/${encodeURIComponent(slug)}`);
  }, []);

  const closeCourseModal = useCallback(() => {
    setSelectedCourse(null);
    setPendingRoute(null);
    pushAppUrl(VIEW_TO_PATH[currentView] || '/', true);
  }, [currentView]);

  const openArticleModal = useCallback((article: Article) => {
    setSelectedProduct(null);
    setSelectedCourse(null);
    setPendingRoute(null);
    setSelectedArticle(article);
    const slug = (article.slug || article.id).trim();
    pushAppUrl(`/artikel/${encodeURIComponent(slug)}`);
  }, []);

  const closeArticleModal = useCallback(() => {
    setSelectedArticle(null);
    setPendingRoute(null);
    pushAppUrl(VIEW_TO_PATH[currentView] || '/', true);
  }, [currentView]);

  // Resolve deep-linked modal once public data has loaded
  useEffect(() => {
    if (!pendingRoute || !publicLoaded) return;
    const targetSlug = pendingRoute.slug.toLowerCase();

    if (pendingRoute.type === 'product') {
      const found = displayProducts.find(
        (p) => (p.slug || '').toLowerCase() === targetSlug || p.id.toLowerCase() === targetSlug
      );
      if (found) {
        setSelectedProduct(found);
      } else {
        notify('Produk yang Anda cari tidak ditemukan atau sudah tidak tersedia.', 'error');
        pushAppUrl('/produk', true);
      }
      setPendingRoute(null);
      return;
    }

    if (pendingRoute.type === 'article') {
      const found = displayArticles.find(
        (a) => (a.slug || '').toLowerCase() === targetSlug || a.id.toLowerCase() === targetSlug
      );
      if (found) {
        setSelectedArticle(found);
      } else {
        notify('Artikel yang Anda cari tidak ditemukan atau sudah dipindahkan.', 'error');
        pushAppUrl('/artikel', true);
      }
      setPendingRoute(null);
      return;
    }

    if (pendingRoute.type === 'course') {
      const found = publicCourses.find(
        (c) => (c.slug || '').toLowerCase() === targetSlug || c.id.toLowerCase() === targetSlug
      );
      if (found) {
        setSelectedCourse(found);
      } else {
        notify('Kelas yang Anda cari tidak ditemukan atau belum diterbitkan.', 'error');
        pushAppUrl('/kelas', true);
      }
      setPendingRoute(null);
    }
  }, [displayArticles, displayProducts, notify, pendingRoute, publicCourses, publicLoaded]);

  // Browser back/forward button support
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const next = parseAppRoute(window.location.pathname);
      setCurrentView(next.view);
      setRequestedAdminTab(next.adminTab);
      if (!next.pendingModal) {
        setSelectedProduct(null);
        setSelectedCourse(null);
        setSelectedArticle(null);
        setPendingRoute(null);
      } else {
        setSelectedProduct(null);
        setSelectedCourse(null);
        setSelectedArticle(null);
        setPendingRoute(next.pendingModal);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Dynamic document title, OpenGraph/Twitter tags, canonical URL & JSON-LD structured data
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const defaultTitle = VIEW_TITLES[currentView] || VIEW_TITLES.home;
    const defaultDesc =
      'Jelajahi e-book, e-course, tools web praktis, prompt AI, dan jasa website UMKM. Sekali beli, buka seluruh akses dan bonus di Radena Digital.';
    const defaultImage = `${window.location.origin}/assets/promo-all-access-radena-digital.jpg`;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;

    let title = defaultTitle;
    let desc = defaultDesc;
    let image = defaultImage;
    let ogType = 'website';
    let dynamicSchema: Record<string, unknown> | null = null;

    if (selectedProduct) {
      title = `${selectedProduct.title} — Radena Digital`;
      desc = (selectedProduct.shortDesc || selectedProduct.description || defaultDesc).slice(0, 160);
      if (selectedProduct.imageUrl?.startsWith('https://')) {
        image = selectedProduct.imageUrl;
      }
      ogType = 'product';
      dynamicSchema = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: selectedProduct.title,
        description: (selectedProduct.shortDesc || selectedProduct.description || '').slice(0, 300),
        category: selectedProduct.category,
        image,
        url: canonicalUrl,
        offers: {
          '@type': 'Offer',
          price: selectedProduct.price,
          priceCurrency: 'IDR',
          availability:
            selectedProduct.stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          url: canonicalUrl,
        },
      };
    } else if (selectedCourse) {
      title = `${selectedCourse.title} — Kelas Radena Digital`;
      desc = (selectedCourse.shortDesc || selectedCourse.description || defaultDesc).slice(0, 160);
      if (selectedCourse.imageUrl?.startsWith('https://')) {
        image = selectedCourse.imageUrl;
      }
      dynamicSchema = {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: selectedCourse.title,
        description: (selectedCourse.shortDesc || selectedCourse.description || '').slice(0, 300),
        provider: {
          '@type': 'Organization',
          name: 'Radena Digital',
          url: window.location.origin,
        },
        educationalLevel: selectedCourse.level,
        url: canonicalUrl,
      };
    } else if (selectedArticle) {
      title = `${selectedArticle.title} — Radena Digital`;
      desc = (selectedArticle.excerpt || defaultDesc).slice(0, 160);
      if (selectedArticle.imageUrl?.startsWith('https://')) {
        image = selectedArticle.imageUrl;
      }
      ogType = 'article';
      dynamicSchema = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: selectedArticle.title,
        description: (selectedArticle.excerpt || '').slice(0, 300),
        image,
        author: {
          '@type': 'Person',
          name: selectedArticle.authorName || 'Radena Digital',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Radena Digital',
          url: window.location.origin,
        },
        mainEntityOfPage: canonicalUrl,
      };
    }

    document.title = title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:type"]', ogType);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[property="og:url"]', canonicalUrl);
    setMeta('meta[property="og:image"]', image);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', desc);
    setMeta('meta[name="twitter:image"]', image);

    const canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalEl) {
      canonicalEl.setAttribute('href', canonicalUrl);
    }

    const scriptId = 'radena-dynamic-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (dynamicSchema) {
      const script = existingScript ?? document.createElement('script');
      script.id = scriptId;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(dynamicSchema);
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [currentView, selectedArticle, selectedCourse, selectedProduct]);

  // Auth actions
  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Berhasil masuk ke akun Google.');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
        notify(
          `Domain ${host} belum diizinkan untuk login Google. Tambahkan di Firebase Console → Authentication → Settings → Authorized domains.`,
          'error'
        );
        return;
      }
      if (code === 'auth/popup-blocked') {
        notify('Jendela login Google diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.', 'error');
        return;
      }
      if (code === 'auth/popup-closed-by-user') {
        notify('Login Google dibatalkan sebelum selesai.', 'error');
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        notify('Metode login Google belum diaktifkan di Firebase Console → Authentication → Sign-in method.', 'error');
        return;
      }
      if (code === 'auth/network-request-failed') {
        notify('Koneksi jaringan bermasalah. Periksa internet Anda lalu coba login kembali.', 'error');
        return;
      }
      notify(extractErrorMessage(err, 'Gagal masuk dengan Google.'), 'error');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    navigateToView('home');
    notify('Anda telah keluar dari Dashboard.');
  };

  // Cart & Checkout
  const handleAddToCart = (product: Product, qty: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(product.stock, next[idx].quantity + qty) };
        return next;
      }
      return [...prev, { product, quantity: qty }];
    });
    setCartOpen(true);
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.min(item.product.stock, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleCheckout = async (
    customerName: string,
    customerEmail: string,
    customerPhone: string,
    appliedCoupon?: AppliedCoupon | null
  ): Promise<string | null> => {
    if (!user) return null;

    // Validate through Node.js API first
    const valResp = await fetch('/api/orders/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((c) => ({
          productId: c.product.id,
          quantity: c.quantity,
          unitPrice: c.product.price,
        })),
      }),
    });

    if (!valResp.ok) {
      const errBody = (await valResp.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || 'Validasi keranjang gagal.');
    }

    const validated = (await valResp.json()) as { monthKey: string };
    const code = makeOrderCode();
    const cleanPhone = customerPhone.trim().slice(0, 30);

    try {
      const batch = writeBatch(db);
      let totalAppliedDiscount = 0;

      for (let i = 0; i < cart.length; i += 1) {
        const item = cart[i];
        const lineSubtotal = Math.round(item.product.price * item.quantity);
        const rawItemDiscount = appliedCoupon?.itemDiscounts?.[item.product.id] ?? 0;
        const itemDiscount = Math.min(lineSubtotal, Math.max(0, Math.round(rawItemDiscount)));
        const itemTotal = lineSubtotal - itemDiscount;
        totalAppliedDiscount += itemDiscount;

        const orderId = makeDocId('ord');
        const orderRef = doc(db, 'orders', orderId);
        const orderCode = cart.length === 1 ? code : `${code}-${i + 1}`;
        batch.set(orderRef, {
          orderCode,
          buyerUid: user.uid,
          customerName: customerName.slice(0, 100),
          customerEmail: customerEmail.slice(0, 160),
          ...(cleanPhone ? { customerPhone: cleanPhone } : {}),
          productId: item.product.id,
          productTitle: item.product.title.slice(0, 140),
          category: item.product.category.slice(0, 60),
          quantity: item.quantity,
          unitPrice: item.product.price,
          ...(itemDiscount > 0 && appliedCoupon
            ? { discountAmount: itemDiscount, couponCode: appliedCoupon.code.slice(0, 30) }
            : {}),
          totalAmount: itemTotal,
          monthKey: validated.monthKey,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (appliedCoupon && totalAppliedDiscount > 0) {
        const couponCode = appliedCoupon.code.trim().toUpperCase();
        batch.update(doc(db, 'coupons', couponCode), {
          usedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setCart([]);
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(`Pesanan ${code} berhasil dicatat.`);
      return code;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'orders');
    }
  };

  // One-click Demo Data Seed (explicit admin action, <= 10 writes per collection)
  const handleSeedDemoData = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);

      const prodIds = [
        'seed-prod-brand',
        'seed-prod-revamp',
        'seed-prod-ui',
        'seed-prod-tools-label',
        'seed-prod-analytics',
        'seed-prod-umkm',
      ];
      PREVIEW_PRODUCTS.forEach((p, idx) => {
        batch.set(doc(db, 'products', prodIds[idx] || `seed-prod-${idx + 1}`), {
          title: p.title,
          slug: p.slug,
          category: p.category,
          price: p.price,
          comparePrice: p.comparePrice ?? 0,
          stock: p.stock,
          shortDesc: p.shortDesc,
          description: p.description,
          imageUrl: p.imageUrl,
          featured: p.featured,
          status: p.status,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const artIds = ['seed-art-cms', 'seed-art-velvet', 'seed-art-sales'];
      PREVIEW_ARTICLES.forEach((a, idx) => {
        batch.set(doc(db, 'articles', artIds[idx]), {
          title: a.title,
          slug: a.slug,
          category: a.category,
          excerpt: a.excerpt,
          content: a.content,
          imageUrl: a.imageUrl,
          authorName: a.authorName,
          readTimeMinutes: a.readTimeMinutes,
          featured: a.featured,
          status: a.status,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      DEMO_ORDERS_SEED.forEach((o, idx) => {
        batch.set(doc(db, 'orders', `seed-order-${idx + 1}`), {
          ...o,
          buyerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, 'siteSettings', 'main'), {
        ...DEFAULT_SITE_SETTINGS,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify('Data awal produk, artikel, dan statistik penjualan berhasil dimuat.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal memuat data awal.'), 'error');
    } finally {
      setSeeding(false);
    }
  };

  // CSV Export via Node.js API
  const handleExportCsv = async () => {
    try {
      const resp = await fetch('/api/export/sales-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders }),
      });
      if (!resp.ok) throw new Error('Ekspor CSV gagal.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'laporan-penjualan-radena-digital.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Laporan CSV berhasil diunduh.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal mengekspor CSV.'), 'error');
    }
  };

  // Product CMS CRUD (+ protected productAccess & uploaded productImages document)
  const handleSaveProduct = async (data: ProductFormInput, existingId?: string) => {
    if (!user) return;
    const cleanAccessUrl = (data.accessUrl || '').trim();
    const cleanAccessNote = (data.accessNote || '').trim();
    const hasAccessLink = cleanAccessUrl.length > 0;
    const targetId = existingId || makeDocId('prod');
    const prevProduct = existingId ? adminProducts.find((p) => p.id === existingId) : undefined;
    const hadUploadedImage = Boolean(prevProduct && isProductImageRef(prevProduct.imageUrl));
    const uploadVersion = Date.now();
    const finalImageUrl = data.imageUpload
      ? makeProductImageRef(targetId, uploadVersion)
      : data.imageUrl.trim();

    const payload = {
      title: data.title,
      slug: slugifyClient(data.slug || data.title),
      category: data.category.trim(),
      price: Number(data.price),
      ...(data.comparePrice !== undefined ? { comparePrice: Number(data.comparePrice) } : {}),
      stock: Number(data.stock),
      shortDesc: data.shortDesc.trim(),
      description: data.description.trim(),
      imageUrl: finalImageUrl,
      featured: data.featured,
      hasAccessLink,
      status: data.status,
      updatedAt: serverTimestamp(),
    };

    try {
      if (existingId) {
        await updateDoc(doc(db, 'products', targetId), payload);
      } else {
        const nextSortOrder =
          adminProducts.reduce((max, p, idx) => {
            const val = typeof p.sortOrder === 'number' && Number.isFinite(p.sortOrder) ? p.sortOrder : idx;
            return Math.max(max, val);
          }, -1) + 1;
        await setDoc(doc(db, 'products', targetId), {
          ...payload,
          sortOrder: nextSortOrder,
          authorId: user.uid,
          createdAt: serverTimestamp(),
        });
      }

      if (data.imageUpload) {
        await setDoc(doc(db, 'productImages', targetId), {
          productId: targetId,
          fileName: data.imageUpload.fileName,
          mimeType: data.imageUpload.mimeType,
          dataUrl: data.imageUpload.dataUrl,
          updatedAt: serverTimestamp(),
        });
        cacheProductImage(targetId, String(uploadVersion), data.imageUpload.dataUrl);
      } else if (hadUploadedImage && !isProductImageRef(finalImageUrl)) {
        try {
          await deleteDoc(doc(db, 'productImages', targetId));
        } catch {
          // Ignore if already absent
        }
        removeCachedProductImage(targetId);
      }

      if (hasAccessLink || cleanAccessNote) {
        await setDoc(doc(db, 'productAccess', targetId), {
          accessUrl: cleanAccessUrl,
          accessNote: cleanAccessNote,
          updatedAt: serverTimestamp(),
        });
      } else if (existingId && productAccessMap[existingId]) {
        await deleteDoc(doc(db, 'productAccess', targetId));
      }

      notify(existingId ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.');
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'products');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!user) return;
    const prevProduct = adminProducts.find((p) => p.id === id);
    try {
      await deleteDoc(doc(db, 'products', id));
      if (productAccessMap[id]) {
        await deleteDoc(doc(db, 'productAccess', id));
      }
      if (prevProduct && isProductImageRef(prevProduct.imageUrl)) {
        try {
          await deleteDoc(doc(db, 'productImages', id));
        } catch {
          // Ignore if already absent
        }
        removeCachedProductImage(id);
      }
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify('Produk berhasil dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal menghapus produk.'), 'error');
    }
  };

  const handleToggleProductStatus = async (p: Product) => {
    if (!user) return;
    const nextStatus = p.status === 'published' ? 'draft' : 'published';
    try {
      await updateDoc(doc(db, 'products', p.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify(`Status produk diubah ke ${nextStatus === 'published' ? 'Terbit' : 'Draf'}.`);
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleMoveProduct = async (productId: string, direction: 'up' | 'down') => {
    if (!user || !canEditCms) return;
    const previousAdmin = adminProducts;
    const previousPublic = publicProducts;
    const ordered = sortProductsByOrder(adminProducts);
    const index = ordered.findIndex((p) => p.id === productId);
    if (index === -1) return;
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= ordered.length) return;

    const nextOrdered = [...ordered];
    [nextOrdered[index], nextOrdered[swapIndex]] = [nextOrdered[swapIndex], nextOrdered[index]];

    const withOrders = nextOrdered.map((p, idx) => ({ ...p, sortOrder: idx }));
    const changed = withOrders.filter((p, idx) => nextOrdered[idx].sortOrder !== idx);
    if (changed.length === 0) return;

    // Optimistic UI update so moving products feels instant
    setAdminProducts(withOrders);
    setPublicProducts(withOrders.filter((p) => p.status === 'published'));

    try {
      const batch = writeBatch(db);
      for (const item of changed) {
        batch.update(doc(db, 'products', item.id), {
          sortOrder: item.sortOrder,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      notify(`Urutan "${nextOrdered[swapIndex].title}" berhasil diperbarui.`);
    } catch (err) {
      // Roll back optimistic state on error
      setAdminProducts(previousAdmin);
      setPublicProducts(previousPublic);
      try {
        handleFirestoreError(err, OperationType.UPDATE, 'products');
      } catch (wrappedErr) {
        notify(extractErrorMessage(wrappedErr, 'Gagal mengubah urutan produk.'), 'error');
      }
    }
  };

  // Course / eCourse CMS CRUD (full single-video URL protected in /coursePrivate/{courseId}, uploaded image in /courseImages/{courseId})
  const handleSaveCourse = async (data: CourseFormInput, existingId?: string) => {
    if (!user) return;
    const cleanVideoUrl = data.youtubeUrl.trim();
    const targetId = existingId || makeDocId('crs');
    const existingCourse = existingId ? adminCourses.find((c) => c.id === existingId) : undefined;
    const hadUploadedImage = Boolean(existingCourse && isProductImageRef(existingCourse.imageUrl));
    const uploadVersion = Date.now();
    const finalImageUrl = data.imageUpload
      ? makeProductImageRef(targetId, uploadVersion, 'course')
      : data.imageUrl.trim();
    const hasLessons = (existingCourse?.lessonCount ?? 0) > 0;
    const payload = {
      title: data.title.trim(),
      slug: slugifyClient(data.slug || data.title),
      category: data.category.trim(),
      level: data.level,
      instructor: data.instructor.trim(),
      duration: data.duration.trim(),
      // Never expose full paid video URL publicly on /courses/{id}
      youtubeUrl: '',
      ...(hasLessons
        ? {}
        : { previewYoutubeUrl: data.allowPreview && cleanVideoUrl ? cleanVideoUrl : '' }),
      shortDesc: data.shortDesc.trim(),
      description: data.description.trim(),
      imageUrl: finalImageUrl,
      featured: data.featured,
      status: data.status,
      updatedAt: serverTimestamp(),
    };

    try {
      if (existingId) {
        await updateDoc(doc(db, 'courses', existingId), payload);
        notify('Kelas berhasil diperbarui.');
      } else {
        await setDoc(doc(db, 'courses', targetId), {
          ...payload,
          previewYoutubeUrl: data.allowPreview && cleanVideoUrl ? cleanVideoUrl : '',
          lessonCount: 0,
          authorId: user.uid,
          createdAt: serverTimestamp(),
        });
        notify('Kelas baru berhasil dibuat. Klik tombol Materi untuk menambahkan daftar video.');
      }

      if (data.imageUpload) {
        await setDoc(doc(db, 'courseImages', targetId), {
          courseId: targetId,
          fileName: data.imageUpload.fileName,
          mimeType: data.imageUpload.mimeType,
          dataUrl: data.imageUpload.dataUrl,
          updatedAt: serverTimestamp(),
        });
        cacheProductImage(targetId, String(uploadVersion), data.imageUpload.dataUrl, 'course');
      } else if (hadUploadedImage && !isProductImageRef(finalImageUrl)) {
        try {
          await deleteDoc(doc(db, 'courseImages', targetId));
        } catch {
          // Ignore if already absent
        }
        removeCachedProductImage(targetId, 'course');
      }

      if (cleanVideoUrl) {
        await setDoc(doc(db, 'coursePrivate', targetId), {
          youtubeUrl: cleanVideoUrl.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      } else if (existingId && coursePrivateMap[existingId]) {
        await deleteDoc(doc(db, 'coursePrivate', targetId));
      }

      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'courses');
    }
  };

  const handleLessonCountChanged = async (_courseId: string, _nextCount: number) => {
    if (!user) return;
    await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
  };

  const handleDeleteCourse = async (id: string) => {
    if (!user) return;
    const prevCourse = adminCourses.find((c) => c.id === id);
    try {
      const lessonSnap = await getDocs(query(collection(db, 'courses', id, 'lessons'), limit(200)));
      if (!lessonSnap.empty) {
        const batch = writeBatch(db);
        lessonSnap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await deleteDoc(doc(db, 'coursePrivate', id)).catch(() => {
        // Private doc optional
      });
      await deleteDoc(doc(db, 'courses', id));
      if (prevCourse && isProductImageRef(prevCourse.imageUrl)) {
        try {
          await deleteDoc(doc(db, 'courseImages', id));
        } catch {
          // Ignore if already absent
        }
        removeCachedProductImage(id, 'course');
      }
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify('Kelas beserta seluruh materinya berhasil dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal menghapus kelas.'), 'error');
    }
  };

  const handleToggleCourseStatus = async (c: Course) => {
    if (!user) return;
    const nextStatus = c.status === 'published' ? 'draft' : 'published';
    try {
      await updateDoc(doc(db, 'courses', c.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify(`Status kelas diubah ke ${nextStatus === 'published' ? 'Terbit' : 'Draf'}.`);
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  // Article CMS CRUD (uploaded cover image stored in /articleImages/{articleId})
  const handleSaveArticle = async (data: ArticleFormInput, existingId?: string) => {
    if (!user) return;
    const targetId = existingId || makeDocId('art');
    const prevArticle = existingId ? adminArticles.find((a) => a.id === existingId) : undefined;
    const hadUploadedImage = Boolean(prevArticle && isProductImageRef(prevArticle.imageUrl));
    const uploadVersion = Date.now();
    const finalImageUrl = data.imageUpload
      ? makeProductImageRef(targetId, uploadVersion, 'article')
      : data.imageUrl.trim();
    const payload = {
      title: data.title,
      slug: slugifyClient(data.slug || data.title),
      category: data.category.trim(),
      excerpt: data.excerpt.trim(),
      content: data.content.trim(),
      imageUrl: finalImageUrl,
      authorName: data.authorName.trim(),
      readTimeMinutes: data.readTimeMinutes,
      featured: data.featured,
      status: data.status,
      updatedAt: serverTimestamp(),
    };

    try {
      if (existingId) {
        await updateDoc(doc(db, 'articles', existingId), payload);
        notify('Artikel berhasil diperbarui.');
      } else {
        await setDoc(doc(db, 'articles', targetId), {
          ...payload,
          authorId: user.uid,
          createdAt: serverTimestamp(),
        });
        notify('Artikel baru berhasil diterbitkan ke CMS.');
      }

      if (data.imageUpload) {
        await setDoc(doc(db, 'articleImages', targetId), {
          articleId: targetId,
          fileName: data.imageUpload.fileName,
          mimeType: data.imageUpload.mimeType,
          dataUrl: data.imageUpload.dataUrl,
          updatedAt: serverTimestamp(),
        });
        cacheProductImage(targetId, String(uploadVersion), data.imageUpload.dataUrl, 'article');
      } else if (hadUploadedImage && !isProductImageRef(finalImageUrl)) {
        try {
          await deleteDoc(doc(db, 'articleImages', targetId));
        } catch {
          // Ignore if already absent
        }
        removeCachedProductImage(targetId, 'article');
      }

      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'articles');
    }
  };

  const handleDeleteArticle = async (id: string) => {
    if (!user) return;
    const prevArticle = adminArticles.find((a) => a.id === id);
    try {
      await deleteDoc(doc(db, 'articles', id));
      if (prevArticle && isProductImageRef(prevArticle.imageUrl)) {
        try {
          await deleteDoc(doc(db, 'articleImages', id));
        } catch {
          // Ignore if already absent
        }
        removeCachedProductImage(id, 'article');
      }
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify('Artikel berhasil dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal menghapus artikel.'), 'error');
    }
  };

  const handleToggleArticleStatus = async (a: Article) => {
    if (!user) return;
    const nextStatus = a.status === 'published' ? 'draft' : 'published';
    try {
      await updateDoc(doc(db, 'articles', a.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify(`Status artikel diubah ke ${nextStatus === 'published' ? 'Terbit' : 'Draf'}.`);
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  // Coupon CRUD (Admin only, code as uppercase document ID)
  const handleSaveCoupon = async (data: CouponFormInput, existingId?: string) => {
    if (!user || !isAdmin) return;
    const targetCode = (existingId || data.code).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

    try {
      if (existingId) {
        await updateDoc(doc(db, 'coupons', targetCode), {
          title: data.title,
          discountType: data.discountType,
          discountValue: data.discountValue,
          targetCategory: data.targetCategory,
          minPurchase: data.minPurchase,
          maxUses: data.maxUses,
          status: data.status,
          updatedAt: serverTimestamp(),
        });
        notify(`Kupon ${targetCode} berhasil diperbarui.`);
      } else {
        const existingSnap = await getDoc(doc(db, 'coupons', targetCode));
        if (existingSnap.exists()) {
          throw new Error(`Kode kupon ${targetCode} sudah terdaftar. Gunakan kode lain.`);
        }
        await setDoc(doc(db, 'coupons', targetCode), {
          code: targetCode,
          title: data.title,
          discountType: data.discountType,
          discountValue: data.discountValue,
          targetCategory: data.targetCategory,
          minPurchase: data.minPurchase,
          maxUses: data.maxUses,
          usedCount: 0,
          status: data.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`Kupon ${targetCode} berhasil ditambahkan.`);
      }
      await fetchAdminData(user, isAdmin, canEditCms);
    } catch (err) {
      if (err instanceof Error && err.message.includes('sudah terdaftar')) {
        throw err;
      }
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'coupons');
    }
  };

  const handleToggleCouponStatus = async (coupon: Coupon) => {
    if (!user || !isAdmin) return;
    const nextStatus = coupon.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'coupons', coupon.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(`Kupon ${coupon.code} diubah menjadi ${nextStatus === 'active' ? 'Aktif' : 'Nonaktif'}.`);
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'coupons', id));
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Kupon promo berhasil dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal menghapus kupon.'), 'error');
    }
  };

  // Extra Bonus CRUD (Admin only)
  const handleSaveBonus = async (data: ExtraBonusFormInput, existingId?: string) => {
    if (!user || !isAdmin) return;
    const payload = {
      title: data.title.trim().slice(0, 120),
      category: data.category.trim().slice(0, 50),
      description: data.description.trim().slice(0, 400),
      accessUrl: data.accessUrl.trim().slice(0, 500),
      accessNote: data.accessNote.trim().slice(0, 240),
      audience: data.audience,
      status: data.status,
      updatedAt: serverTimestamp(),
    };

    try {
      if (existingId) {
        await updateDoc(doc(db, 'bonuses', existingId), payload);
        notify('Extra Bonus berhasil diperbarui.');
      } else {
        const id = makeDocId('bns');
        await setDoc(doc(db, 'bonuses', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        notify('Extra Bonus baru berhasil ditambahkan.');
      }
      await fetchAdminData(user, isAdmin, canEditCms);
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'bonuses');
    }
  };

  const handleToggleBonusStatus = async (bonus: ExtraBonus) => {
    if (!user || !isAdmin) return;
    const nextStatus = bonus.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'bonuses', bonus.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(`Extra Bonus "${bonus.title}" diubah ke ${nextStatus === 'active' ? 'Aktif' : 'Nonaktif'}.`);
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal mengubah status bonus.'), 'error');
    }
  };

  const handleDeleteBonus = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'bonuses', id));
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Extra Bonus berhasil dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal menghapus Extra Bonus.'), 'error');
    }
  };

  const handleSeedSampleBonuses = async () => {
    if (!user || !isAdmin) return;
    try {
      const batch = writeBatch(db);
      const samples = [
        {
          id: 'seed-bonus-keuangan',
          title: 'Template Pelacak Keuangan Bulanan',
          category: 'Template',
          description:
            'Spreadsheet praktis untuk mencatat pemasukan, pengeluaran, dan target tabungan bulanan bagi freelancer maupun pemilik UMKM.',
          accessUrl: 'https://docs.google.com/spreadsheets/',
          accessNote: 'Contoh tautan — ganti melalui tombol Edit dengan tautan salinan Google Sheets Anda.',
          audience: 'buyers' as const,
          status: 'active' as const,
        },
        {
          id: 'seed-bonus-checklist',
          title: 'Checklist Audit Landing Page UMKM',
          category: 'Checklist',
          description:
            'Panduan singkat 12 poin untuk memastikan headline, bukti sosial, harga, dan tombol WhatsApp halaman jualan lebih siap konversi.',
          accessUrl: 'https://mesindigital.web.id/pustaka-prompt',
          accessNote: 'Terbuka untuk semua member terdaftar. Anda dapat mengganti tautan kapan saja lewat menu Edit.',
          audience: 'all' as const,
          status: 'active' as const,
        },
        {
          id: 'seed-bonus-komunitas',
          title: 'Akses Grup Komunitas & Update Materi',
          category: 'Akses Grup',
          description:
            'Ruang diskusi pembeli Radena Digital untuk mendapatkan informasi pembaruan template, studi kasus baru, dan tanya jawab.',
          accessUrl: 'https://chat.whatsapp.com/',
          accessNote: 'Contoh tautan — ganti melalui tombol Edit dengan tautan undangan grup resmi Anda.',
          audience: 'buyers' as const,
          status: 'active' as const,
        },
      ];

      samples.forEach((s) => {
        batch.set(doc(db, 'bonuses', s.id), {
          title: s.title,
          category: s.category,
          description: s.description,
          accessUrl: s.accessUrl,
          accessNote: s.accessNote,
          audience: s.audience,
          status: s.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('3 contoh Extra Bonus berhasil ditambahkan.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal memuat contoh Extra Bonus.'), 'error');
    }
  };

  // Secure Priority 2 import helpers (fetches strictly via verified Admin Bearer ID Token)
  const fetchPriority2Payload = async () => {
    if (!user || !isAdmin) throw new Error('Fitur impor hanya untuk Admin terverifikasi.');
    const token = await user.getIdToken();
    const resp = await fetch('/api/admin/priority2-catalog', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || 'Gagal mengambil paket katalog impor dari server.');
    }
    return (await resp.json()) as {
      products: Array<{
        id: string;
        title: string;
        slug: string;
        category: string;
        price: number;
        comparePrice: number;
        stock: number;
        shortDesc: string;
        description: string;
        imageUrl: string;
        featured: boolean;
        status: 'draft';
        accessUrl: string;
        accessNote: string;
      }>;
      bonuses: Array<{
        id: string;
        title: string;
        category: string;
        description: string;
        accessUrl: string;
        accessNote: string;
        audience: 'buyers';
        status: 'active';
      }>;
    };
  };

  const handleImportFlagshipCatalog = async () => {
    if (!user || !isAdmin) return;
    try {
      const data = await fetchPriority2Payload();
      const existingIds = new Set(adminProducts.map((p) => p.id));
      const toImport = data.products.filter((p) => !existingIds.has(p.id));
      if (toImport.length === 0) {
        notify('Seluruh 27 produk unggulan sudah pernah diimpor.');
        return;
      }

      const batch = writeBatch(db);
      for (const item of toImport) {
        const hasAccess = Boolean(item.accessUrl && item.accessUrl.startsWith('https://'));
        batch.set(doc(db, 'products', item.id), {
          title: item.title,
          slug: item.slug,
          category: item.category,
          price: item.price,
          comparePrice: item.comparePrice,
          stock: item.stock,
          shortDesc: item.shortDesc,
          description: item.description,
          imageUrl: item.imageUrl,
          featured: item.featured,
          hasAccessLink: hasAccess,
          status: 'draft',
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (hasAccess) {
          batch.set(doc(db, 'productAccess', item.id), {
            accessUrl: item.accessUrl,
            accessNote: item.accessNote,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      await Promise.all([fetchPublicData(), fetchAdminData(user, isAdmin, canEditCms)]);
      notify(
        `${toImport.length} produk unggulan berhasil diimpor sebagai Draf lengkap dengan tautan akses terlindungi.`
      );
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal mengimpor 27 produk unggulan.'), 'error');
    }
  };

  const handleImportEbookBonuses = async () => {
    if (!user || !isAdmin) return;
    try {
      const data = await fetchPriority2Payload();
      const existingIds = new Set(bonuses.map((b) => b.id));
      const toImport = data.bonuses.filter(
        (b) => b.id.startsWith('imp-bonus-ebook-') && !existingIds.has(b.id)
      );
      if (toImport.length === 0) {
        notify('Seluruh 11 eBook Bonus sudah pernah diimpor.');
        return;
      }

      const batch = writeBatch(db);
      for (const b of toImport) {
        batch.set(doc(db, 'bonuses', b.id), {
          title: b.title,
          category: b.category,
          description: b.description,
          accessUrl: b.accessUrl,
          accessNote: b.accessNote,
          audience: 'buyers',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(`${toImport.length} eBook Bonus khusus pembeli berhasil diimpor.`);
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal mengimpor 11 eBook Bonus.'), 'error');
    }
  };

  const handleImportWebAppBonuses = async () => {
    if (!user || !isAdmin) return;
    try {
      const data = await fetchPriority2Payload();
      const existingIds = new Set(bonuses.map((b) => b.id));
      const toImport = data.bonuses.filter(
        (b) => b.id.startsWith('imp-bonus-webapp-') && !existingIds.has(b.id)
      );
      if (toImport.length === 0) {
        notify('Seluruh 10 Web App Bonus sudah pernah diimpor.');
        return;
      }

      const batch = writeBatch(db);
      for (const b of toImport) {
        batch.set(doc(db, 'bonuses', b.id), {
          title: b.title,
          category: b.category,
          description: b.description,
          accessUrl: b.accessUrl,
          accessNote: b.accessNote,
          audience: 'buyers',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(`${toImport.length} Web App Bonus khusus pembeli berhasil diimpor.`);
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal mengimpor 10 Web App Bonus.'), 'error');
    }
  };

  // User management CRUD
  const handleUpdateUserRole = async (userId: string, role: UserRole) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'users', userId), { role, updatedAt: serverTimestamp() });
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Peran pengguna berhasil diperbarui.');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleToggleUserStatus = async (target: UserProfile) => {
    if (!user || !isAdmin) return;
    const nextStatus = target.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'users', target.id), { status: nextStatus, updatedAt: serverTimestamp() });
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(`Status pengguna diubah menjadi ${nextStatus === 'active' ? 'Aktif' : 'Nonaktif'}.`);
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleAddUser = async (displayName: string, email: string, role: UserRole) => {
    if (!user || !isAdmin) return;
    try {
      const id = makeDocId('usr');
      await setDoc(doc(db, 'users', id), {
        displayName,
        email,
        role,
        status: 'active',
        photoUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Pengguna baru berhasil ditambahkan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'users');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'users', userId));
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Pengguna berhasil dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleSaveCustomer = async (data: CustomerFormInput, existingUserId?: string) => {
    if (!user || !isAdmin) return;
    try {
      if (existingUserId) {
        await updateDoc(doc(db, 'users', existingUserId), {
          displayName: data.displayName,
          role: 'customer',
          phone: data.phone,
          company: data.company,
          segment: data.segment,
          notes: data.notes,
          updatedAt: serverTimestamp(),
        });
        notify('Data pelanggan berhasil diperbarui.');
      } else {
        const id = makeDocId('cust');
        await setDoc(doc(db, 'users', id), {
          displayName: data.displayName,
          email: data.email,
          role: 'customer',
          status: 'active',
          photoUrl: '',
          phone: data.phone,
          company: data.company,
          segment: data.segment,
          notes: data.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('Pelanggan baru berhasil disimpan ke direktori.');
      }
      await fetchAdminData(user, isAdmin, canEditCms);
    } catch (err) {
      handleFirestoreError(err, existingUserId ? OperationType.UPDATE : OperationType.CREATE, 'users');
    }
  };

  const handleExportCustomersCsv = async (rows: CustomerSummaryRow[]) => {
    try {
      const resp = await fetch('/api/export/customers-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customers: rows.map((r) => ({
            displayName: r.displayName,
            email: r.email,
            phone: r.phone,
            company: r.company,
            segment: r.segment,
            status: r.status,
            orderCount: r.orderCount,
            totalSpent: r.totalSpent,
            lastOrderMonth: r.lastOrderMonth,
          })),
        }),
      });
      if (!resp.ok) throw new Error('Ekspor CSV pelanggan gagal.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'daftar-pelanggan-radena-digital.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Daftar pelanggan CSV berhasil diunduh.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal mengekspor CSV pelanggan.'), 'error');
    }
  };

  // Sync /courseAccess/{buyerUid} based on whether buyer has >= 1 paid/completed order
  const syncBuyerCourseAccess = useCallback(
    async (buyerUid: string, shouldGrant: boolean) => {
      if (!buyerUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(buyerUid)) return;
      const ref = doc(db, 'courseAccess', buyerUid);
      try {
        if (shouldGrant) {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            if (snap.data()?.active !== true) {
              await updateDoc(ref, { active: true, updatedAt: serverTimestamp() });
            }
          } else {
            await setDoc(ref, {
              active: true,
              grantedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await deleteDoc(ref);
          }
        }
      } catch (err) {
        console.warn('Course access sync skipped:', err);
      }
    },
    []
  );

  const handleSyncAllCourseAccess = async () => {
    if (!user || !isAdmin) return;
    try {
      const qualifiedUids = new Set<string>();
      for (const o of orders) {
        if (
          (o.status === 'paid' || o.status === 'completed') &&
          o.totalAmount > 0 &&
          o.buyerUid &&
          /^[a-zA-Z0-9_-]{1,128}$/.test(o.buyerUid)
        ) {
          qualifiedUids.add(o.buyerUid);
        }
      }
      const existingSnap = await getDocs(query(collection(db, 'courseAccess'), limit(500)));
      const existingIds = new Set<string>(existingSnap.docs.map((d) => d.id));

      let grantedCount = 0;
      for (const uid of qualifiedUids) {
        const docSnap = existingSnap.docs.find((d) => d.id === uid);
        if (!docSnap) {
          await setDoc(doc(db, 'courseAccess', uid), {
            active: true,
            grantedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          grantedCount += 1;
        } else if (docSnap.data()?.active !== true) {
          await updateDoc(doc(db, 'courseAccess', uid), {
            active: true,
            updatedAt: serverTimestamp(),
          });
          grantedCount += 1;
        }
      }

      let revokedCount = 0;
      for (const uid of existingIds) {
        if (!qualifiedUids.has(uid)) {
          await deleteDoc(doc(db, 'courseAccess', uid));
          revokedCount += 1;
        }
      }

      notify(
        `Akses kelas tersinkronisasi: ${qualifiedUids.size} pembeli aktif` +
          (grantedCount > 0 ? ` (+${grantedCount} baru)` : '') +
          (revokedCount > 0 ? ` (-${revokedCount} dicabut)` : '') +
          '.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'courseAccess');
    }
  };

  // Order management CRUD (auto-sync protected deliveryUrl & courseAccess when paid/completed)
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!user || !isAdmin) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    const shouldUnlock = status === 'paid' || status === 'completed';
    const access = targetOrder ? productAccessMap[targetOrder.productId] : undefined;

    try {
      const updatePayload: {
        status: OrderStatus;
        updatedAt: ReturnType<typeof serverTimestamp>;
        deliveryUrl?: string;
        deliveryNote?: string;
      } = {
        status,
        updatedAt: serverTimestamp(),
      };

      if (shouldUnlock && access?.accessUrl && access.accessUrl.startsWith('https://')) {
        updatePayload.deliveryUrl = access.accessUrl;
        updatePayload.deliveryNote = access.accessNote || '';
      } else if (!shouldUnlock && (targetOrder?.deliveryUrl || targetOrder?.deliveryNote)) {
        updatePayload.deliveryUrl = '';
        updatePayload.deliveryNote = '';
      }

      await updateDoc(doc(db, 'orders', orderId), updatePayload);
      const isPaidUnlock = shouldUnlock && Boolean(targetOrder && targetOrder.totalAmount > 0);
      if (targetOrder?.buyerUid) {
        const buyerStillHasPaid =
          isPaidUnlock ||
          orders.some(
            (o) =>
              o.id !== orderId &&
              o.buyerUid === targetOrder.buyerUid &&
              (o.status === 'paid' || o.status === 'completed') &&
              o.totalAmount > 0
          );
        await syncBuyerCourseAccess(targetOrder.buyerUid, buyerStillHasPaid);
      }
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(
        isPaidUnlock && access?.accessUrl
          ? 'Status diperbarui, tautan akses & Kelas terbuka untuk pembeli.'
          : isPaidUnlock
            ? 'Status diperbarui & akses seluruh Kelas terbuka untuk pembeli.'
            : 'Status pesanan diperbarui.'
      );
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleConfirmOrderPayment = async (
    orderId: string,
    paymentNote: string,
    proof?: PaymentProofUpload | null,
    removeExistingProof?: boolean
  ) => {
    if (!user) return;
    const cleanNote = paymentNote.trim().slice(0, 400);
    if (cleanNote.length < 5) {
      throw new Error('Catatan bukti transfer minimal 5 karakter.');
    }

    const orderUpdate: {
      paymentNote: string;
      paymentConfirmedAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
      hasPaymentProof?: boolean;
      paymentProofName?: string;
    } = {
      paymentNote: cleanNote,
      paymentConfirmedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const proofRef = doc(db, 'paymentProofs', orderId);
    if (proof) {
      if (proof.dataUrl.length > 350_000) {
        throw new Error('Ukuran bukti transfer melebihi batas kompresi.');
      }
      const safeName = proof.fileName.trim().slice(0, 120) || 'bukti-transfer.jpg';
      try {
        const existingSnap = await getDoc(proofRef);
        if (existingSnap.exists()) {
          await updateDoc(proofRef, {
            fileName: safeName,
            mimeType: proof.mimeType,
            dataUrl: proof.dataUrl,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(proofRef, {
            orderId,
            buyerUid: user.uid,
            fileName: safeName,
            mimeType: proof.mimeType,
            dataUrl: proof.dataUrl,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `paymentProofs/${orderId}`);
      }
      orderUpdate.hasPaymentProof = true;
      orderUpdate.paymentProofName = safeName;
    } else if (removeExistingProof) {
      try {
        const existingSnap = await getDoc(proofRef);
        if (existingSnap.exists()) {
          await deleteDoc(proofRef);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `paymentProofs/${orderId}`);
      }
      orderUpdate.hasPaymentProof = false;
      orderUpdate.paymentProofName = '';
    }

    try {
      await updateDoc(doc(db, 'orders', orderId), orderUpdate);
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(
        proof
          ? 'Konfirmasi & foto bukti transfer terkirim! Admin akan segera memverifikasi pesanan Anda.'
          : 'Konfirmasi pembayaran terkirim! Admin akan segera memverifikasi dan membuka akses Anda.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleUpdateOrderDelivery = async (
    orderId: string,
    deliveryUrl: string,
    deliveryNote: string
  ) => {
    if (!user || !isAdmin) return;
    const cleanUrl = deliveryUrl.trim().slice(0, 500);
    const cleanNote = deliveryNote.trim().slice(0, 300);
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        deliveryUrl: cleanUrl,
        deliveryNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
      await fetchAdminData(user, isAdmin, canEditCms);
      notify(
        cleanUrl
          ? 'Tautan akses produk berhasil disimpan & aktif untuk pelanggan.'
          : 'Tautan akses produk dicabut sementara dari pesanan.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!user || !isAdmin) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      if (targetOrder?.hasPaymentProof) {
        await deleteDoc(doc(db, 'paymentProofs', orderId)).catch(() => {});
      }
      if (targetOrder?.buyerUid) {
        const buyerStillHasPaid = orders.some(
          (o) =>
            o.id !== orderId &&
            o.buyerUid === targetOrder.buyerUid &&
            (o.status === 'paid' || o.status === 'completed') &&
            o.totalAmount > 0
        );
        await syncBuyerCourseAccess(targetOrder.buyerUid, buyerStillHasPaid);
      }
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Pesanan dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateManualOrder = async (payload: {
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    productId: string;
    productTitle: string;
    category: string;
    quantity: number;
    unitPrice: number;
    monthKey: string;
    status: OrderStatus;
  }) => {
    if (!user || !isAdmin) return;
    const cleanPhone = (payload.customerPhone || '').trim().slice(0, 30);
    const shouldUnlock = payload.status === 'paid' || payload.status === 'completed';
    const access = productAccessMap[payload.productId];
    try {
      const id = makeDocId('ord');
      await setDoc(doc(db, 'orders', id), {
        orderCode: makeOrderCode(),
        buyerUid: user.uid,
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        ...(cleanPhone ? { customerPhone: cleanPhone } : {}),
        productId: payload.productId,
        productTitle: payload.productTitle,
        category: payload.category,
        quantity: payload.quantity,
        unitPrice: payload.unitPrice,
        totalAmount: payload.quantity * payload.unitPrice,
        monthKey: payload.monthKey,
        status: payload.status,
        ...(shouldUnlock && access?.accessUrl && access.accessUrl.startsWith('https://')
          ? { deliveryUrl: access.accessUrl, deliveryNote: access.accessNote || '' }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (shouldUnlock && payload.quantity * payload.unitPrice > 0) {
        await syncBuyerCourseAccess(user.uid, true);
      }
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Transaksi penjualan berhasil dicatat.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    }
  };

  // Site Settings CMS
  const handleSaveSettings = async (data: SiteSettings) => {
    if (!user || !isAdmin) return;
    const cleanWa = normalizeWhatsAppNumber(data.whatsappNumber);
    const cleanPayment = (data.paymentInfo || '').trim().slice(0, 800);
    try {
      const validTargets: PromoBarTarget[] = ['products', 'courses', 'tools', 'articles', 'register'];
      const promoTarget: PromoBarTarget = validTargets.includes(
        (data.promoBarCtaTarget || 'products') as PromoBarTarget
      )
        ? ((data.promoBarCtaTarget || 'products') as PromoBarTarget)
        : 'products';
      const nextPayload: SiteSettings = {
        heroEyebrow: data.heroEyebrow.trim(),
        heroTitle: data.heroTitle.trim(),
        heroSubtitle: data.heroSubtitle.trim(),
        heroCtaText: data.heroCtaText.trim(),
        aboutTitle: data.aboutTitle.trim(),
        aboutBody: data.aboutBody.trim(),
        contactEmail: data.contactEmail.trim(),
        whatsappNumber: cleanWa,
        paymentInfo: cleanPayment,
        promoBarEnabled: Boolean(data.promoBarEnabled),
        promoBarText: (data.promoBarText || '').trim().slice(0, 160),
        promoBarCode: (data.promoBarCode || '').trim().toUpperCase().slice(0, 30),
        promoBarCtaLabel: (data.promoBarCtaLabel || '').trim().slice(0, 36),
        promoBarCtaTarget: promoTarget,
      };
      await setDoc(doc(db, 'siteSettings', 'main'), {
        ...nextPayload,
        updatedAt: serverTimestamp(),
      });
      setSettings(nextPayload);
      notify('Pengaturan konten situs berhasil disimpan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteSettings/main');
    }
  };

  // Tanya Admin lead inbox handlers
  const handleSubmitInquiry = async (payload: {
    name: string;
    whatsapp: string;
    email: string;
    topic: string;
    message: string;
  }) => {
    const id = makeDocId('inq');
    const cleanWa = payload.whatsapp.trim().slice(0, 30);
    const cleanEmail = payload.email.trim().slice(0, 160);
    const docData = {
      name: payload.name.trim().slice(0, 80),
      ...(cleanWa ? { whatsapp: cleanWa } : {}),
      ...(cleanEmail ? { email: cleanEmail } : {}),
      topic: payload.topic.trim().slice(0, 120) || 'Konsultasi Umum',
      message: payload.message.trim().slice(0, 600),
      status: 'new' as InquiryStatus,
      ...(user ? { senderUid: user.uid } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'inquiries', id), docData);
    if (user && isAdmin) {
      await fetchAdminData(user, isAdmin, canEditCms);
    }
  };

  const handleUpdateInquiry = async (id: string, status: InquiryStatus, adminNote: string) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'inquiries', id), {
        status,
        adminNote: adminNote.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Status pesan masuk berhasil diperbarui.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal memperbarui pesan masuk.'), 'error');
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'inquiries', id));
      await fetchAdminData(user, isAdmin, canEditCms);
      notify('Pesan masuk dihapus.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal menghapus pesan masuk.'), 'error');
    }
  };

  const handleExportInquiriesCsv = async (rows: Inquiry[]) => {
    try {
      const resp = await fetch('/api/export/inquiries-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiries: rows.map((r) => {
            const legacy = (r.contact || '').trim();
            const whatsapp = (r.whatsapp || '').trim() || (legacy && !legacy.includes('@') ? legacy : '');
            const email = (r.email || '').trim() || (legacy && legacy.includes('@') ? legacy : '');
            return {
              createdAtLabel: formatDateID(r.createdAt),
              name: r.name,
              whatsapp,
              email,
              topic: r.topic,
              message: r.message,
              status: r.status,
              adminNote: r.adminNote || '',
            };
          }),
        }),
      });
      if (!resp.ok) throw new Error('Ekspor CSV pesan gagal.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pesan-masuk-radena-digital.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Daftar pesan masuk CSV berhasil diunduh.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Gagal mengekspor CSV pesan masuk.'), 'error');
    }
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A]">
      {currentView === 'admin' ? (
        <AdminDashboard
          user={user}
          userRole={isAdmin ? 'admin' : userRole}
          isAdmin={isAdmin}
          canEditCms={canEditCms}
          authReady={authReady}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onBackToSite={() => navigateToView('home')}
          analytics={analytics}
          analyticsLoading={analyticsLoading}
          products={adminProducts}
          catalogProducts={displayProducts}
          productAccessMap={productAccessMap}
          freeProductAccessMap={canEditCms ? productAccessMap : freeProductAccessMap}
          courses={adminCourses}
          coursePrivateMap={coursePrivateMap}
          catalogCourses={publicCourses}
          hasCourseAccess={hasCourseAccess}
          initialTab={requestedAdminTab}
          onClearInitialTab={() => setRequestedAdminTab(null)}
          articles={adminArticles}
          coupons={coupons}
          bonuses={bonuses}
          orders={orders}
          inquiries={inquiries}
          users={usersList}
          settings={settings}
          seeding={seeding}
          onSeedDemoData={handleSeedDemoData}
          onExportCsv={handleExportCsv}
          onSaveProduct={handleSaveProduct}
          onDeleteProduct={handleDeleteProduct}
          onToggleProductStatus={handleToggleProductStatus}
          onMoveProduct={handleMoveProduct}
          onSaveCourse={handleSaveCourse}
          onDeleteCourse={handleDeleteCourse}
          onToggleCourseStatus={handleToggleCourseStatus}
          onLessonCountChanged={handleLessonCountChanged}
          onSyncCourseAccess={handleSyncAllCourseAccess}
          onNotify={notify}
          onSaveArticle={handleSaveArticle}
          onDeleteArticle={handleDeleteArticle}
          onToggleArticleStatus={handleToggleArticleStatus}
          onSaveCoupon={handleSaveCoupon}
          onToggleCouponStatus={handleToggleCouponStatus}
          onDeleteCoupon={handleDeleteCoupon}
          onSaveBonus={handleSaveBonus}
          onToggleBonusStatus={handleToggleBonusStatus}
          onDeleteBonus={handleDeleteBonus}
          onSeedSampleBonuses={handleSeedSampleBonuses}
          onImportFlagshipCatalog={handleImportFlagshipCatalog}
          onImportEbookBonuses={handleImportEbookBonuses}
          onImportWebAppBonuses={handleImportWebAppBonuses}
          onUpdateUserRole={handleUpdateUserRole}
          onToggleUserStatus={handleToggleUserStatus}
          onAddUser={handleAddUser}
          onDeleteUser={handleDeleteUser}
          onSaveCustomer={handleSaveCustomer}
          onExportCustomersCsv={handleExportCustomersCsv}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onConfirmOrderPayment={handleConfirmOrderPayment}
          onUpdateOrderDelivery={handleUpdateOrderDelivery}
          onDeleteOrder={handleDeleteOrder}
          onUpdateInquiry={handleUpdateInquiry}
          onDeleteInquiry={handleDeleteInquiry}
          onExportInquiriesCsv={handleExportInquiriesCsv}
          onCreateManualOrder={handleCreateManualOrder}
          onSaveSettings={handleSaveSettings}
          onOpenCatalog={() => navigateToView('products')}
          onOpenTools={() => navigateToView('tools')}
          onSelectCourse={openCourseModal}
          onSelectProduct={openProductModal}
          onNavigate={(view) => navigateToView(view)}
        />
      ) : (
        <>
          <Navbar
            currentView={currentView}
            onNavigate={(view) => navigateToView(view)}
            onOpenSearch={() => setSearchOpen(true)}
            settings={settings}
            isSignedIn={Boolean(user)}
          />
          <StorefrontView
            currentView={currentView}
            settings={settings}
            products={displayProducts}
            courses={publicCourses}
            articles={displayArticles}
            orders={orders}
            user={user}
            isAdmin={isAdmin}
            hasCourseAccess={hasCourseAccess}
            ownedProductIds={ownedProductIds}
            pendingProductIds={pendingProductIds}
            cartCount={cartCount}
            isPreviewData={isPreviewData}
            onNavigate={(view) => navigateToView(view)}
            onOpenProductAccess={() => navigateToView('admin', 'access')}
            onOpenCart={() => setCartOpen(true)}
            onSelectProduct={openProductModal}
            onSelectCourse={openCourseModal}
            onAddToCart={handleAddToCart}
            onSelectArticle={openArticleModal}
            onSignIn={handleSignIn}
            onSubmitInquiry={handleSubmitInquiry}
          />
          <FloatingWhatsAppButton
            whatsappNumber={settings.whatsappNumber}
            products={displayProducts}
            defaultName={user?.displayName || ''}
            defaultEmail={user?.email || ''}
            onSubmitInquiry={handleSubmitInquiry}
          />
        </>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        settings={settings}
        ownedProductIds={ownedProductIds}
        pendingProductIds={pendingProductIds}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCartItem}
        onCheckout={handleCheckout}
        user={user}
        onSignIn={handleSignIn}
        onViewMyOrders={() => navigateToView('admin', 'orders')}
        onOpenProductAccess={() => navigateToView('admin', 'access')}
      />

      <ProductDetailModal
        product={selectedProduct}
        relatedProducts={displayProducts}
        whatsappNumber={settings.whatsappNumber}
        userId={user?.uid}
        freeAccessUrl={
          selectedProduct && selectedProduct.price === 0
            ? (canEditCms ? productAccessMap : freeProductAccessMap)[selectedProduct.id]?.accessUrl
            : undefined
        }
        freeAccessNote={
          selectedProduct && selectedProduct.price === 0
            ? (canEditCms ? productAccessMap : freeProductAccessMap)[selectedProduct.id]?.accessNote
            : undefined
        }
        isOwned={selectedProduct ? ownedProductIds.has(selectedProduct.id) : false}
        isPending={
          selectedProduct
            ? !ownedProductIds.has(selectedProduct.id) && pendingProductIds.has(selectedProduct.id)
            : false
        }
        onClose={closeProductModal}
        onAddToCart={handleAddToCart}
        onSelectProduct={openProductModal}
        onOpenAccess={() => navigateToView('admin', 'access')}
        onOpenRegister={() => navigateToView('register')}
        onSignIn={handleSignIn}
        onViewMyOrders={() => navigateToView('admin', 'orders')}
      />

      <CoursePlayerModal
        course={selectedCourse}
        relatedCourses={publicCourses.filter((c) => c.id !== selectedCourse?.id)}
        hasCourseAccess={hasCourseAccess}
        isSignedIn={Boolean(user)}
        userId={user?.uid}
        onClose={closeCourseModal}
        onSelectCourse={openCourseModal}
        onGoToProducts={() => navigateToView('products')}
        onSignIn={handleSignIn}
      />

      <ArticleReaderModal
        article={selectedArticle}
        related={displayArticles.filter((a) => a.id !== selectedArticle?.id)}
        onClose={closeArticleModal}
        onSelectArticle={openArticleModal}
      />

      <GlobalSearchModal
        open={searchOpen}
        products={displayProducts}
        courses={publicCourses}
        articles={displayArticles}
        onClose={() => setSearchOpen(false)}
        onSelectProduct={openProductModal}
        onSelectCourse={openCourseModal}
        onSelectArticle={openArticleModal}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[60] max-w-sm px-4 py-3 flex items-center gap-3 shadow-xl border text-xs font-medium ${
            toast.tone === 'error'
              ? 'bg-[#B91C1C] text-white border-[#FACC15]/70'
              : 'bg-[#0F2242] text-white border-[#FACC15]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-[#FACC15] shrink-0" />
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup pemberitahuan"
            className="ml-1 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RadenaApp />
    </ErrorBoundary>
  );
}
