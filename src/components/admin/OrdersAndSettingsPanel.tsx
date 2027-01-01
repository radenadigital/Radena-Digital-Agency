import { useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  GraduationCap,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import type {
  Order,
  OrderStatus,
  PaymentProofDoc,
  PaymentProofUpload,
  Product,
  ProductAccess,
  PromoBarTarget,
  SiteSettings,
  UserProfile,
} from '../../types/cms';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  buildWhatsAppUrl,
  formatIDR,
  normalizeWhatsAppNumber,
} from '../../lib/formatters';
import { compressPaymentProofImage, formatFileSize } from '../../lib/paymentProof';
import { ReceiptModal } from './ReceiptModal';
import {
  DEFAULT_PAYMENT_INFO_TEXT,
  PaymentInstructionsCard,
} from '../common/PaymentInstructionsCard';
import {
  FOLLOW_UP_TEMPLATE_LABELS,
  buildFollowUpMessage,
  recordFollowUpSent,
  type FollowUpTemplateKey,
} from '../../lib/whatsappFollowUp';

interface OrdersPanelProps {
  orders: Order[];
  products: Product[];
  productAccessMap: Record<string, ProductAccess>;
  users: UserProfile[];
  settings: SiteSettings;
  isAdmin: boolean;
  hasCourseAccess?: boolean;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onConfirmPayment?: (
    orderId: string,
    paymentNote: string,
    proof?: PaymentProofUpload | null,
    removeExistingProof?: boolean
  ) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onOpenCourseAccess?: () => void;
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
}

export function OrdersPanel({
  orders,
  products,
  productAccessMap,
  users,
  settings,
  isAdmin,
  hasCourseAccess = false,
  onUpdateStatus,
  onConfirmPayment,
  onDeleteOrder,
  onOpenCourseAccess,
  onCreateManualOrder,
}: OrdersPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOrder, setConfirmOrder] = useState<Order | null>(null);
  const [paymentNoteInput, setPaymentNoteInput] = useState('');
  const [proofUpload, setProofUpload] = useState<PaymentProofUpload | null>(null);
  const [existingProofPreview, setExistingProofPreview] = useState<PaymentProofDoc | null>(null);
  const [existingProofLoading, setExistingProofLoading] = useState(false);
  const [removeExistingProof, setRemoveExistingProof] = useState(false);
  const [proofCompressing, setProofCompressing] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const proofInputRef = useRef<HTMLInputElement | null>(null);
  const [viewingProofOrder, setViewingProofOrder] = useState<Order | null>(null);
  const [viewingProofDoc, setViewingProofDoc] = useState<PaymentProofDoc | null>(null);
  const [viewingProofLoading, setViewingProofLoading] = useState(false);
  const [viewingProofError, setViewingProofError] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id || 'manual');
  const [productTitle, setProductTitle] = useState(products[0]?.title || 'Finansia: E-Book Keuangan Gen Z');
  const [category, setCategory] = useState(products[0]?.category || 'E-Book Interaktif');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(products[0]?.price || 149000);
  const [monthKey, setMonthKey] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [status, setStatus] = useState<OrderStatus>('completed');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [followUpOrder, setFollowUpOrder] = useState<Order | null>(null);
  const [followUpTemplate, setFollowUpTemplate] = useState<FollowUpTemplateKey>('reminder');
  const [followUpPhone, setFollowUpPhone] = useState('');
  const [followUpMessage, setFollowUpMessage] = useState('');
  const [followUpCopied, setFollowUpCopied] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const userPhoneByEmail = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach((u) => {
      if (u.email && u.phone) {
        map[u.email.toLowerCase()] = u.phone;
      }
    });
    return map;
  }, [users]);

  const statusCounts = useMemo(() => {
    const counts = { all: orders.length, pending: 0, paid: 0, completed: 0, cancelled: 0 };
    orders.forEach((o) => {
      if (o.status in counts) counts[o.status] += 1;
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = statusFilter === 'all' || o.status === statusFilter;
      const matchQuery =
        !q ||
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.productTitle.toLowerCase().includes(q) ||
        (o.couponCode || '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [orders, search, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, pageSize]);

  const effectivePageSize = pageSize === 0 ? Math.max(1, filteredOrders.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * effectivePageSize;
  const paginatedOrders = useMemo(
    () => filteredOrders.slice(startIndex, startIndex + effectivePageSize),
    [filteredOrders, startIndex, effectivePageSize]
  );

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    const windowStart = Math.max(2, safePage - 1);
    const windowEnd = Math.min(totalPages - 1, safePage + 1);
    if (windowStart > 2) pages.push('ellipsis');
    for (let i = windowStart; i <= windowEnd; i += 1) {
      pages.push(i);
    }
    if (windowEnd < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  const handleSelectProduct = (prodId: string) => {
    setSelectedProdId(prodId);
    const found = products.find((p) => p.id === prodId);
    if (found) {
      setProductTitle(found.title);
      setCategory(found.category);
      setUnitPrice(found.price);
    }
  };

  const handleCopyAccess = async (order: Order, access: ProductAccess) => {
    const msg = [
      `Halo ${order.customerName}, terima kasih telah memesan di Radena Digital!`,
      `Kode Pesanan: ${order.orderCode}`,
      `Produk: ${order.productTitle}`,
      '',
      `Tautan Akses / Unduh: ${access.accessUrl}`,
      access.accessNote ? `Catatan: ${access.accessNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedOrderId(order.id);
      window.setTimeout(() => setCopiedOrderId((prev) => (prev === order.id ? null : prev)), 2500);
    } catch {
      // Clipboard optional
    }
  };

  const openFollowUpModal = (order: Order) => {
    const phone =
      order.customerPhone || userPhoneByEmail[order.customerEmail.toLowerCase()] || '';
    const defaultTpl: FollowUpTemplateKey =
      order.status === 'paid' || order.status === 'completed' ? 'delivery' : 'reminder';
    const access = productAccessMap[order.productId];
    setFollowUpOrder(order);
    setFollowUpPhone(phone);
    setFollowUpTemplate(defaultTpl);
    setFollowUpMessage(buildFollowUpMessage(order, defaultTpl, access, settings));
    setFollowUpCopied(false);
  };

  const handleSelectFollowUpTemplate = (tpl: FollowUpTemplateKey) => {
    if (!followUpOrder) return;
    setFollowUpTemplate(tpl);
    setFollowUpCopied(false);
    setFollowUpMessage(
      buildFollowUpMessage(followUpOrder, tpl, productAccessMap[followUpOrder.productId], settings)
    );
  };

  const handleCopyFollowUpMessage = async () => {
    try {
      await navigator.clipboard.writeText(followUpMessage);
      setFollowUpCopied(true);
      window.setTimeout(() => setFollowUpCopied(false), 2200);
    } catch {
      // Clipboard optional
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (customerName.trim().length < 2 || !customerEmail.includes('@')) {
      setErrorMsg('Lengkapi nama dan email pelanggan yang valid.');
      return;
    }
    setSaving(true);
    try {
      await onCreateManualOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        productId: selectedProdId || 'manual',
        productTitle: productTitle.trim(),
        category: category.trim(),
        quantity: Math.max(1, quantity),
        unitPrice: Math.max(0, unitPrice),
        monthKey,
        status,
      });
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setQuantity(1);
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat pesanan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            {isAdmin ? 'Daftar Transaksi & Pesanan' : 'Riwayat Pesanan Saya'}
          </h2>
          <p className="text-sm text-[#64748B] mt-1">
            {isAdmin
              ? 'Perbarui status pembayaran, cek konfirmasi transfer pelanggan, atau catat transaksi baru.'
              : 'Pantau status pesanan Anda dan kirim konfirmasi pembayaran agar Admin segera membuka akses produk & seluruh Kelas.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          {!isAdmin && hasCourseAccess && onOpenCourseAccess && (
            <button
              type="button"
              onClick={onOpenCourseAccess}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#1D4ED8] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              Buka Akses Kelas
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Penjualan
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
          {(
            [
              { key: 'all', label: 'Semua', count: statusCounts.all },
              { key: 'pending', label: 'Menunggu', count: statusCounts.pending },
              { key: 'paid', label: 'Dibayar', count: statusCounts.paid },
              { key: 'completed', label: 'Selesai', count: statusCounts.completed },
              { key: 'cancelled', label: 'Dibatalkan', count: statusCounts.cancelled },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === item.key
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
            placeholder="Cari kode, nama, produk, kupon..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
        {orders.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-6">
            <p className="font-serif text-xl text-[#0F2242]">Belum ada pesanan</p>
            <p className="text-sm text-[#64748B]">Pesanan dari katalog produk maupun pencatatan manual akan tampil di sini.</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-6">
            <p className="font-serif text-xl text-[#0F2242]">Tidak ada pesanan yang cocok</p>
            <p className="text-sm text-[#64748B]">Ubah kata kunci pencarian atau pilih filter status lain.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Produk</th>
                <th className="py-3 px-4">Periode</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {paginatedOrders.map((order) => {
                const access = productAccessMap[order.productId];
                const buyerPhone =
                  order.customerPhone || userPhoneByEmail[order.customerEmail.toLowerCase()] || '';

                return (
                  <tr key={order.id} className="hover:bg-[#F6F8FB]">
                    <td className="py-3 px-4 font-mono text-xs text-[#334155] whitespace-nowrap">{order.orderCode}</td>
                    <td className="py-3 px-4">
                      <p className="text-[#0F172A] font-medium whitespace-nowrap">{order.customerName}</p>
                      <p className="text-xs font-mono text-[#64748B]">{order.customerEmail}</p>
                      {buyerPhone && <p className="text-[11px] font-mono text-[#15803D]">{buyerPhone}</p>}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#0F172A] max-w-[200px] truncate">{order.productTitle}</p>
                      <p className="text-xs text-[#64748B]">
                        {order.category} · {order.quantity}x
                      </p>
                      {(order.paymentNote || order.hasPaymentProof) && (
                        <div className="mt-1.5 bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-1.5 text-[11px] text-[#1E3A8A] max-w-[240px] space-y-1">
                          {order.paymentNote && (
                            <p className="break-words">
                              <span className="font-semibold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-[#15803D]" />
                                Konfirmasi Bayar:
                              </span>{' '}
                              {order.paymentNote}
                            </p>
                          )}
                          {order.hasPaymentProof && (
                            <button
                              type="button"
                              onClick={async () => {
                                setViewingProofOrder(order);
                                setViewingProofDoc(null);
                                setViewingProofError('');
                                setViewingProofLoading(true);
                                try {
                                  const snap = await getDoc(doc(db, 'paymentProofs', order.id));
                                  if (snap.exists()) {
                                    setViewingProofDoc(snap.data() as PaymentProofDoc);
                                  } else {
                                    setViewingProofError('File bukti transfer tidak ditemukan.');
                                  }
                                } catch (err) {
                                  setViewingProofError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Gagal memuat bukti transfer.'
                                  );
                                } finally {
                                  setViewingProofLoading(false);
                                }
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1D4ED8] bg-white border border-[#93C5FD] px-2 py-0.5 hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                            >
                              <ImageIcon className="w-3 h-3" />
                              Lihat Bukti Transfer
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#64748B] whitespace-nowrap">{order.monthKey}</td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-right whitespace-nowrap">
                      <p className="text-[#B91C1C] font-medium">{formatIDR(order.totalAmount)}</p>
                      {order.discountAmount && order.discountAmount > 0 ? (
                        <p className="text-[11px] text-[#15803D]">
                          -{formatIDR(order.discountAmount)}
                          {order.couponCode ? ` · ${order.couponCode}` : ''}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {isAdmin ? (
                        <select
                          aria-label={`Status ${order.orderCode}`}
                          value={order.status}
                          onChange={(e) => void onUpdateStatus(order.id, e.target.value as OrderStatus)}
                          className={`text-xs font-semibold bg-white border border-[#CBD5E1] px-2 py-1 focus:border-[#2563EB] focus:outline-none ${ORDER_STATUS_COLORS[order.status]}`}
                        >
                          <option value="pending">Menunggu</option>
                          <option value="paid">Dibayar</option>
                          <option value="completed">Selesai</option>
                          <option value="cancelled">Dibatalkan</option>
                        </select>
                      ) : (
                        <span className={`text-xs font-semibold ${ORDER_STATUS_COLORS[order.status]}`}>
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isAdmin ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            title="Cetak / Unduh PDF nota transaksi"
                            aria-label={`Cetak nota ${order.orderCode}`}
                            className="p-1.5 text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openFollowUpModal(order)}
                            title={
                              order.status === 'pending'
                                ? 'Template follow-up pembayaran via WhatsApp'
                                : access?.accessUrl
                                ? 'Kirim akses / pesan WhatsApp'
                                : 'Template pesan WhatsApp'
                            }
                            aria-label={`Follow-up WhatsApp ${order.customerName}`}
                            className={`p-1.5 transition-colors cursor-pointer ${
                              order.status === 'pending'
                                ? 'text-[#A16207] bg-[#FEFCE8] hover:bg-[#FEF08A]'
                                : 'text-[#15803D] hover:bg-[#DCFCE7]'
                            }`}
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                          {access?.accessUrl && (
                            <button
                              type="button"
                              onClick={() => void handleCopyAccess(order, access)}
                              title="Salin pesan & tautan akses produk"
                              aria-label={`Salin akses ${order.orderCode}`}
                              className="p-1.5 text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                            >
                              {copiedOrderId === order.id ? (
                                <Check className="w-4 h-4 text-[#15803D]" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void onDeleteOrder(order.id)}
                            aria-label={`Hapus pesanan ${order.orderCode}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          {order.status === 'pending' && onConfirmPayment && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmOrder(order);
                                setPaymentNoteInput(order.paymentNote || '');
                                setProofUpload(null);
                                setExistingProofPreview(null);
                                setRemoveExistingProof(false);
                                setPaymentError('');
                                if (order.hasPaymentProof) {
                                  setExistingProofLoading(true);
                                  void getDoc(doc(db, 'paymentProofs', order.id))
                                    .then((snap) => {
                                      if (snap.exists()) {
                                        setExistingProofPreview(snap.data() as PaymentProofDoc);
                                      }
                                    })
                                    .catch(() => {})
                                    .finally(() => setExistingProofLoading(false));
                                } else {
                                  setExistingProofLoading(false);
                                }
                              }}
                              className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                order.paymentNote || order.hasPaymentProof
                                  ? 'border border-[#15803D] text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7]'
                                  : 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                              }`}
                            >
                              {order.paymentNote || order.hasPaymentProof
                                ? 'Ubah Bukti Bayar'
                                : 'Konfirmasi Sudah Bayar'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            title="Lihat nota pesanan"
                            aria-label={`Lihat nota ${order.orderCode}`}
                            className="p-1.5 text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Bar */}
      {filteredOrders.length > 0 && (
        <div className="bg-white border border-[#D9E1EC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
            <span className="tabular-nums">
              Menampilkan{' '}
              <strong className="font-mono text-[#0F172A]">{startIndex + 1}</strong>
              –
              <strong className="font-mono text-[#0F172A]">
                {Math.min(startIndex + effectivePageSize, filteredOrders.length)}
              </strong>{' '}
              dari <strong className="font-mono text-[#0F172A]">{filteredOrders.length}</strong> pesanan
            </span>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
              <span>Per halaman:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                aria-label="Jumlah pesanan per halaman"
                className="px-2 py-1 text-xs font-mono bg-[#F6F8FB] border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={0}>Semua</option>
              </select>
            </label>
          </div>

          {totalPages > 1 && (
            <nav className="inline-flex items-center gap-1 self-start sm:self-auto" aria-label="Navigasi halaman pesanan">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                aria-label="Halaman sebelumnya"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sebelumnya</span>
              </button>

              {visiblePageNumbers.map((item, i) =>
                item === 'ellipsis' ? (
                  <span key={`ellipsis-${i}`} className="px-2 text-xs text-[#94A3B8] select-none">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    aria-current={item === safePage ? 'page' : undefined}
                    className={`min-w-[32px] h-[30px] px-2 text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                      item === safePage
                        ? 'bg-[#0F2242] border-[#0F2242] text-[#FACC15]'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A]'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                aria-label="Halaman berikutnya"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <span className="hidden sm:inline">Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </nav>
          )}
        </div>
      )}

      <ReceiptModal
        order={receiptOrder}
        buyerPhone={
          receiptOrder
            ? receiptOrder.customerPhone || userPhoneByEmail[receiptOrder.customerEmail.toLowerCase()] || ''
            : ''
        }
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />

      {followUpOrder && (() => {
        const followUpWaUrl = buildWhatsAppUrl(followUpPhone.trim(), followUpMessage);
        return (
          <div
            className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px] overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`Follow-up WhatsApp ${followUpOrder.orderCode}`}
            onClick={() => setFollowUpOrder(null)}
          >
            <div
              className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-xl my-auto shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="triad-rule w-full" aria-hidden="true" />
              <div className="px-5 sm:px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-3 border-b border-[#2563EB]/30">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className="text-[#FACC15]">{followUpOrder.orderCode}</span>
                    <span className="px-1.5 py-0.5 bg-white/10 text-white font-sans font-semibold">
                      {ORDER_STATUS_LABELS[followUpOrder.status]}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg sm:text-xl font-semibold truncate mt-0.5">
                    Template Follow-up WhatsApp
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFollowUpOrder(null)}
                  aria-label="Tutup template WhatsApp"
                  className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                <div className="bg-white border border-[#D9E1EC] p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] truncate">
                      {followUpOrder.customerName}
                    </p>
                    <p className="text-[#64748B] truncate">{followUpOrder.productTitle}</p>
                  </div>
                  <p className="font-mono font-semibold text-[#B91C1C] shrink-0 tabular-nums">
                    {formatIDR(followUpOrder.totalAmount)}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#0F2242]">Pilih Template Pesan</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {FOLLOW_UP_TEMPLATE_LABELS.map((tpl) => {
                      const active = followUpTemplate === tpl.key;
                      return (
                        <button
                          key={tpl.key}
                          type="button"
                          onClick={() => handleSelectFollowUpTemplate(tpl.key)}
                          className={`p-2 text-left border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                              : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                          }`}
                        >
                          <p className="text-[11px] font-semibold leading-tight">{tpl.label}</p>
                          <p
                            className={`text-[10px] mt-0.5 leading-tight ${
                              active ? 'text-[#E2E8F0]' : 'text-[#64748B]'
                            }`}
                          >
                            {tpl.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="followup-wa-phone"
                    className="block text-xs font-semibold text-[#0F2242] mb-1"
                  >
                    Nomor WhatsApp Pembeli
                  </label>
                  <input
                    id="followup-wa-phone"
                    type="tel"
                    value={followUpPhone}
                    onChange={(e) => setFollowUpPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                  {!followUpWaUrl && (
                    <p className="text-[11px] text-[#A16207] mt-1">
                      Nomor belum tersedia/valid — isi nomor WhatsApp pembeli atau cukup klik &ldquo;Salin Pesan&rdquo;.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="followup-wa-message"
                    className="block text-xs font-semibold text-[#0F2242] mb-1"
                  >
                    Isi Pesan (bisa diedit sebelum dikirim)
                  </label>
                  <textarea
                    id="followup-wa-message"
                    rows={8}
                    value={followUpMessage}
                    onChange={(e) => {
                      setFollowUpMessage(e.target.value);
                      setFollowUpCopied(false);
                    }}
                    className="w-full px-3 py-2.5 text-xs leading-relaxed bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#D9E1EC]">
                  <button
                    type="button"
                    onClick={() => void handleCopyFollowUpMessage()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    {followUpCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        <span className="text-[#15803D]">Pesan Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Pesan</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFollowUpOrder(null)}
                      className="px-3.5 py-2 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                    >
                      Tutup
                    </button>
                    {followUpWaUrl ? (
                      <a
                        href={followUpWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => recordFollowUpSent(followUpOrder.id, followUpTemplate)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Kirim via WhatsApp
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#94A3B8] text-white opacity-70 cursor-not-allowed">
                        <MessageCircle className="w-3.5 h-3.5" />
                        Kirim via WhatsApp
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {confirmOrder && onConfirmPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Pembayaran"
        >
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-lg max-h-[92vh] flex flex-col shadow-2xl">
            <div className="triad-rule w-full shrink-0" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30 shrink-0">
              <div>
                <p className="text-[11px] font-mono text-[#FACC15]">{confirmOrder.orderCode}</p>
                <h3 className="font-serif text-lg font-semibold">Konfirmasi Sudah Bayar</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOrder(null)}
                aria-label="Tutup form konfirmasi pembayaran"
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPaymentError('');
                const cleanNote = paymentNoteInput.trim().slice(0, 400);
                if (cleanNote.length < 5) {
                  setPaymentError('Tuliskan minimal 5 karakter (contoh: nama pengirim, bank/e-wallet, atau nomor referensi).');
                  return;
                }
                setPaymentSaving(true);
                try {
                  await onConfirmPayment(
                    confirmOrder.id,
                    cleanNote,
                    proofUpload,
                    removeExistingProof && !proofUpload
                  );
                  setConfirmOrder(null);
                  setProofUpload(null);
                  setExistingProofPreview(null);
                  setRemoveExistingProof(false);
                } catch (err) {
                  setPaymentError(err instanceof Error ? err.message : 'Gagal mengirim konfirmasi pembayaran.');
                } finally {
                  setPaymentSaving(false);
                }
              }}
              className="p-5 sm:p-6 space-y-4 overflow-y-auto"
            >
              <div className="bg-white border border-[#D9E1EC] p-3 text-xs space-y-1">
                <p className="font-medium text-[#0F172A]">{confirmOrder.productTitle}</p>
                <p className="font-mono font-semibold text-[#B91C1C]">
                  Total: {formatIDR(confirmOrder.totalAmount)}
                </p>
              </div>

              <PaymentInstructionsCard
                compact
                title="Rekening, e-Wallet & QRIS Resmi"
                paymentNote={settings.paymentInfo}
                whatsappUrl={buildWhatsAppUrl(
                  settings.whatsappNumber,
                  [
                    'Halo Admin Radena Digital, saya konfirmasi pembayaran untuk aktivasi produk:',
                    `Kode Pesanan: ${confirmOrder.orderCode}`,
                    `Produk: ${confirmOrder.productTitle}`,
                    `Total: ${formatIDR(confirmOrder.totalAmount)}`,
                    paymentNoteInput.trim() ? `Catatan Bayar: ${paymentNoteInput.trim()}` : '',
                    proofUpload ? `Bukti Transfer: ${proofUpload.fileName} (sudah diunggah di web)` : '',
                    '',
                    'Mohon cek & aktivasi produk saya. Terima kasih!',
                  ]
                    .filter(Boolean)
                    .join('\n')
                )}
                whatsappLabel="Konfirmasi via WA untuk Aktivasi"
              />

              <div>
                <label
                  htmlFor="payment-note-input"
                  className="block text-xs font-medium text-[#334155] mb-1.5"
                >
                  Catatan Bukti Transfer (Pengirim, Bank/E-Wallet, No. Ref)
                </label>
                <textarea
                  id="payment-note-input"
                  rows={3}
                  required
                  maxLength={400}
                  value={paymentNoteInput}
                  onChange={(e) => setPaymentNoteInput(e.target.value)}
                  placeholder="Contoh: BCA a.n. Budi Santoso, transfer Rp 49.000 jam 14:20, ref 882193"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              {/* Upload Bukti Transfer */}
              <div className="space-y-2">
                <label
                  htmlFor="payment-proof-input"
                  className="block text-xs font-medium text-[#334155]"
                >
                  Upload Bukti Transfer{' '}
                  <span className="text-[#64748B] font-normal">(JPG/PNG/WebP · dikompres otomatis)</span>
                </label>
                <input
                  ref={proofInputRef}
                  id="payment-proof-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setPaymentError('');
                    setProofCompressing(true);
                    try {
                      const compressed = await compressPaymentProofImage(file);
                      setProofUpload(compressed);
                      setRemoveExistingProof(false);
                    } catch (err) {
                      setPaymentError(
                        err instanceof Error ? err.message : 'Gagal memproses gambar bukti transfer.'
                      );
                    } finally {
                      setProofCompressing(false);
                    }
                  }}
                />

                {proofCompressing ? (
                  <div className="bg-white border border-dashed border-[#93C5FD] px-4 py-5 flex items-center justify-center gap-2 text-xs text-[#1D4ED8]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengompres gambar bukti transfer...</span>
                  </div>
                ) : proofUpload ? (
                  <div className="bg-white border border-[#BBF7D0] p-3 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <img
                        src={proofUpload.dataUrl}
                        alt="Preview bukti transfer baru"
                        className="w-20 h-20 object-cover border border-[#D9E1EC] bg-[#F8FAFC] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-semibold text-[#15803D] truncate">
                          {proofUpload.fileName}
                        </p>
                        <p className="text-[11px] font-mono text-[#64748B]">
                          Siap diunggah · {formatFileSize(proofUpload.sizeBytes)}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => proofInputRef.current?.click()}
                            className="px-2.5 py-1 text-[11px] font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#EFF6FF] cursor-pointer"
                          >
                            Ganti Gambar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProofUpload(null);
                              if (confirmOrder.hasPaymentProof) {
                                setRemoveExistingProof(true);
                              }
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold border border-[#FECACA] text-[#B91C1C] bg-white hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : existingProofLoading ? (
                  <div className="bg-white border border-[#D9E1EC] px-4 py-4 flex items-center gap-2 text-xs text-[#64748B]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    <span>Memuat bukti transfer tersimpan...</span>
                  </div>
                ) : existingProofPreview && !removeExistingProof ? (
                  <div className="bg-white border border-[#BFDBFE] p-3 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <img
                        src={existingProofPreview.dataUrl}
                        alt="Bukti transfer tersimpan"
                        className="w-20 h-20 object-cover border border-[#D9E1EC] bg-[#F8FAFC] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-semibold text-[#1E3A8A] truncate">
                          {existingProofPreview.fileName}
                        </p>
                        <p className="text-[11px] text-[#64748B]">Bukti transfer sudah tersimpan.</p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => proofInputRef.current?.click()}
                            className="px-2.5 py-1 text-[11px] font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#EFF6FF] cursor-pointer"
                          >
                            Ganti Gambar
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoveExistingProof(true)}
                            className="px-2.5 py-1 text-[11px] font-semibold border border-[#FECACA] text-[#B91C1C] bg-white hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => proofInputRef.current?.click()}
                    className="w-full bg-white border border-dashed border-[#94A3B8] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/60 px-4 py-4 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer"
                  >
                    <Upload className="w-5 h-5 text-[#1D4ED8]" />
                    <span className="text-xs font-semibold text-[#0F2242]">
                      Pilih Foto / Screenshot Bukti Transfer
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      JPG, PNG, atau WebP · maks. 10 MB (otomatis dikecilkan agar cepat)
                    </span>
                  </button>
                )}
              </div>

              {paymentError && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">
                  {paymentError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmOrder(null)}
                  className="px-4 py-2 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={paymentSaving || proofCompressing}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {paymentSaving ? 'Mengirim...' : 'Kirim Konfirmasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingProofOrder && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0A1628]/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Bukti Transfer ${viewingProofOrder.orderCode}`}
          onClick={() => setViewingProofOrder(null)}
        >
          <div
            className="bg-white border border-[#D9E1EC] w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="triad-rule w-full shrink-0" aria-hidden="true" />
            <div className="px-5 py-3.5 bg-[#0F2242] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-mono text-[#FACC15]">
                  {viewingProofOrder.orderCode} · {viewingProofOrder.customerName}
                </p>
                <h3 className="font-serif text-lg font-semibold truncate">Bukti Transfer</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingProofOrder(null)}
                aria-label="Tutup bukti transfer"
                className="w-8 h-8 flex items-center justify-center text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 bg-[#F6F8FB] overflow-y-auto space-y-4">
              {viewingProofLoading ? (
                <div className="py-14 flex flex-col items-center justify-center gap-2 text-xs text-[#64748B]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
                  <span>Memuat gambar bukti transfer...</span>
                </div>
              ) : viewingProofError ? (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-3">
                  {viewingProofError}
                </p>
              ) : viewingProofDoc ? (
                <>
                  <div className="bg-white border border-[#D9E1EC] p-2 flex items-center justify-center">
                    <img
                      src={viewingProofDoc.dataUrl}
                      alt={`Bukti transfer ${viewingProofOrder.orderCode}`}
                      className="w-full max-h-[60vh] object-contain"
                    />
                  </div>
                  <div className="bg-white border border-[#D9E1EC] p-3.5 text-xs space-y-1.5">
                    <p className="text-[#334155]">
                      <strong className="text-[#0F2242]">File:</strong> {viewingProofDoc.fileName}
                    </p>
                    <p className="text-[#334155]">
                      <strong className="text-[#0F2242]">Nominal:</strong>{' '}
                      <span className="font-mono font-semibold text-[#B91C1C]">
                        {formatIDR(viewingProofOrder.totalAmount)}
                      </span>
                    </p>
                    {viewingProofOrder.paymentNote && (
                      <p className="text-[#334155]">
                        <strong className="text-[#0F2242]">Catatan:</strong>{' '}
                        {viewingProofOrder.paymentNote}
                      </p>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-[#D9E1EC] flex flex-wrap items-center justify-between gap-2 shrink-0">
              {viewingProofDoc ? (
                <a
                  href={viewingProofDoc.dataUrl}
                  download={viewingProofDoc.fileName || `bukti-${viewingProofOrder.orderCode}.jpg`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#1D4ED8] hover:text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Bukti
                </a>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setViewingProofOrder(null)}
                className="px-4 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-lg shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30">
              <h3 className="font-serif text-xl font-semibold">Catat Penjualan Baru</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Nama Pelanggan</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Email Pelanggan</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">No. WhatsApp Pelanggan (Opsional)</label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                {products.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">Pilih dari Katalog</label>
                    <select
                      value={selectedProdId}
                      onChange={(e) => handleSelectProduct(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({formatIDR(p.price)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Nama Produk</label>
                  <input
                    type="text"
                    required
                    value={productTitle}
                    onChange={(e) => setProductTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Kategori</label>
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Harga Satuan (IDR)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Jumlah</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Periode Bulan (YYYY-MM)</label>
                  <input
                    type="text"
                    required
                    pattern="\d{4}-\d{2}"
                    value={monthKey}
                    onChange={(e) => setMonthKey(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="completed">Selesai</option>
                    <option value="paid">Dibayar</option>
                    <option value="pending">Menunggu</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 text-right font-mono text-sm font-semibold tabular-nums text-[#B91C1C]">
                Total: {formatIDR(Math.max(1, quantity) * Math.max(0, unitPrice))}
              </div>

              {errorMsg && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{errorMsg}</p>}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#D9E1EC]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface SiteSettingsPanelProps {
  settings: SiteSettings;
  isAdmin: boolean;
  onSaveSettings: (data: SiteSettings) => Promise<void>;
}

export function SiteSettingsPanel({ settings, isAdmin, onSaveSettings }: SiteSettingsPanelProps) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setErrorMsg('');
    setSaving(true);
    try {
      await onSaveSettings(form);
      setSavedMsg('Perubahan konten beranda berhasil disimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan situs.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">Pengaturan Konten Situs (CMS)</h2>
        <p className="text-sm text-[#64748B] mt-1">
          Ubah tajuk utama, deskripsi beranda, dan informasi profil Radena Digital tanpa menyentuh kode.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#D9E1EC] p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Subjudul Atas Hero</label>
            <input
              type="text"
              maxLength={80}
              disabled={!isAdmin}
              value={form.heroEyebrow}
              onChange={(e) => setForm((f) => ({ ...f, heroEyebrow: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Label Tombol Utama</label>
            <input
              type="text"
              required
              maxLength={40}
              disabled={!isAdmin}
              value={form.heroCtaText}
              onChange={(e) => setForm((f) => ({ ...f, heroCtaText: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">Judul Utama Hero (H1)</label>
          <input
            type="text"
            required
            maxLength={140}
            disabled={!isAdmin}
            value={form.heroTitle}
            onChange={(e) => setForm((f) => ({ ...f, heroTitle: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm font-serif bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">Deskripsi Hero</label>
          <textarea
            required
            rows={3}
            maxLength={360}
            disabled={!isAdmin}
            value={form.heroSubtitle}
            onChange={(e) => setForm((f) => ({ ...f, heroSubtitle: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
          />
        </div>

        <div className="pt-4 border-t border-[#EEF2F7] space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Judul Bagian Tentang</label>
            <input
              type="text"
              required
              maxLength={140}
              disabled={!isAdmin}
              value={form.aboutTitle}
              onChange={(e) => setForm((f) => ({ ...f, aboutTitle: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm font-serif bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Isi Profil Studio</label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              disabled={!isAdmin}
              value={form.aboutBody}
              onChange={(e) => setForm((f) => ({ ...f, aboutBody: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Email Kontak Resmi</label>
            <input
              type="email"
              required
              maxLength={160}
              disabled={!isAdmin}
              value={form.contactEmail}
              onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#EEF2F7] space-y-4">
          <div className="flex items-start gap-2">
            <MessageCircle className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#0F2242]">Konfirmasi WhatsApp &amp; Pembayaran</h3>
              <p className="text-xs text-[#64748B]">
                Digunakan saat pembeli menekan tombol Konfirmasi via WhatsApp setelah membuat pesanan.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Nomor WhatsApp Admin</label>
            <input
              type="tel"
              maxLength={25}
              disabled={!isAdmin}
              value={form.whatsappNumber || ''}
              onChange={(e) => setForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
              placeholder="Contoh: 081234567890 atau 6281234567890"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
            {form.whatsappNumber && normalizeWhatsAppNumber(form.whatsappNumber).length >= 8 && (
              <p className="text-[11px] font-mono text-[#15803D] mt-1">
                Tautan aktif: https://wa.me/{normalizeWhatsAppNumber(form.whatsappNumber)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Instruksi Pembayaran / Transfer Bank / QRIS
            </label>
            <textarea
              rows={3}
              maxLength={800}
              disabled={!isAdmin}
              value={form.paymentInfo || ''}
              onChange={(e) => setForm((f) => ({ ...f, paymentInfo: e.target.value }))}
              placeholder="Contoh: Transfer BCA 1234567890 a.n. Radena Digital atau minta kode QRIS via WhatsApp admin."
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
          </div>
        </div>

        {/* Banner Promo Atas */}
        <div className="pt-4 border-t border-[#EEF2F7] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <Tag className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[#0F2242]">Banner Promo Atas (Pengumuman Web)</h3>
                <p className="text-xs text-[#64748B]">
                  Tampil di atas header seluruh halaman publik dengan tombol salin kode kupon &amp; CTA cepat.
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2242] shrink-0 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={Boolean(form.promoBarEnabled)}
                onChange={(e) => setForm((f) => ({ ...f, promoBarEnabled: e.target.checked }))}
                className="w-4 h-4 accent-[#B91C1C] cursor-pointer"
              />
              Aktif
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Teks Pengumuman Promo</label>
            <input
              type="text"
              maxLength={160}
              disabled={!isAdmin}
              value={form.promoBarText || ''}
              onChange={(e) => setForm((f) => ({ ...f, promoBarText: e.target.value }))}
              placeholder="Contoh: Promo Akhir Tahun: Diskon 30% semua E-Book & Web App!"
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Kode Kupon (Opsional)
              </label>
              <input
                type="text"
                maxLength={30}
                disabled={!isAdmin}
                value={form.promoBarCode || ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, promoBarCode: e.target.value.toUpperCase() }))
                }
                placeholder="RADENA30"
                className="w-full px-3.5 py-2 text-sm font-mono uppercase bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Label Tombol CTA
              </label>
              <input
                type="text"
                maxLength={36}
                disabled={!isAdmin}
                value={form.promoBarCtaLabel || ''}
                onChange={(e) => setForm((f) => ({ ...f, promoBarCtaLabel: e.target.value }))}
                placeholder="Lihat Katalog"
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Tujuan Tombol CTA
              </label>
              <select
                disabled={!isAdmin}
                value={form.promoBarCtaTarget || 'products'}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    promoBarCtaTarget: e.target.value as PromoBarTarget,
                  }))
                }
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB]"
              >
                <option value="products">Katalog Produk</option>
                <option value="courses">Kelas &amp; eCourse</option>
                <option value="tools">Tools &amp; Prompt Gratis</option>
                <option value="articles">Artikel Edukasi</option>
                <option value="register">Daftar Gratis</option>
              </select>
            </div>
          </div>

          {(form.promoBarText || '').trim() && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[#64748B]">Pratinjau Banner:</p>
              <div className="bg-[#B91C1C] text-white px-4 py-2 border border-[#FACC15]/50 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
                <span className="font-medium">{form.promoBarText}</span>
                {form.promoBarCode?.trim() && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold bg-[#0A1628]/80 text-[#FACC15] border border-[#FACC15]/60">
                    {form.promoBarCode.trim().toUpperCase()}
                  </span>
                )}
                {form.promoBarCtaLabel?.trim() && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold bg-[#FACC15] text-[#0A1628]">
                    {form.promoBarCtaLabel.trim()}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {savedMsg && <p className="text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] p-2.5">{savedMsg}</p>}
        {errorMsg && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{errorMsg}</p>}

        {isAdmin && (
          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#163366] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan Situs'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
