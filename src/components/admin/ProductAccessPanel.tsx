import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  MessageCircle,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Order, Product, ProductAccess, SiteSettings, UserProfile } from '../../types/cms';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  buildWhatsAppUrl,
  formatDateID,
  formatIDR,
  isSafeExternalHttpsUrl,
} from '../../lib/formatters';
import { SafeImage } from '../common/SafeImage';

interface ProductAccessPanelProps {
  orders: Order[];
  catalogProducts: Product[];
  productAccessMap: Record<string, ProductAccess>;
  freeProductAccessMap?: Record<string, ProductAccess>;
  users: UserProfile[];
  settings: SiteSettings;
  isAdmin: boolean;
  onUpdateOrderDelivery: (orderId: string, deliveryUrl: string, deliveryNote: string) => Promise<void>;
  onOpenCatalog: () => void;
  onOpenTools: () => void;
}

type AdminAccessFilter = 'all' | 'active' | 'missing';

export function ProductAccessPanel({
  orders,
  catalogProducts,
  productAccessMap,
  freeProductAccessMap = {},
  users,
  settings,
  isAdmin,
  onUpdateOrderDelivery,
  onOpenCatalog,
  onOpenTools,
}: ProductAccessPanelProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AdminAccessFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const productById = useMemo(() => {
    const map: Record<string, Product> = {};
    catalogProducts.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [catalogProducts]);

  const userPhoneByEmail = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach((u) => {
      if (u.email && u.phone) map[u.email.toLowerCase()] = u.phone;
    });
    return map;
  }, [users]);

  const unlockedOrders = useMemo(
    () => orders.filter((o) => o.status === 'paid' || o.status === 'completed'),
    [orders]
  );

  const paidUnlockedOrders = useMemo(
    () => unlockedOrders.filter((o) => o.totalAmount > 0),
    [unlockedOrders]
  );

  const freeProducts = useMemo(
    () => catalogProducts.filter((p) => p.status === 'published' && p.price === 0),
    [catalogProducts]
  );

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'pending'),
    [orders]
  );

  const hasValidDelivery = (order: Order) =>
    Boolean(order.deliveryUrl && order.deliveryUrl.startsWith('https://'));

  const handleCopyUrl = async (orderId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(orderId);
      window.setTimeout(() => setCopiedId((prev) => (prev === orderId ? null : prev)), 2500);
    } catch {
      // Clipboard optional
    }
  };

  // --- ADMIN VIEW: Manage & sync delivery links for all paid/completed customer orders ---
  const adminFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unlockedOrders.filter((o) => {
      const hasUrl = hasValidDelivery(o);
      const matchFilter =
        filter === 'all' || (filter === 'active' && hasUrl) || (filter === 'missing' && !hasUrl);
      const matchQ =
        !q ||
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.productTitle.toLowerCase().includes(q);
      return matchFilter && matchQ;
    });
  }, [filter, search, unlockedOrders]);

  const activeCount = useMemo(
    () => unlockedOrders.filter(hasValidDelivery).length,
    [unlockedOrders]
  );
  const missingCount = unlockedOrders.length - activeCount;

  const openEditModal = (order: Order) => {
    const defaultAccess = productAccessMap[order.productId];
    setEditingOrder(order);
    setDraftUrl(order.deliveryUrl || defaultAccess?.accessUrl || '');
    setDraftNote(order.deliveryNote || defaultAccess?.accessNote || '');
    setFormError('');
  };

  const handleQuickSync = async (order: Order) => {
    const access = productAccessMap[order.productId];
    if (!access?.accessUrl || !access.accessUrl.startsWith('https://')) return;
    setSyncingId(order.id);
    try {
      await onUpdateOrderDelivery(order.id, access.accessUrl, access.accessNote || '');
    } finally {
      setSyncingId(null);
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setFormError('');
    const cleanUrl = draftUrl.trim();
    if (cleanUrl && !isSafeExternalHttpsUrl(cleanUrl)) {
      setFormError('Tautan akses harus diawali dengan https:// atau dikosongkan untuk mencabut akses.');
      return;
    }
    setSaving(true);
    try {
      await onUpdateOrderDelivery(editingOrder.id, cleanUrl, draftNote.trim());
      setEditingOrder(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan akses produk.');
    } finally {
      setSaving(false);
    }
  };

  if (isAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
              Akses Produk Pelanggan
            </h2>
            <p className="text-sm text-[#64748B] mt-1">
              Kelola dan sinkronkan tautan unduh atau akses produk digital yang terbuka di dashboard setiap pelanggan yang sudah membayar.
            </p>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Pesanan Dibayar/Selesai</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">
              {unlockedOrders.length}
            </p>
          </div>
          <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Akses Aktif</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#15803D] mt-1">
              {activeCount}
            </p>
          </div>
          <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Belum Ada Tautan</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C] mt-1">
              {missingCount}
            </p>
          </div>
        </div>

        {/* Filter & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
            {(
              [
                { key: 'all', label: 'Semua Lunas', count: unlockedOrders.length },
                { key: 'active', label: 'Akses Aktif', count: activeCount },
                { key: 'missing', label: 'Belum Ada Tautan', count: missingCount },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === item.key
                    ? 'bg-[#0F2242] text-[#FACC15]'
                    : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                {item.label} <span className="font-mono tabular-nums opacity-80">({item.count})</span>
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pembeli, kode, produk..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
          {unlockedOrders.length === 0 ? (
            <div className="py-16 text-center space-y-2 px-6">
              <KeyRound className="w-7 h-7 text-[#94A3B8] mx-auto" />
              <p className="font-serif text-xl text-[#0F2242]">Belum ada transaksi Dibayar atau Selesai</p>
              <p className="text-sm text-[#64748B]">
                Ubah status pesanan menjadi Dibayar atau Selesai agar akses produk pelanggan bisa diatur di sini.
              </p>
            </div>
          ) : adminFiltered.length === 0 ? (
            <div className="py-14 text-center space-y-2 px-6">
              <p className="font-serif text-xl text-[#0F2242]">Tidak ada data yang cocok</p>
              <p className="text-sm text-[#64748B]">Ubah filter atau kata kunci pencarian.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                  <th className="py-3 px-4">Pelanggan</th>
                  <th className="py-3 px-4">Produk &amp; Kode</th>
                  <th className="py-3 px-4">Status Akses</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {adminFiltered.map((order) => {
                  const hasUrl = hasValidDelivery(order);
                  const cmsAccess = productAccessMap[order.productId];
                  const canQuickSync = Boolean(
                    cmsAccess?.accessUrl &&
                      cmsAccess.accessUrl.startsWith('https://') &&
                      cmsAccess.accessUrl !== order.deliveryUrl
                  );
                  const buyerPhone =
                    order.customerPhone || userPhoneByEmail[order.customerEmail.toLowerCase()] || '';
                  const waUrl = hasUrl
                    ? buildWhatsAppUrl(
                        buyerPhone,
                        [
                          `Halo ${order.customerName}, akses produk digital Anda di Radena Digital sudah aktif!`,
                          `Kode: ${order.orderCode}`,
                          `Produk: ${order.productTitle}`,
                          '',
                          `Tautan Akses: ${order.deliveryUrl}`,
                          order.deliveryNote ? `Catatan: ${order.deliveryNote}` : '',
                        ]
                          .filter(Boolean)
                          .join('\n')
                      )
                    : null;

                  return (
                    <tr key={order.id} className="hover:bg-[#F6F8FB]">
                      <td className="py-3 px-4 align-top">
                        <p className="font-medium text-[#0F172A] whitespace-nowrap">{order.customerName}</p>
                        <p className="text-xs font-mono text-[#64748B]">{order.customerEmail}</p>
                        {buyerPhone && <p className="text-[11px] font-mono text-[#15803D]">{buyerPhone}</p>}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <p className="text-[#0F172A] font-medium max-w-[220px] truncate">{order.productTitle}</p>
                        <p className="text-xs font-mono text-[#64748B]">
                          {order.orderCode} ·{' '}
                          <span className={ORDER_STATUS_COLORS[order.status]}>
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top max-w-[280px]">
                        {hasUrl ? (
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-[#15803D]">Akses Aktif</p>
                            <a
                              href={order.deliveryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-mono text-[#1D4ED8] hover:underline truncate block max-w-[260px]"
                            >
                              {order.deliveryUrl}
                            </a>
                            {order.deliveryNote && (
                              <p className="text-[11px] text-[#64748B] line-clamp-1">{order.deliveryNote}</p>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs font-semibold text-[#B91C1C]">
                            Belum ada tautan{cmsAccess?.accessUrl ? ' (siap disinkronkan)' : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-1">
                          {canQuickSync && (
                            <button
                              type="button"
                              disabled={syncingId === order.id}
                              onClick={() => void handleQuickSync(order)}
                              title="Sinkronkan tautan default dari CMS Produk"
                              aria-label={`Sinkronkan akses ${order.orderCode}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#1D4ED8] hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <RefreshCw className={`w-3 h-3 ${syncingId === order.id ? 'animate-spin' : ''}`} />
                              Sinkronkan
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(order)}
                            title="Atur / edit tautan akses khusus pesanan"
                            aria-label={`Atur akses ${order.orderCode}`}
                            className="p-1.5 text-[#0F2242] hover:bg-[#EEF2F7] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Kirim akses via WhatsApp"
                              aria-label={`Kirim akses WA ${order.customerName}`}
                              className="p-1.5 text-[#15803D] hover:bg-[#DCFCE7]"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Edit Custom Access Modal */}
        {editingOrder && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-lg shadow-2xl">
              <div className="triad-rule w-full" aria-hidden="true" />
              <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30">
                <div>
                  <p className="text-[11px] font-semibold text-[#FACC15]">{editingOrder.orderCode}</p>
                  <h3 className="font-serif text-xl font-semibold">Atur Akses Produk Pelanggan</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveModal} className="p-6 space-y-4">
                <div className="bg-white border border-[#D9E1EC] p-3.5 text-xs space-y-0.5">
                  <p className="font-semibold text-[#0F172A]">{editingOrder.productTitle}</p>
                  <p className="text-[#64748B]">
                    Pembeli: {editingOrder.customerName} · {editingOrder.customerEmail}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="delivery-url-input" className="text-xs font-medium text-[#334155]">
                      Tautan Akses / Unduh (https://)
                    </label>
                    {productAccessMap[editingOrder.productId]?.accessUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const cms = productAccessMap[editingOrder.productId];
                          setDraftUrl(cms.accessUrl || '');
                          setDraftNote(cms.accessNote || '');
                        }}
                        className="text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Pakai Tautan Default CMS
                      </button>
                    )}
                  </div>
                  <input
                    id="delivery-url-input"
                    type="url"
                    maxLength={500}
                    value={draftUrl}
                    onChange={(e) => setDraftUrl(e.target.value)}
                    placeholder="https://drive.google.com/... atau https://mesindigital.web.id/..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Kosongkan kolom ini jika ingin mencabut tautan akses sementara dari pelanggan.
                  </p>
                </div>

                <div>
                  <label htmlFor="delivery-note-input" className="block text-xs font-medium text-[#334155] mb-1">
                    Catatan / Panduan Akses (Opsional)
                  </label>
                  <textarea
                    id="delivery-note-input"
                    rows={3}
                    maxLength={300}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Contoh: Gunakan email Gmail yang terdaftar untuk membuka folder materi..."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                {formError && (
                  <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">
                    {formError}
                  </p>
                )}

                <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#D9E1EC]">
                  <button
                    type="button"
                    onClick={() => setEditingOrder(null)}
                    className="px-4 py-2 text-xs border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Akses'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- CUSTOMER / MEMBER VIEW: Free (Rp 0) member library + Paid unlocked digital products ---
  const paidReadyCount = paidUnlockedOrders.filter(hasValidDelivery).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Akses Produk Digital Saya
          </h2>
          <p className="text-sm text-[#64748B] mt-1">
            Produk gratis (Rp 0) terbuka otomatis untuk member terdaftar. Produk &amp; file berbayar hanya terbuka setelah pembayaran dikonfirmasi admin.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCatalog}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          Jelajahi Produk Lain
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Produk Gratis (Rp 0)</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#15803D] mt-1">
            {freeProducts.length}
          </p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Berbayar Siap Dibuka</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8] mt-1">
            {paidReadyCount}
          </p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Menunggu Bayar</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C] mt-1">
            {pendingOrders.length}
          </p>
        </div>
      </div>

      {/* Free Member Products (Rp 0) */}
      {freeProducts.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#D9E1EC] pb-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0F2242]">
                Produk Gratis Member (Rp 0)
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Terbuka otomatis khusus pendaftar akun gratis Radena Digital.
              </p>
            </div>
            <span className="px-2.5 py-1 text-[11px] font-bold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
              {freeProducts.length} Tersedia Gratis
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {freeProducts.map((product) => {
              const freeAccess = freeProductAccessMap[product.id];
              const freeUrl = freeAccess?.accessUrl || '';
              const hasFreeUrl = Boolean(freeUrl && freeUrl.startsWith('https://'));
              const copyKey = `free-${product.id}`;
              const requestFreeWa = buildWhatsAppUrl(
                settings.whatsappNumber,
                `Halo Admin Radena Digital, saya member terdaftar ingin meminta tautan akses produk gratis (Rp 0):\n\nProduk: ${product.title}`
              );

              return (
                <article
                  key={product.id}
                  className="bg-white border border-[#BBF7D0] flex flex-col overflow-hidden"
                >
                  <div className="flex gap-4 p-5 border-b border-[#DCFCE7]">
                    <div className="w-24 h-20 shrink-0 bg-[#0F2242] overflow-hidden">
                      <SafeImage
                        src={product.imageUrl || ''}
                        alt={product.title}
                        fallbackTitle={product.title}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-[#1D4ED8]">{product.category}</span>
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#15803D] text-white">
                          Gratis Member
                        </span>
                      </div>
                      <h4 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug line-clamp-2">
                        {product.title}
                      </h4>
                      <div className="flex items-baseline gap-2 text-xs font-mono tabular-nums">
                        <span className="font-semibold text-[#15803D]">{formatIDR(0)}</span>
                        {product.comparePrice && product.comparePrice > 0 && (
                          <span className="text-[#64748B] line-through">
                            {formatIDR(product.comparePrice)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4 bg-[#F0FDF4]/50">
                    {hasFreeUrl ? (
                      <>
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-[#15803D]">
                            Akses Gratis Siap Digunakan
                          </p>
                          {freeAccess?.accessNote ? (
                            <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line">
                              {freeAccess.accessNote}
                            </p>
                          ) : (
                            <p className="text-xs text-[#475569] leading-relaxed">
                              {product.shortDesc}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <a
                            href={freeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Buka / Gunakan Tool
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopyUrl(copyKey, freeUrl)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
                          >
                            {copiedId === copyKey ? (
                              <Check className="w-3.5 h-3.5 text-[#15803D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedId === copyKey ? 'Tersalin' : 'Salin Link'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-[#713F12] bg-[#FEFCE8] border border-[#FDE047] p-3 leading-relaxed">
                          Tautan akses untuk produk gratis ini sedang disiapkan oleh admin.
                        </p>
                        {requestFreeWa && (
                          <a
                            href={requestFreeWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Minta Link Gratis via WA Admin
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Paid Unlocked Products Library Grid */}
      <div className="space-y-4">
        <div className="border-b border-[#D9E1EC] pb-3">
          <h3 className="font-serif text-xl font-semibold text-[#0F2242]">
            Akses Produk Berbayar Saya
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Hanya terbuka untuk produk berbayar yang sudah berstatus Dibayar atau Selesai.
          </p>
        </div>

        {paidUnlockedOrders.length === 0 ? (
          <div className="bg-white border border-[#D9E1EC] py-14 px-6 text-center space-y-3">
            <KeyRound className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="font-serif text-xl text-[#0F2242]">
              Belum ada akses produk berbayar yang terbuka
            </p>
            <p className="text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
              File, produk, dan kelas berbayar tetap terkunci untuk akun gratis. Beli minimal 1 produk berbayar untuk membuka aksesnya secara otomatis setelah diverifikasi admin.
            </p>
            <button
              type="button"
              onClick={onOpenCatalog}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
            >
              Lihat Katalog Produk
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {paidUnlockedOrders.map((order) => {
              const product = productById[order.productId];
              const hasUrl = hasValidDelivery(order);
              const requestAccessWa = buildWhatsAppUrl(
                settings.whatsappNumber,
                `Halo Admin Radena Digital, pesanan saya sudah ${ORDER_STATUS_LABELS[order.status]} namun tautan akses belum muncul.\n\nKode: ${order.orderCode}\nProduk: ${order.productTitle}\nNama: ${order.customerName}`
              );

              return (
                <article
                  key={order.id}
                  className="bg-white border border-[#D9E1EC] flex flex-col overflow-hidden"
                >
                  <div className="flex gap-4 p-5 border-b border-[#EEF2F7]">
                    <div className="w-24 h-20 shrink-0 bg-[#0F2242] overflow-hidden">
                      <SafeImage
                        src={product?.imageUrl || ''}
                        alt={order.productTitle}
                        fallbackTitle={order.productTitle}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-medium text-[#1D4ED8]">{order.category}</p>
                      <h4 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug line-clamp-2">
                        {order.productTitle}
                      </h4>
                      <p className="text-[11px] font-mono text-[#64748B]">
                        {order.orderCode} · {formatDateID(order.createdAt)} ·{' '}
                        <span className={`font-semibold ${ORDER_STATUS_COLORS[order.status]}`}>
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4 bg-[#F6F8FB]">
                    {hasUrl ? (
                      <>
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-[#15803D]">Akses Digital Aktif</p>
                          {order.deliveryNote && (
                            <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line">
                              {order.deliveryNote}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <a
                            href={order.deliveryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Buka / Unduh Produk
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopyUrl(order.id, order.deliveryUrl!)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
                          >
                            {copiedId === order.id ? (
                              <Check className="w-3.5 h-3.5 text-[#15803D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedId === order.id ? 'Tersalin' : 'Salin Link'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-[#713F12] bg-[#FEFCE8] border border-[#FDE047] p-3 leading-relaxed">
                          Pembayaran Anda sudah terkonfirmasi, namun tautan akses sedang disiapkan oleh admin.
                        </p>
                        {requestAccessWa && (
                          <a
                            href={requestAccessWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Minta Akses via WhatsApp Admin
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Unlocked Bonus: Pustaka Prompt AI Premium (STRICTLY paid customers only) */}
      {paidUnlockedOrders.length > 0 && (
        <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
          <div className="triad-rule w-full" aria-hidden="true" />
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Bonus Pelanggan Aktif</span>
              </div>
              <p className="font-serif text-xl font-semibold">Pustaka Prompt AI Premium Terbuka</p>
              <p className="text-xs text-[#CBD5E1]">
                Gunakan seluruh framework prompt premium untuk landing page, kampanye peluncuran, dan audit kompetitor di halaman Tools.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTools}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              Buka Pustaka Prompt
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Pending Payment Reminder */}
      {pendingOrders.length > 0 && (
        <div className="bg-white border border-[#D9E1EC] p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F2242]">
            Menunggu Verifikasi Pembayaran ({pendingOrders.length})
          </h3>
          <div className="divide-y divide-[#EEF2F7]">
            {pendingOrders.map((order) => {
              const waConfirm = buildWhatsAppUrl(
                settings.whatsappNumber,
                `Halo Admin Radena Digital, saya ingin konfirmasi pembayaran untuk pesanan:\n\nKode: ${order.orderCode}\nProduk: ${order.productTitle}\nNama: ${order.customerName}`
              );
              return (
                <div key={order.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">{order.productTitle}</p>
                    <p className="text-xs font-mono text-[#64748B]">{order.orderCode} · Menunggu Konfirmasi</p>
                  </div>
                  {waConfirm && (
                    <a
                      href={waConfirm}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors self-start sm:self-auto whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Konfirmasi via WA
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
