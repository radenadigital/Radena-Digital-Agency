import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  Compass,
  FileText,
  Flame,
  FolderArchive,
  Gift,
  GraduationCap,
  HardDriveDownload,
  Home,
  ImagePlus,
  Inbox,
  KeyRound,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  PlayCircle,
  Settings,
  ShoppingCart,
  Sparkles,
  Tag,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AdminTab,
  AnalyticsSummary,
  AppView,
  Article,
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
  SiteSettings,
  UserProfile,
  UserRole,
} from '../../types/cms';
import { ROLE_LABELS } from '../../lib/formatters';
import { AdminOverview } from './AdminOverview';
import { MemberOverviewPanel } from './MemberOverviewPanel';
import { ProductCmsPanel, type ProductFormInput } from './ProductCmsPanel';
import { CourseCmsPanel, type CourseFormInput } from './CourseCmsPanel';
import { ArticleCmsPanel, type ArticleFormInput } from './ArticleCmsPanel';
import { CouponsPanel, type CouponFormInput } from './CouponsPanel';
import { InquiriesPanel } from './InquiriesPanel';
import { ProductAccessPanel } from './ProductAccessPanel';
import { CourseAccessPanel } from './CourseAccessPanel';
import { AsetDigitalPlusPanel } from './AsetDigitalPlusPanel';
import { ExtraBonusPanel, type ExtraBonusFormInput } from './ExtraBonusPanel';
import { UsersPanel, type CustomerFormInput, type CustomerSummaryRow } from './UsersPanel';
import { OrdersPanel, SiteSettingsPanel } from './OrdersAndSettingsPanel';
import { WhatsAppFollowUpPanel } from './WhatsAppFollowUpPanel';
import { BackupExportPanel } from './BackupExportPanel';
import { PromoStudioPanel } from './PromoStudioPanel';
import { ImageGeneratorPanel } from './ImageGeneratorPanel';
import { PromptLibrarySection } from '../storefront/PromptLibrarySection';
import { BankHookSection } from '../storefront/BankHookSection';
import { AiDirectorySection } from '../storefront/AiDirectorySection';

interface AdminDashboardProps {
  user: User | null;
  userRole: UserRole;
  isAdmin: boolean;
  canEditCms: boolean;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackToSite: () => void;
  analytics: AnalyticsSummary | null;
  analyticsLoading: boolean;
  products: Product[];
  catalogProducts: Product[];
  productAccessMap: Record<string, ProductAccess>;
  freeProductAccessMap?: Record<string, ProductAccess>;
  courses: Course[];
  coursePrivateMap: Record<string, CoursePrivate>;
  catalogCourses: Course[];
  hasCourseAccess: boolean;
  initialTab?: AdminTab | null;
  onClearInitialTab?: () => void;
  articles: Article[];
  coupons: Coupon[];
  bonuses: ExtraBonus[];
  orders: Order[];
  inquiries: Inquiry[];
  users: UserProfile[];
  settings: SiteSettings;
  seeding: boolean;
  onSeedDemoData: () => Promise<void>;
  onExportCsv: () => Promise<void>;
  onSaveProduct: (data: ProductFormInput, existingId?: string) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onToggleProductStatus: (p: Product) => Promise<void>;
  onMoveProduct: (productId: string, direction: 'up' | 'down') => Promise<void>;
  onSaveCourse: (data: CourseFormInput, existingId?: string) => Promise<void>;
  onDeleteCourse: (id: string) => Promise<void>;
  onToggleCourseStatus: (c: Course) => Promise<void>;
  onLessonCountChanged: (courseId: string, nextCount: number) => Promise<void>;
  onSyncCourseAccess: () => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
  onSaveArticle: (data: ArticleFormInput, existingId?: string) => Promise<void>;
  onDeleteArticle: (id: string) => Promise<void>;
  onToggleArticleStatus: (a: Article) => Promise<void>;
  onSaveCoupon: (data: CouponFormInput, existingId?: string) => Promise<void>;
  onToggleCouponStatus: (c: Coupon) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
  onSaveBonus: (data: ExtraBonusFormInput, existingId?: string) => Promise<void>;
  onToggleBonusStatus: (bonus: ExtraBonus) => Promise<void>;
  onDeleteBonus: (id: string) => Promise<void>;
  onSeedSampleBonuses: () => Promise<void>;
  onImportFlagshipCatalog: () => Promise<void>;
  onImportEbookBonuses: () => Promise<void>;
  onImportWebAppBonuses: () => Promise<void>;
  onUpdateUserRole: (userId: string, role: UserRole) => Promise<void>;
  onToggleUserStatus: (user: UserProfile) => Promise<void>;
  onAddUser: (displayName: string, email: string, role: UserRole) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onSaveCustomer: (data: CustomerFormInput, existingUserId?: string) => Promise<void>;
  onExportCustomersCsv: (rows: CustomerSummaryRow[]) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onConfirmOrderPayment: (
    orderId: string,
    paymentNote: string,
    proof?: PaymentProofUpload | null,
    removeExistingProof?: boolean
  ) => Promise<void>;
  onUpdateOrderDelivery: (orderId: string, deliveryUrl: string, deliveryNote: string) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onUpdateInquiry: (id: string, status: InquiryStatus, adminNote: string) => Promise<void>;
  onDeleteInquiry: (id: string) => Promise<void>;
  onExportInquiriesCsv: (rows: Inquiry[]) => Promise<void>;
  onCreateManualOrder: (payload: {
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
  }) => Promise<void>;
  onSaveSettings: (data: SiteSettings) => Promise<void>;
  onOpenCatalog: () => void;
  onOpenTools: () => void;
  onSelectCourse: (course: Course) => void;
  onSelectProduct: (product: Product) => void;
  onNavigate: (view: AppView) => void;
}

interface SidebarNavItem {
  tab: AdminTab;
  label: string;
  icon: typeof BarChart3;
}

interface SidebarSection {
  title: string;
  items: SidebarNavItem[];
}

const ADMIN_SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    title: 'Ringkasan & Konten',
    items: [
      { tab: 'overview', label: 'Statistik Penjualan', icon: BarChart3 },
      { tab: 'products', label: 'CMS Produk', icon: Package },
      { tab: 'courses', label: 'CMS Kelas', icon: PlayCircle },
      { tab: 'articles', label: 'CMS Artikel', icon: FileText },
      { tab: 'image-generator', label: 'Generator Gambar', icon: Wand2 },
    ],
  },
  {
    title: 'Transaksi & Pelanggan',
    items: [
      { tab: 'orders', label: 'Pesanan', icon: ShoppingCart },
      { tab: 'wa-followup', label: 'Follow-up WA', icon: MessageCircle },
      { tab: 'coupons', label: 'Kupon & Promo', icon: Tag },
      { tab: 'inquiries', label: 'Pesan Masuk', icon: Inbox },
      { tab: 'users', label: 'Manajemen Pengguna', icon: Users },
    ],
  },
  {
    title: 'Aset & Bonus',
    items: [
      { tab: 'access', label: 'Akses Produk', icon: KeyRound },
      { tab: 'aset-plus', label: 'Aset Digital Plus', icon: FolderArchive },
      { tab: 'bonuses', label: 'Extra Bonus', icon: Gift },
    ],
  },
  {
    title: 'Tools & Referensi',
    items: [
      { tab: 'prompt-library', label: 'Pustaka Prompt AI', icon: Sparkles },
      { tab: 'bank-hook', label: 'Bank Hook', icon: Flame },
      { tab: 'ai-directory', label: 'Direktori AI & Tools', icon: Compass },
    ],
  },
  {
    title: 'Konfigurasi',
    items: [
      { tab: 'promo-studio', label: 'Studio Promosi', icon: ImagePlus },
      { tab: 'backup', label: 'Backup & Ekspor', icon: HardDriveDownload },
      { tab: 'settings', label: 'Pengaturan Situs', icon: Settings },
    ],
  },
];

const MEMBER_SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    title: 'Beranda',
    items: [{ tab: 'member-home', label: 'Ringkasan Akun', icon: Home }],
  },
  {
    title: 'Aset & Pembelian',
    items: [
      { tab: 'access', label: 'Akses Produk', icon: KeyRound },
      { tab: 'course-access', label: 'Akses Kelas', icon: GraduationCap },
      { tab: 'aset-plus', label: 'Aset Digital Plus', icon: FolderArchive },
      { tab: 'bonuses', label: 'Extra Bonus', icon: Gift },
      { tab: 'orders', label: 'Riwayat Pesanan', icon: ShoppingCart },
    ],
  },
  {
    title: 'Tools & Referensi',
    items: [
      { tab: 'prompt-library', label: 'Pustaka Prompt AI', icon: Sparkles },
      { tab: 'bank-hook', label: 'Bank Hook', icon: Flame },
      { tab: 'ai-directory', label: 'Direktori AI & Tools', icon: Compass },
    ],
  },
];

const MEMBER_ALLOWED_TABS = new Set<AdminTab>([
  'member-home',
  'access',
  'course-access',
  'aset-plus',
  'bonuses',
  'prompt-library',
  'bank-hook',
  'ai-directory',
  'orders',
]);

export function AdminDashboard(props: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(
    props.initialTab || (props.canEditCms ? 'overview' : 'member-home')
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Jump directly to a requested tab (e.g., Riwayat Pesanan from checkout or /pesanan)
  useEffect(() => {
    if (props.initialTab) {
      setActiveTab(props.initialTab);
      props.onClearInitialTab?.();
    }
  }, [props.initialTab, props.onClearInitialTab]);

  // Keep customers/members focused on their personal member tabs
  useEffect(() => {
    if (!props.authReady || !props.user) return;
    if (!props.canEditCms && !MEMBER_ALLOWED_TABS.has(activeTab)) {
      setActiveTab('member-home');
    }
  }, [activeTab, props.authReady, props.canEditCms, props.user]);

  if (!props.authReady) {
    return (
      <div className="min-h-screen bg-[#0F2242] flex flex-col items-center justify-center gap-4 p-6 text-white">
        <img
          src="/assets/aistudio/radena-digital-logo-transparent.png"
          alt="Radena Digital"
          className="h-12 w-auto object-contain select-none"
        />
        <p className="text-sm text-[#CBD5E1]">Memuat ruang kerja...</p>
      </div>
    );
  }

  if (!props.user) {
    return (
      <div className="min-h-screen bg-[#0F2242] flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-white border border-[#2563EB]/40 shadow-2xl overflow-hidden">
          <div className="triad-rule w-full" aria-hidden="true" />
          <div className="bg-[#0F2242] px-8 py-7 border-b border-[#2563EB]/30 flex items-center justify-center">
            <img
              src="/assets/aistudio/radena-digital-logo-transparent.png"
              alt="Radena Digital — Your Alternative Digital Solutions"
              className="h-11 sm:h-12 w-auto object-contain select-none"
            />
          </div>
          <div className="p-8 sm:p-10 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#1D4ED8]">Akses Akun</p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">Masuk ke Dashboard</h1>
              <p className="text-sm text-[#334155] leading-relaxed">
                Masuk dengan akun Google untuk mengakses produk digital, menonton Kelas &amp; eCourse, memantau riwayat pesanan, dan klaim Extra Bonus. Menu pengelolaan toko akan otomatis muncul bagi pengelola.
              </p>
            </div>
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => void props.onSignIn()}
                className="w-full py-3 text-sm font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
              >
                Masuk dengan Google
              </button>
              <button
                type="button"
                onClick={props.onBackToSite}
                className="w-full py-2.5 text-xs font-medium text-[#334155] hover:text-[#0F172A] border border-[#CBD5E1] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
              >
                Kembali ke Situs Publik
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const hasPaidOrder = props.orders.some(
    (o) => (o.status === 'paid' || o.status === 'completed') && o.totalAmount > 0
  );
  const freeProductsCount = props.catalogProducts.filter(
    (p) => p.status === 'published' && p.price === 0
  ).length;

  const visibleSidebarSections = props.canEditCms
    ? ADMIN_SIDEBAR_SECTIONS
    : MEMBER_SIDEBAR_SECTIONS;

  const visibleSidebarItems = visibleSidebarSections.flatMap((section) => section.items);

  const currentTabMeta =
    visibleSidebarItems.find((i) => i.tab === activeTab) || visibleSidebarItems[0];

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileDrawerOpen(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0F2242] text-[#E2E8F0] w-64 border-r border-[#2563EB]/30">
      <div className="triad-rule w-full" aria-hidden="true" />
      <div className="px-5 py-5 border-b border-[#2563EB]/25 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <img
            src="/assets/aistudio/radena-digital-logo-transparent.png"
            alt="Radena Digital"
            className="h-9 w-auto max-w-[180px] object-contain select-none"
          />
          <p className="text-xs font-medium text-[#FACC15] mt-1.5">{ROLE_LABELS[props.userRole]}</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          aria-label="Tutup navigasi"
          className="lg:hidden text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Navigasi dashboard">
        {visibleSidebarSections.map((section) => (
          <div key={section.title} className="space-y-1">
            <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]/80">
              {section.title}
            </p>
            {section.items.map(({ tab, label, icon: Icon }) => {
              const active = activeTab === tab;
              const badgeCount =
                tab === 'wa-followup' && props.canEditCms
                  ? props.orders.filter((o) => o.status === 'pending').length
                  : tab === 'inquiries'
                  ? props.inquiries.filter((i) => i.status === 'new').length
                  : tab === 'access' && !props.canEditCms
                  ? freeProductsCount +
                    props.orders.filter(
                      (o) =>
                        (o.status === 'paid' || o.status === 'completed') &&
                        o.totalAmount > 0 &&
                        Boolean(o.deliveryUrl && o.deliveryUrl.startsWith('https://'))
                    ).length
                  : tab === 'course-access' && !props.canEditCms
                  ? props.hasCourseAccess
                    ? props.catalogCourses.filter((c) => c.status === 'published').length
                    : 0
                  : tab === 'bonuses' && !props.canEditCms
                  ? props.bonuses.filter(
                      (b) => b.status === 'active' && (b.audience === 'all' || hasPaidOrder)
                    ).length
                  : 0;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleSelectTab(tab)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-[#B91C1C] text-white border border-[#FACC15]/70'
                      : 'text-[#CBD5E1] border border-transparent hover:bg-[#163366] hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FACC15]' : 'text-[#93C5FD]'}`} />
                  <span className="truncate flex-1">{label}</span>
                  {badgeCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 bg-[#FACC15] text-[#0A1628] shrink-0">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-[#2563EB]/25 bg-[#0A1628]/40">
        <div className="px-2">
          <p className="text-xs font-medium text-white truncate">{props.user?.displayName || 'Pengguna'}</p>
          <p className="text-[11px] font-mono text-[#94A3B8] truncate">{props.user?.email}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#0A1628]/65" onClick={() => setMobileDrawerOpen(false)} />
          <div className="relative z-10 h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[64px] bg-white border-b border-[#D9E1EC] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka navigasi dashboard"
              className="lg:hidden w-9 h-9 flex items-center justify-center text-[#0F2242] hover:bg-[#EEF2F7] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-[#64748B] truncate">
              <span className="hidden sm:inline">Dashboard / </span>
              <span className="font-semibold text-[#0F2242]">{currentTabMeta.label}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={props.onBackToSite}
              className="px-4 py-1.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => void props.onSignOut()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {!props.canEditCms && !MEMBER_ALLOWED_TABS.has(activeTab) && (
            <div className="mb-6 bg-[#FEFCE8] border border-[#FDE047] p-4 text-xs text-[#713F12]">
              Akun Anda saat ini memiliki peran <strong>{ROLE_LABELS[props.userRole]}</strong>. Gunakan menu di sidebar kiri untuk mengakses produk, kelas, bonus, dan tools Anda.
            </div>
          )}

          {activeTab === 'member-home' && (
            <MemberOverviewPanel
              displayName={props.user.displayName || 'Sahabat'}
              orders={props.orders}
              courses={props.catalogCourses}
              bonuses={props.bonuses}
              freeProductsCount={freeProductsCount}
              hasCourseAccess={props.hasCourseAccess}
              onChangeTab={handleSelectTab}
              onOpenCatalog={props.onOpenCatalog}
            />
          )}

          {activeTab === 'overview' && (
            <AdminOverview
              analytics={props.analytics}
              analyticsLoading={props.analyticsLoading}
              orders={props.orders}
              products={props.products}
              articles={props.articles}
              users={props.users}
              inquiries={props.inquiries}
              isAdmin={props.isAdmin}
              onExportCsv={props.onExportCsv}
              onSeedDemoData={props.onSeedDemoData}
              seeding={props.seeding}
              onChangeTab={handleSelectTab}
            />
          )}

          {activeTab === 'products' && (
            <ProductCmsPanel
              products={props.products}
              productAccessMap={props.productAccessMap}
              canEdit={props.canEditCms}
              isAdmin={props.isAdmin}
              onSave={props.onSaveProduct}
              onDelete={props.onDeleteProduct}
              onToggleStatus={props.onToggleProductStatus}
              onMoveProduct={props.onMoveProduct}
              onImportFlagshipCatalog={props.onImportFlagshipCatalog}
            />
          )}

          {activeTab === 'courses' && (
            <CourseCmsPanel
              courses={props.courses}
              coursePrivateMap={props.coursePrivateMap}
              canEdit={props.canEditCms}
              isAdmin={props.isAdmin}
              onSave={props.onSaveCourse}
              onDelete={props.onDeleteCourse}
              onToggleStatus={props.onToggleCourseStatus}
              onLessonCountChanged={props.onLessonCountChanged}
              onSyncCourseAccess={props.onSyncCourseAccess}
              onNotify={props.onNotify}
            />
          )}

          {activeTab === 'articles' && (
            <ArticleCmsPanel
              articles={props.articles}
              defaultAuthorName={props.user.displayName || 'Redaksi Radena'}
              canEdit={props.canEditCms}
              onSave={props.onSaveArticle}
              onDelete={props.onDeleteArticle}
              onToggleStatus={props.onToggleArticleStatus}
            />
          )}

          {activeTab === 'image-generator' && (
            <ImageGeneratorPanel
              products={props.products}
              productAccessMap={props.productAccessMap}
              courses={props.courses}
              coursePrivateMap={props.coursePrivateMap}
              articles={props.articles}
              canEdit={props.canEditCms}
              onSaveProduct={props.onSaveProduct}
              onSaveCourse={props.onSaveCourse}
              onSaveArticle={props.onSaveArticle}
              onNotify={props.onNotify}
            />
          )}

          {activeTab === 'coupons' && (
            <CouponsPanel
              coupons={props.coupons}
              products={props.products}
              isAdmin={props.isAdmin}
              onSaveCoupon={props.onSaveCoupon}
              onToggleStatus={props.onToggleCouponStatus}
              onDeleteCoupon={props.onDeleteCoupon}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersPanel
              orders={props.orders}
              products={props.products}
              productAccessMap={props.productAccessMap}
              users={props.users}
              settings={props.settings}
              isAdmin={props.isAdmin}
              hasCourseAccess={props.hasCourseAccess}
              onUpdateStatus={props.onUpdateOrderStatus}
              onConfirmPayment={props.onConfirmOrderPayment}
              onDeleteOrder={props.onDeleteOrder}
              onOpenCourseAccess={() => handleSelectTab('course-access')}
              onCreateManualOrder={props.onCreateManualOrder}
            />
          )}

          {activeTab === 'wa-followup' && (
            <WhatsAppFollowUpPanel
              orders={props.orders}
              productAccessMap={props.productAccessMap}
              users={props.users}
              settings={props.settings}
              isAdmin={props.isAdmin}
              onUpdateStatus={props.onUpdateOrderStatus}
              onOpenOrdersTab={() => handleSelectTab('orders')}
              onNotify={props.onNotify}
            />
          )}

          {activeTab === 'access' && (
            <ProductAccessPanel
              orders={props.orders}
              catalogProducts={props.catalogProducts}
              productAccessMap={props.productAccessMap}
              freeProductAccessMap={props.freeProductAccessMap}
              users={props.users}
              settings={props.settings}
              isAdmin={props.isAdmin}
              onUpdateOrderDelivery={props.onUpdateOrderDelivery}
              onOpenCatalog={props.onOpenCatalog}
              onOpenTools={props.onOpenTools}
            />
          )}

          {activeTab === 'course-access' && (
            <CourseAccessPanel
              courses={props.catalogCourses}
              hasCourseAccess={props.hasCourseAccess}
              onSelectCourse={props.onSelectCourse}
              onOpenCatalog={props.onOpenCatalog}
            />
          )}

          {activeTab === 'aset-plus' && (
            <AsetDigitalPlusPanel
              user={props.user}
              isAdmin={props.isAdmin}
              hasPaidOrder={hasPaidOrder}
              hasCourseAccess={props.hasCourseAccess}
              onOpenCatalog={props.onOpenCatalog}
            />
          )}

          {activeTab === 'bonuses' && (
            <ExtraBonusPanel
              bonuses={props.bonuses}
              isAdmin={props.isAdmin}
              hasPaidOrder={hasPaidOrder}
              onSaveBonus={props.onSaveBonus}
              onToggleStatus={props.onToggleBonusStatus}
              onDeleteBonus={props.onDeleteBonus}
              onSeedSampleBonuses={props.onSeedSampleBonuses}
              onImportEbookBonuses={props.onImportEbookBonuses}
              onImportWebAppBonuses={props.onImportWebAppBonuses}
              onOpenCatalog={props.onOpenCatalog}
              onOpenTools={props.onOpenTools}
            />
          )}

          {activeTab === 'prompt-library' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                  Pustaka Prompt AI
                </h2>
                <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
                  Koleksi prompt siap pakai dan builder interaktif untuk mempercepat kerja, pemasaran, serta produktivitas bisnis Anda.
                </p>
              </div>
              <PromptLibrarySection
                products={props.catalogProducts}
                hasPremiumAccess={props.isAdmin || hasPaidOrder}
                isSignedIn={Boolean(props.user)}
                userId={props.user?.uid}
                onSignIn={props.onSignIn}
                onSelectProduct={props.onSelectProduct}
                onNavigate={props.onNavigate}
              />
            </div>
          )}

          {activeTab === 'bank-hook' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                  Bank Hook
                </h2>
                <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
                  Kumpulan template kalimat pembuka iklan dan konten siap salin untuk TikTok, Reels, iklan Meta, dan caption jualan.
                </p>
              </div>
              <BankHookSection userId={props.user?.uid} />
            </div>
          )}

          {activeTab === 'ai-directory' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                  Direktori AI &amp; Tools
                </h2>
                <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
                  Jelajahi direktori alat AI dan tools produktivitas pilihan yang telah dikategorikan untuk membantu operasional harian Anda.
                </p>
              </div>
              <AiDirectorySection userId={props.user?.uid} />
            </div>
          )}

          {activeTab === 'inquiries' && (
            <InquiriesPanel
              inquiries={props.inquiries}
              isAdmin={props.isAdmin}
              onUpdateInquiry={props.onUpdateInquiry}
              onDeleteInquiry={props.onDeleteInquiry}
              onExportCsv={props.onExportInquiriesCsv}
            />
          )}

          {activeTab === 'users' && (
            <UsersPanel
              users={props.users}
              orders={props.orders}
              products={props.products}
              coupons={props.coupons}
              currentUserId={props.user.uid}
              isAdmin={props.isAdmin}
              onNotify={props.onNotify}
              onUpdateRole={props.onUpdateUserRole}
              onToggleStatus={props.onToggleUserStatus}
              onAddUser={props.onAddUser}
              onDeleteUser={props.onDeleteUser}
              onSaveCustomer={props.onSaveCustomer}
              onExportCustomersCsv={props.onExportCustomersCsv}
            />
          )}

          {activeTab === 'promo-studio' && (
            <PromoStudioPanel
              products={props.products.length > 0 ? props.products : props.catalogProducts}
              courses={props.courses.length > 0 ? props.courses : props.catalogCourses}
              articles={props.articles}
              settings={props.settings}
              onNotify={props.onNotify}
            />
          )}

          {activeTab === 'backup' && (
            <BackupExportPanel
              isAdmin={props.isAdmin}
              settings={props.settings}
              products={props.products}
              courses={props.courses}
              articles={props.articles}
              coupons={props.coupons}
              bonuses={props.bonuses}
              ordersCount={props.orders.length}
              inquiriesCount={props.inquiries.length}
              usersCount={props.users.length}
              onNotify={props.onNotify}
            />
          )}

          {activeTab === 'settings' && (
            <SiteSettingsPanel
              settings={props.settings}
              isAdmin={props.isAdmin}
              onSaveSettings={props.onSaveSettings}
            />
          )}
        </main>
      </div>
    </div>
  );
}
