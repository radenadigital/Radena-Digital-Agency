import {
  ArrowRight,
  Compass,
  Flame,
  FolderArchive,
  Gift,
  GraduationCap,
  KeyRound,
  Lock,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type { AdminTab, Course, ExtraBonus, Order } from '../../types/cms';

interface MemberOverviewPanelProps {
  displayName: string;
  orders: Order[];
  courses: Course[];
  bonuses: ExtraBonus[];
  freeProductsCount?: number;
  hasCourseAccess: boolean;
  onChangeTab: (tab: AdminTab) => void;
  onOpenCatalog: () => void;
}

export function MemberOverviewPanel({
  displayName,
  orders,
  courses,
  bonuses,
  freeProductsCount = 0,
  hasCourseAccess,
  onChangeTab,
  onOpenCatalog,
}: MemberOverviewPanelProps) {
  const paidOrders = orders.filter(
    (o) => (o.status === 'paid' || o.status === 'completed') && o.totalAmount > 0
  );
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const hasPaidOrder = paidOrders.length > 0;
  const hasFullAccess = hasCourseAccess || hasPaidOrder;
  const publishedCoursesCount = courses.filter((c) => c.status === 'published').length;
  const activeBonusesCount = bonuses.filter(
    (b) => b.status === 'active' && (b.audience === 'all' || hasFullAccess)
  ).length;
  const readyDownloadsCount = paidOrders.filter((o) =>
    Boolean(o.deliveryUrl && o.deliveryUrl.startsWith('https://'))
  ).length;

  const firstName = displayName.trim().split(/\s+/)[0] || 'Sahabat';

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
              {hasFullAccess ? (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  Akses Penuh Pembeli Aktif
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Akun Member Radena Digital
                </>
              )}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              Halo, {firstName}!
            </h2>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              {hasFullAccess
                ? 'Semua produk digital Anda, seluruh Kelas & eCourse, Aset Digital Plus, Extra Bonus, serta Pustaka Prompt Premium siap diakses langsung dari Dashboard ini.'
                : freeProductsCount > 0
                  ? `Selamat datang di ruang member Anda. Tersedia ${freeProductsCount} produk gratis (Rp 0) yang langsung bisa dibuka di menu Akses Produk, plus Bank Hook, Direktori AI & Tools, serta preview Materi 1 kelas. Produk & file berbayar terbuka otomatis setelah pembelian.`
                  : 'Selamat datang di ruang member Anda. Anda dapat mencoba Bank Hook, Direktori AI & Tools, serta preview Materi 1 kelas. Cukup beli 1 produk berbayar untuk membuka seluruh akses penuh.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {hasFullAccess ? (
              <button
                type="button"
                onClick={() => onChangeTab('course-access')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap cursor-pointer"
              >
                Mulai Belajar Kelas
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Pilih Produk
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Pending Payment Reminder */}
      {pendingOrders.length > 0 && (
        <div className="bg-[#FEFCE8] border border-[#EAB308] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[#713F12]">
              Ada {pendingOrders.length} pesanan menunggu konfirmasi pembayaran
            </p>
            <p className="text-xs text-[#854D0E]">
              Kirim catatan bukti pembayaran di menu Riwayat Pesanan agar Admin segera mengaktifkan akses penuh Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChangeTab('orders')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            Buka Riwayat Pesanan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onChangeTab('access')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#B91C1C] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>{paidOrders.length > 0 ? 'Produk Dibeli' : 'Akses Produk'}</span>
            <KeyRound className="w-4 h-4 text-[#B91C1C]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C]">
            {paidOrders.length + freeProductsCount}
          </p>
          <p className="text-xs text-[#64748B]">
            {paidOrders.length > 0
              ? `${readyDownloadsCount} berbayar · ${freeProductsCount} gratis`
              : freeProductsCount > 0
                ? `${freeProductsCount} produk Rp 0 siap dibuka`
                : 'Lihat akses produk'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('course-access')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#2563EB] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Kelas &amp; eCourse</span>
            <GraduationCap className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8]">
            {publishedCoursesCount}
          </p>
          <p className="text-xs text-[#64748B]">
            {hasFullAccess ? 'Semua kelas terbuka' : 'Gratis preview Materi 1'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('bonuses')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#EAB308] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Extra Bonus</span>
            <Gift className="w-4 h-4 text-[#A16207]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#A16207]">
            {activeBonusesCount}
          </p>
          <p className="text-xs text-[#64748B]">
            {hasFullAccess ? 'Siap diklaim sekarang' : 'Bonus khusus pembeli'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('orders')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#0F2242] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Pesanan Menunggu</span>
            <ShoppingCart className="w-4 h-4 text-[#0F2242]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242]">
            {pendingOrders.length}
          </p>
          <p className="text-xs text-[#64748B]">
            {orders.length} total riwayat pesanan
          </p>
        </button>
      </div>

      {/* Quick Access Grid */}
      <div className="space-y-3">
        <h3 className="font-serif text-xl font-semibold text-[#0F172A]">Akses Cepat</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onChangeTab('aset-plus')}
            className="text-left bg-white border border-[#D9E1EC] hover:border-[#0F2242] p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <FolderArchive className="w-5 h-5 text-[#B91C1C]" />
                {!hasFullAccess && <Lock className="w-3.5 h-3.5 text-[#A16207]" />}
              </div>
              <p className="font-serif text-lg font-semibold text-[#0F172A]">Aset Digital Plus</p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {hasFullAccess
                  ? 'E-course, bundle eBook, template bisnis, audio, dan toolkit siap akses.'
                  : 'Terbuka otomatis setelah membeli minimal 1 produk di katalog.'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
              Buka Menu <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('prompt-library')}
            className="text-left bg-white border border-[#D9E1EC] hover:border-[#0F2242] p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="space-y-2">
              <Sparkles className="w-5 h-5 text-[#1D4ED8]" />
              <p className="font-serif text-lg font-semibold text-[#0F172A]">Pustaka Prompt AI</p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Koleksi prompt siap salin &amp; builder interaktif untuk riset, konten, dan bisnis.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
              Buka Menu <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('bank-hook')}
            className="text-left bg-white border border-[#D9E1EC] hover:border-[#0F2242] p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="space-y-2">
              <Flame className="w-5 h-5 text-[#A16207]" />
              <p className="font-serif text-lg font-semibold text-[#0F172A]">Bank Hook</p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Template kalimat pembuka iklan dan konten viral siap pakai untuk jualan.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
              Buka Menu <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('ai-directory')}
            className="text-left bg-white border border-[#D9E1EC] hover:border-[#0F2242] p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="space-y-2">
              <Compass className="w-5 h-5 text-[#0F2242]" />
              <p className="font-serif text-lg font-semibold text-[#0F172A]">Direktori AI &amp; Tools</p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Daftar pilihan alat AI dan utilitas produktivitas yang rapi per kategori.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
              Buka Menu <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
