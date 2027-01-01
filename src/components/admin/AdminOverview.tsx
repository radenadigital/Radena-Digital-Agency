import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Clock,
  Database,
  Download,
  FileText,
  Image as ImageIcon,
  Inbox,
  MessageCircle,
  Package,
  Plus,
  ShoppingBag,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { AdminTab, AnalyticsSummary, Article, Inquiry, Order, Product, UserProfile } from '../../types/cms';
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, formatCompactIDR, formatIDR } from '../../lib/formatters';

interface AdminOverviewProps {
  analytics: AnalyticsSummary | null;
  analyticsLoading: boolean;
  orders: Order[];
  products: Product[];
  articles: Article[];
  users: UserProfile[];
  inquiries?: Inquiry[];
  isAdmin: boolean;
  onExportCsv: () => Promise<void>;
  onSeedDemoData: () => Promise<void>;
  seeding: boolean;
  onChangeTab: (tab: AdminTab) => void;
}

const BAR_COLORS = ['#1D4ED8', '#B91C1C', '#EAB308', '#0F2242'];

export function AdminOverview({
  analytics,
  analyticsLoading,
  orders,
  products,
  articles,
  users,
  inquiries = [],
  isAdmin,
  onExportCsv,
  onSeedDemoData,
  seeding,
  onChangeTab,
}: AdminOverviewProps) {
  const [range, setRange] = useState<'6m' | 'all'>('all');
  const [recentFilter, setRecentFilter] = useState<'all' | 'paid'>('all');
  const [exporting, setExporting] = useState(false);

  const chartSeries = useMemo(() => {
    const list = analytics?.monthlySeries || [];
    return range === '6m' ? list.slice(-6) : list;
  }, [analytics, range]);

  const paidCategoryBreakdown = useMemo(
    () => (analytics?.categoryBreakdown || []).filter((item) => item.revenue > 0),
    [analytics]
  );

  const totalRevenue = analytics?.totalRevenue || 0;
  const formattedTotalRevenue =
    totalRevenue >= 1_000_000 ? formatCompactIDR(totalRevenue) : formatIDR(totalRevenue);

  const paidOrdersCount = useMemo(
    () =>
      orders.filter((o) => (o.status === 'paid' || o.status === 'completed') && o.totalAmount > 0)
        .length,
    [orders]
  );

  const recentOrders = useMemo(() => {
    const filtered =
      recentFilter === 'paid'
        ? orders.filter((o) => o.totalAmount > 0)
        : orders;
    return filtered.slice(0, 6);
  }, [orders, recentFilter]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExportCsv();
    } finally {
      setExporting(false);
    }
  };

  const publishedProducts = products.filter((p) => p.status === 'published').length;
  const publishedArticles = articles.filter((a) => a.status === 'published').length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const pendingWithProofCount = orders.filter(
    (o) => o.status === 'pending' && Boolean(o.paymentNote || o.hasPaymentProof)
  ).length;
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">Ringkasan Penjualan &amp; Konten</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Statistik transaksi waktu nyata dari seluruh pesanan online &amp; input manual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && orders.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onSeedDemoData()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Mengisi Data...' : 'Isi Data Awal (Demo)'}
            </button>
          )}
          <button
            type="button"
            disabled={exporting || orders.length === 0}
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Menyiapkan...' : 'Ekspor CSV'}
          </button>
        </div>
      </div>

      {/* Quick Action Strip */}
      <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F2242] mr-1">
            Aksi Cepat:
          </span>

          <button
            type="button"
            onClick={() => onChangeTab('wa-followup')}
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              pendingOrdersCount > 0
                ? 'bg-[#FEFCE8] border-[#FDE047] text-[#A16207] hover:bg-[#FEF08A]'
                : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155] hover:border-[#2563EB]'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Follow-up WA</span>
            <span className="font-mono font-bold tabular-nums px-1.5 py-0.5 bg-white/80 text-[11px]">
              {pendingOrdersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('orders')}
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              pendingWithProofCount > 0
                ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155] hover:border-[#2563EB]'
            }`}
          >
            {pendingWithProofCount > 0 ? (
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Bukti Bayar</span>
            <span className="font-mono font-bold tabular-nums px-1.5 py-0.5 bg-white/80 text-[11px]">
              {pendingWithProofCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('inquiries')}
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              newInquiriesCount > 0
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] hover:bg-[#FEE2E2]'
                : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155] hover:border-[#2563EB]'
            }`}
          >
            <Inbox className="w-3.5 h-3.5 shrink-0" />
            <span>Pesan Baru</span>
            <span className="font-mono font-bold tabular-nums px-1.5 py-0.5 bg-white/80 text-[11px]">
              {newInquiriesCount}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChangeTab('products')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Kelola Produk
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('settings')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#B91C1C] hover:text-[#B91C1C] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Tag className="w-3.5 h-3.5" />
            Banner Promo
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="bg-white border border-[#D9E1EC] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Total Pendapatan</span>
            <TrendingUp className="w-4 h-4 text-[#B91C1C]" />
          </div>
          <p
            className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C]"
            title={formatIDR(totalRevenue)}
          >
            {analyticsLoading ? '...' : formattedTotalRevenue}
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {paidOrdersCount > 0
              ? `${paidOrdersCount} berbayar · AOV ${formatIDR(analytics?.averageOrderValue || 0)}`
              : analytics && analytics.growthPercent !== 0
                ? `${analytics.growthPercent > 0 ? '+' : ''}${analytics.growthPercent}% vs bulan lalu`
                : 'Belum ada transaksi berbayar'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChangeTab('orders')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#2563EB] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Pesanan Tercatat</span>
            <Package className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8]">
            {orders.length}
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {analytics?.completedCount || 0} selesai · {analytics?.pendingCount || 0} menunggu
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('products')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#EAB308] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Produk</span>
            <ShoppingBag className="w-4 h-4 text-[#A16207]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#A16207]">
            {products.length}
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {publishedProducts} terbit · {Math.max(0, products.length - publishedProducts)} draf
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('articles')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#2563EB] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Artikel</span>
            <FileText className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8]">
            {articles.length}
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {publishedArticles} terbit · {Math.max(0, articles.length - publishedArticles)} draf
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('users')}
          className="text-left bg-white border border-[#D9E1EC] hover:border-[#0F2242] p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Pengguna Terdaftar</span>
            <Users className="w-4 h-4 text-[#0F2242]" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242]">
            {users.length}
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {users.filter((u) => u.status === 'active').length} akun aktif
          </p>
        </button>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Revenue Trend AreaChart */}
        <div className="xl:col-span-8 bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0F172A]">Grafik Pendapatan Bulanan</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Realisasi pendapatan (merah) dibandingkan target bulanan (kuning).
              </p>
            </div>
            <div className="inline-flex items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
              <button
                type="button"
                onClick={() => setRange('6m')}
                className={`px-3 py-1 text-xs font-semibold cursor-pointer ${
                  range === '6m' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155]'
                }`}
              >
                6 Bulan
              </button>
              <button
                type="button"
                onClick={() => setRange('all')}
                className={`px-3 py-1 text-xs font-semibold cursor-pointer ${
                  range === 'all' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155]'
                }`}
              >
                Semua
              </button>
            </div>
          </div>

          {chartSeries.length === 0 ? (
            <div className="h-[290px] flex flex-col items-center justify-center bg-[#F6F8FB] border border-dashed border-[#CBD5E1] text-center p-6 space-y-3">
              <p className="font-serif text-lg text-[#0F2242]">Belum ada data transaksi</p>
              <p className="text-xs text-[#64748B] max-w-sm">
                Tambahkan pesanan melalui halaman Produk, catat penjualan manual, atau klik tombol Isi Data Awal untuk melihat grafik.
              </p>
            </div>
          ) : (
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="deadpoolRedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B91C1C" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#B91C1C" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={{ stroke: '#D9E1EC' }} tickLine={false} />
                  <YAxis
                    tickFormatter={(v: number) =>
                      v === 0 ? '0' : formatCompactIDR(v).replace(/^Rp\s?/, '')
                    }
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(val: unknown, name: unknown) => [
                      formatIDR(Number(val)),
                      name === 'revenue' ? 'Pendapatan' : 'Target',
                    ]}
                    contentStyle={{
                      backgroundColor: '#0F2242',
                      border: '1px solid #FACC15',
                      borderRadius: 0,
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                    labelStyle={{ color: '#FACC15', marginBottom: 4 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#B91C1C"
                    strokeWidth={2.5}
                    fill="url(#deadpoolRedGrad)"
                    activeDot={{ r: 5, fill: '#FACC15', stroke: '#0F2242', strokeWidth: 1.5 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="target"
                    stroke="#EAB308"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    fill="none"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Status Distribution Donut */}
        <div className="xl:col-span-4 bg-white border border-[#D9E1EC] p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#0F172A]">Status Transaksi</h3>
            <p className="text-xs text-[#64748B] mt-0.5">Proporsi penyelesaian seluruh pesanan.</p>
          </div>

          {!analytics || analytics.statusBreakdown.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-xs text-[#64748B]">
              Menunggu data pesanan pertama.
            </div>
          ) : (
            <>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.statusBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {analytics.statusBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F2242',
                        border: '1px solid #FACC15',
                        borderRadius: 0,
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 pt-3 border-t border-[#EEF2F7]">
                {analytics.statusBreakdown.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-[#334155]">
                      <span className="w-2.5 h-2.5 inline-block" style={{ backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </div>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">{item.value} pesanan</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Category BarChart + Recent Orders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#0F172A]">Pendapatan per Kategori</h3>
            <p className="text-xs text-[#64748B] mt-0.5">Kontribusi masing-masing lini produk digital.</p>
          </div>
          {!analytics || paidCategoryBreakdown.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center text-center px-4 space-y-1.5">
              <p className="text-xs font-medium text-[#64748B]">Belum ada kategori berbayar terjual.</p>
              {analytics && analytics.categoryBreakdown.length > 0 && (
                <p className="text-[11px] text-[#94A3B8]">
                  Tercatat {analytics.completedCount + analytics.paidCount} transaksi Rp 0 (gratis member).
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={paidCategoryBreakdown} layout="vertical" margin={{ left: 6, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v: number) =>
                        v === 0 ? '0' : formatCompactIDR(v).replace(/^Rp\s?/, '')
                      }
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      tick={{ fill: '#1E293B', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={110}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [formatIDR(Number(val)), 'Pendapatan']}
                      contentStyle={{
                        backgroundColor: '#0F2242',
                        border: '1px solid #FACC15',
                        borderRadius: 0,
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="revenue" barSize={20}>
                      {paidCategoryBreakdown.map((_, idx) => (
                        <Cell key={`bar-${idx}`} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 pt-3 border-t border-[#EEF2F7]">
                {paidCategoryBreakdown.map((item, idx) => (
                  <div key={item.category} className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 shrink-0 inline-block"
                        style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
                      />
                      <span className="text-[#334155] truncate">{item.category}</span>
                      <span className="text-[#94A3B8] shrink-0">({item.orders}x)</span>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#B91C1C] shrink-0">
                      {formatIDR(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-7 bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-xl font-semibold text-[#0F172A]">Transaksi Terbaru</h3>
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center p-0.5 bg-[#EEF2F7] border border-[#D9E1EC]">
                <button
                  type="button"
                  onClick={() => setRecentFilter('all')}
                  className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    recentFilter === 'all' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155]'
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setRecentFilter('paid')}
                  className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    recentFilter === 'paid' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155]'
                  }`}
                >
                  Berbayar ({orders.filter((o) => o.totalAmount > 0).length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => onChangeTab('orders')}
                className="text-xs font-semibold text-[#1D4ED8] hover:text-[#B91C1C] cursor-pointer whitespace-nowrap"
              >
                Kelola Semua
              </button>
            </div>
          </div>
          {recentOrders.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#64748B]">
              {recentFilter === 'paid'
                ? 'Belum ada transaksi berbayar tercatat.'
                : 'Belum ada transaksi tercatat.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 pr-4">Kode</th>
                    <th className="py-2.5 pr-4">Pelanggan</th>
                    <th className="py-2.5 pr-4">Produk</th>
                    <th className="py-2.5 pr-4 text-right">Total</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#F6F8FB]">
                      <td className="py-3 pr-4 font-mono text-xs text-[#334155] whitespace-nowrap">
                        {order.orderCode}
                      </td>
                      <td className="py-3 pr-4 text-[#0F172A] whitespace-nowrap">{order.customerName}</td>
                      <td className="py-3 pr-4 text-[#334155] max-w-[180px] truncate">{order.productTitle}</td>
                      <td
                        className={`py-3 pr-4 font-mono text-xs tabular-nums text-right font-medium whitespace-nowrap ${
                          order.totalAmount > 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#15803D]'
                        }`}
                      >
                        {formatIDR(order.totalAmount)}
                      </td>
                      <td className={`py-3 text-xs font-semibold text-right whitespace-nowrap ${ORDER_STATUS_COLORS[order.status]}`}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
