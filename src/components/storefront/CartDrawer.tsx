import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { CartItem, SiteSettings } from '../../types/cms';
import { buildWhatsAppUrl, formatIDR } from '../../lib/formatters';
import { SafeImage } from '../common/SafeImage';
import { PaymentInstructionsCard } from '../common/PaymentInstructionsCard';

export interface AppliedCoupon {
  code: string;
  targetCategory: string;
  discountAmount: number;
  finalTotal: number;
  itemDiscounts: Record<string, number>;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: SiteSettings;
  ownedProductIds?: Set<string>;
  pendingProductIds?: Set<string>;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: (
    customerName: string,
    customerEmail: string,
    customerPhone: string,
    appliedCoupon?: AppliedCoupon | null
  ) => Promise<string | null>;
  user: User | null;
  onSignIn: () => Promise<void>;
  onViewMyOrders?: () => void;
  onOpenProductAccess?: () => void;
}

interface ConfirmedOrderSnapshot {
  code: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  subtotalAmount: number;
  discountAmount: number;
  couponCode?: string;
  totalAmount: number;
  items: Array<{ title: string; quantity: number; lineTotal: number }>;
}

export function CartDrawer({
  open,
  onClose,
  items,
  settings,
  ownedProductIds,
  pendingProductIds,
  onUpdateQty,
  onRemove,
  onCheckout,
  user,
  onSignIn,
  onViewMyOrders,
  onOpenProductAccess,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [appliedCartSig, setAppliedCartSig] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderSnapshot | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const cartSignature = items
    .map((i) => `${i.product.id}:${i.quantity}:${i.product.price}:${i.product.category}`)
    .join('|');

  // Clear applied coupon if cart contents change so discount stays accurate
  useEffect(() => {
    if (appliedCoupon && appliedCartSig && cartSignature !== appliedCartSig) {
      setAppliedCoupon(null);
      setAppliedCartSig('');
      setCouponError('Keranjang berubah. Silakan terapkan ulang kode kupon Anda.');
    }
  }, [appliedCartSig, appliedCoupon, cartSignature]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const discountAmount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);

  const effectiveName = customerName || user?.displayName || '';
  const effectiveEmail = customerEmail || user?.email || '';

  const handleApplyCoupon = async () => {
    setCouponError('');
    const normalizedCode = couponInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (normalizedCode.length < 3) {
      setCouponError('Masukkan kode kupon minimal 3 karakter.');
      return;
    }

    setCouponLoading(true);
    try {
      let couponData: Record<string, unknown> | null = null;
      try {
        const snap = await getDoc(doc(db, 'coupons', normalizedCode));
        if (snap.exists()) {
          couponData = snap.data() as Record<string, unknown>;
        }
      } catch {
        setCouponError('Kode kupon tidak aktif atau tidak ditemukan.');
        setAppliedCoupon(null);
        setAppliedCartSig('');
        return;
      }

      if (!couponData) {
        setCouponError('Kode kupon tidak ditemukan atau sudah berakhir.');
        setAppliedCoupon(null);
        setAppliedCartSig('');
        return;
      }

      const resp = await fetch('/api/coupons/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.product.id,
            category: i.product.category,
            quantity: i.quantity,
            unitPrice: i.product.price,
          })),
          coupon: couponData,
        }),
      });

      const body = (await resp.json().catch(() => ({}))) as {
        valid?: boolean;
        error?: string;
        code?: string;
        targetCategory?: string;
        discountAmount?: number;
        finalTotal?: number;
        itemDiscounts?: Record<string, number>;
      };

      if (!resp.ok || !body.valid) {
        setCouponError(body.error || 'Kode kupon tidak dapat digunakan untuk keranjang ini.');
        setAppliedCoupon(null);
        setAppliedCartSig('');
        return;
      }

      setAppliedCoupon({
        code: body.code || normalizedCode,
        targetCategory: body.targetCategory || 'Semua',
        discountAmount: Math.max(0, Math.round(body.discountAmount || 0)),
        finalTotal: Math.max(0, Math.round(body.finalTotal ?? subtotal)),
        itemDiscounts: body.itemDiscounts || {},
      });
      setAppliedCartSig(cartSignature);
      setCouponInput(body.code || normalizedCode);
    } catch {
      setCouponError('Gagal memvalidasi kupon. Coba beberapa saat lagi.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setAppliedCartSig('');
    setCouponError('');
    setCouponInput('');
  };

  const buildOrderMessage = (snap: ConfirmedOrderSnapshot) => {
    const lines = snap.items.map(
      (item, idx) => `${idx + 1}. ${item.title} (${item.quantity}x) - ${formatIDR(item.lineTotal)}`
    );
    return [
      'Halo Admin Radena Digital, saya ingin konfirmasi pesanan baru:',
      '',
      `Kode Pesanan: ${snap.code}`,
      `Nama: ${snap.customerName}`,
      `Email: ${snap.customerEmail}`,
      snap.customerPhone ? `No. WhatsApp: ${snap.customerPhone}` : '',
      '',
      'Rincian Produk:',
      ...lines,
      '',
      snap.discountAmount > 0 ? `Subtotal: ${formatIDR(snap.subtotalAmount)}` : '',
      snap.discountAmount > 0
        ? `Diskon Kupon (${snap.couponCode || '-'}): -${formatIDR(snap.discountAmount)}`
        : '',
      `Total Pembayaran: ${formatIDR(snap.totalAmount)}`,
      '',
      'Setelah selesai melakukan transaksi pembayaran (Transfer Bank / e-Wallet / QRIS), saya konfirmasi melalui WhatsApp ini untuk Aktivasi Produk & akses digital saya. Terima kasih!',
    ]
      .filter((line) => line !== undefined)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      setErrorMsg('Silakan masuk dengan Google terlebih dahulu agar pesanan tersimpan aman.');
      return;
    }
    if (effectiveName.trim().length < 2) {
      setErrorMsg('Masukkan nama lengkap minimal 2 karakter.');
      return;
    }
    if (!effectiveEmail.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }

    const cleanPhone = customerPhone.trim();
    const snapshotItems = items.map((i) => ({
      title: i.product.title,
      quantity: i.quantity,
      lineTotal: i.product.price * i.quantity,
    }));
    const snapshotSubtotal = subtotal;
    const snapshotDiscount = discountAmount;
    const snapshotCouponCode = appliedCoupon?.code;
    const snapshotTotal = finalTotal;

    setSubmitting(true);
    try {
      const code = await onCheckout(
        effectiveName.trim(),
        effectiveEmail.trim(),
        cleanPhone,
        appliedCoupon
      );
      if (code) {
        setConfirmedOrder({
          code,
          customerName: effectiveName.trim(),
          customerEmail: effectiveEmail.trim(),
          customerPhone: cleanPhone,
          subtotalAmount: snapshotSubtotal,
          discountAmount: snapshotDiscount,
          couponCode: snapshotCouponCode,
          totalAmount: snapshotTotal,
          items: snapshotItems,
        });
        setAppliedCoupon(null);
        setAppliedCartSig('');
        setCouponInput('');
        setCouponError('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySummary = async (snap: ConfirmedOrderSnapshot) => {
    try {
      await navigator.clipboard.writeText(buildOrderMessage(snap));
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Clipboard optional
    }
  };

  const handleResetClose = () => {
    setConfirmedOrder(null);
    setCopiedSummary(false);
    setErrorMsg('');
    setCouponError('');
    onClose();
  };

  const waConfirmUrl = confirmedOrder
    ? buildWhatsAppUrl(settings.whatsappNumber, buildOrderMessage(confirmedOrder))
    : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Keranjang Belanja">
      <div className="fixed inset-0 bg-[#0A1628]/65 backdrop-blur-[2px]" onClick={handleResetClose} />
      <aside className="relative w-full max-w-md bg-[#F6F8FB] h-full flex flex-col border-l border-[#D9E1EC] shadow-2xl">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="px-6 py-5 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/40">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-4 h-4 text-[#FACC15]" />
            <h2 className="font-serif text-xl font-semibold">Keranjang Pesanan</h2>
          </div>
          <button
            type="button"
            onClick={handleResetClose}
            aria-label="Tutup keranjang"
            className="w-9 h-9 flex items-center justify-center text-[#E2E8F0] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {confirmedOrder ? (
            <div className="py-4 space-y-5">
              <div className="text-center space-y-2.5">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#FEFCE8] border border-[#EAB308] flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-[#A16207]" />
                </div>
                <h3 className="font-serif text-2xl text-[#0F2242]">Pesanan Dicatat</h3>
                <p className="text-xs text-[#334155] leading-relaxed">
                  Silakan lakukan pembayaran melalui rekening, e-Wallet, atau QRIS di bawah ini, lalu <strong className="text-[#15803D]">Konfirmasi via WhatsApp</strong> untuk aktivasi produk.
                </p>
              </div>

              <div className="bg-white border border-[#D9E1EC] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[#EEF2F7] pb-2">
                  <span className="text-[#64748B]">Kode Transaksi</span>
                  <span className="font-mono font-semibold text-[#B91C1C]">{confirmedOrder.code}</span>
                </div>
                <div className="space-y-1.5">
                  {confirmedOrder.items.map((item, idx) => (
                    <div key={`${item.title}-${idx}`} className="flex items-start justify-between gap-3">
                      <span className="text-[#0F172A]">
                        {item.title} · {item.quantity}x
                      </span>
                      <span className="font-mono tabular-nums text-[#334155] whitespace-nowrap">
                        {formatIDR(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#EEF2F7] pt-2.5 space-y-1.5">
                  {confirmedOrder.discountAmount > 0 && (
                    <>
                      <div className="flex items-center justify-between text-[#64748B]">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums">{formatIDR(confirmedOrder.subtotalAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[#15803D]">
                        <span>Diskon Kupon ({confirmedOrder.couponCode})</span>
                        <span className="font-mono tabular-nums">-{formatIDR(confirmedOrder.discountAmount)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-semibold text-[#0F2242]">Total Tagihan</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#B91C1C]">
                      {formatIDR(confirmedOrder.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <PaymentInstructionsCard
                compact
                title="Pembayaran & Aktivasi Produk"
                paymentNote={settings.paymentInfo}
              />

              <div className="space-y-2.5 pt-1">
                {waConfirmUrl ? (
                  <a
                    href={waConfirmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Konfirmasi via WhatsApp
                  </a>
                ) : (
                  <p className="text-xs text-[#713F12] bg-[#FEFCE8] border border-[#FDE047] p-3 leading-relaxed">
                    Nomor WhatsApp admin belum diatur di Pengaturan Situs. Salin rincian pesanan di bawah lalu hubungi {settings.contactEmail}.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void handleCopySummary(confirmedOrder)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSummary ? 'Rincian Pesanan Tersalin' : 'Salin Rincian Pesanan'}
                </button>

                {onViewMyOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      handleResetClose();
                      onViewMyOrders();
                    }}
                    className="w-full py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                  >
                    Lihat Status di Pesanan Saya
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleResetClose}
                  className="w-full py-2.5 text-xs font-medium text-[#334155] hover:text-[#0F2242] transition-colors cursor-pointer"
                >
                  Kembali ke Beranda
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-serif text-xl text-[#0F2242]">Keranjang Anda Masih Kosong</p>
              <p className="text-sm text-[#64748B] max-w-xs mx-auto">
                Pilih produk digital dari katalog untuk mulai menyusun pesanan Anda.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {items.map(({ product, quantity }) => {
                const isOwned = Boolean(ownedProductIds?.has(product.id));
                const isPending = !isOwned && Boolean(pendingProductIds?.has(product.id));
                return (
                  <div key={product.id} className="pb-5 border-b border-[#D9E1EC] space-y-2.5">
                    <div className="flex gap-4">
                      <div className="w-20 h-16 shrink-0 overflow-hidden bg-[#0F2242]">
                        <SafeImage src={product.imageUrl} alt={product.title} fallbackTitle={product.title} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-[#1D4ED8] mb-0.5">{product.category}</p>
                        <h3 className="text-sm font-semibold text-[#0F172A] truncate">{product.title}</h3>
                        <p className="text-sm font-mono tabular-nums font-semibold text-[#B91C1C] mt-1">
                          {formatIDR(product.price * quantity)}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[#CBD5E1] bg-white">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, -1)}
                              aria-label="Kurangi jumlah"
                              className="w-8 h-7 flex items-center justify-center text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-mono tabular-nums">{quantity}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, 1)}
                              aria-label="Tambah jumlah"
                              className="w-8 h-7 flex items-center justify-center text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemove(product.id)}
                            aria-label={`Hapus ${product.title}`}
                            className="text-[#64748B] hover:text-[#B91C1C] p-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {isOwned && (
                      <div className="bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 text-[11px] text-[#166534] flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#15803D] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Sudah dimiliki di akun Anda
                          </p>
                          <p className="leading-snug">
                            Tetap bisa lanjut pesan jika butuh lisensi tambahan atau layanan ulang.
                          </p>
                        </div>
                        {onOpenProductAccess && (
                          <button
                            type="button"
                            onClick={() => {
                              handleResetClose();
                              onOpenProductAccess();
                            }}
                            className="text-[#15803D] font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Lihat Akses
                          </button>
                        )}
                      </div>
                    )}

                    {isPending && (
                      <div className="bg-[#FEFCE8] border border-[#FDE047] px-3 py-2 text-[11px] text-[#713F12] flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#A16207] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Ada pesanan menunggu bayar
                          </p>
                          <p className="leading-snug">
                            Cek riwayat pesanan agar tidak terjadi tagihan ganda.
                          </p>
                        </div>
                        {onViewMyOrders && (
                          <button
                            type="button"
                            onClick={() => {
                              handleResetClose();
                              onViewMyOrders();
                            }}
                            className="text-[#A16207] font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Cek Order
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Category-scoped Coupon Input */}
              <div className="bg-white border border-[#D9E1EC] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2242]">
                  <Tag className="w-3.5 h-3.5 text-[#B91C1C]" />
                  <span>Kode Kupon Promo</span>
                </div>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between gap-2 bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono font-semibold text-[#15803D]">{appliedCoupon.code}</p>
                      <p className="text-[11px] text-[#166534] truncate">
                        Hemat {formatIDR(appliedCoupon.discountAmount)} ·{' '}
                        {appliedCoupon.targetCategory === 'Semua' ? 'Semua Kategori' : appliedCoupon.targetCategory}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-[#166534] hover:text-[#B91C1C] font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={30}
                      value={couponInput}
                      onChange={(e) =>
                        setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleApplyCoupon();
                        }
                      }}
                      placeholder="Masukkan kode kupon"
                      className="flex-1 min-w-0 px-3 py-2 text-xs font-mono uppercase bg-[#F6F8FB] border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={couponLoading || !couponInput.trim()}
                      onClick={() => void handleApplyCoupon()}
                      className="px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {couponLoading ? 'Cek...' : 'Terapkan'}
                    </button>
                  </div>
                )}
                {couponError && <p className="text-[11px] text-[#991B1B] leading-snug">{couponError}</p>}
              </div>

              <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4 pt-2">
                <h3 className="font-serif text-lg text-[#0F2242]">Detail Pembeli</h3>
                {!user && (
                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-2.5">
                    <p className="text-xs text-[#1E3A8A] leading-relaxed">
                      Masuk dengan akun Google agar pesanan tercatat atas nama Anda secara aman.
                    </p>
                    <button
                      type="button"
                      onClick={() => void onSignIn()}
                      className="w-full py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                    >
                      Masuk dengan Google
                    </button>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={effectiveName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Rina Wijaya"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">Alamat Email</label>
                  <input
                    type="email"
                    required
                    value={effectiveEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="nama@perusahaan.id"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">
                    Nomor WhatsApp (untuk pengiriman akses)
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                {errorMsg && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{errorMsg}</p>}
                <div className="pt-1">
                  <PaymentInstructionsCard
                    compact
                    collapsible
                    defaultOpen={false}
                    title="Lihat Rekening, e-Wallet & QRIS"
                    paymentNote={settings.paymentInfo}
                  />
                </div>
              </form>
            </div>
          )}
        </div>

        {!confirmedOrder && items.length > 0 && (
          <div className="px-6 py-5 bg-white border-t border-[#D9E1EC] space-y-3">
            {discountAmount > 0 && (
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-[#64748B]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatIDR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#15803D] font-medium">
                  <span>Diskon ({appliedCoupon?.code})</span>
                  <span className="font-mono tabular-nums">-{formatIDR(discountAmount)}</span>
                </div>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-[#334155]">Total Pembayaran</span>
              <span className="font-mono text-xl font-semibold tabular-nums text-[#0F2242]">
                {formatIDR(finalTotal)}
              </span>
            </div>
            {!user && (
              <div className="bg-[#FEFCE8] border border-[#FDE047] px-3 py-2 text-[11px] text-[#713F12] flex items-center justify-between gap-2">
                <span className="leading-snug">
                  Wajib <strong className="text-[#0F2242]">Masuk dengan Google</strong> dulu agar tombol pesanan aktif.
                </span>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-[#1D4ED8] text-white hover:bg-[#163366] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Masuk
                </button>
              </div>
            )}
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || !user}
              className="w-full py-3 text-sm font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting ? 'Memproses Pesanan...' : 'Buat Pesanan & Konfirmasi WhatsApp'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

