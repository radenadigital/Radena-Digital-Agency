import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  UserPlus,
  X,
} from 'lucide-react';
import type { Product } from '../../types/cms';
import { buildWhatsAppUrl, formatIDR, isSafeExternalHttpsUrl } from '../../lib/formatters';
import { WISHLIST_EVENT, getWishlistProductIds, toggleWishlistProduct } from '../../lib/productWishlist';
import { SafeImage } from '../common/SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  relatedProducts?: Product[];
  whatsappNumber?: string;
  userId?: string;
  freeAccessUrl?: string;
  freeAccessNote?: string;
  isOwned?: boolean;
  isPending?: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onSelectProduct?: (product: Product) => void;
  onOpenAccess?: () => void;
  onOpenRegister?: () => void;
  onSignIn?: () => Promise<void>;
  onViewMyOrders?: () => void;
}

export function ProductDetailModal({
  product,
  relatedProducts = [],
  whatsappNumber,
  userId,
  freeAccessUrl,
  freeAccessNote,
  isOwned = false,
  isPending = false,
  onClose,
  onAddToCart,
  onSelectProduct,
  onOpenAccess,
  onOpenRegister,
  onSignIn,
  onViewMyOrders,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(() => getWishlistProductIds(userId));

  useEffect(() => {
    setQty(1);
    setCopiedLink(false);
  }, [product?.id]);

  useEffect(() => {
    setWishlistIds(getWishlistProductIds(userId));
    const onWishlist = () => setWishlistIds(getWishlistProductIds(userId));
    window.addEventListener(WISHLIST_EVENT, onWishlist);
    return () => window.removeEventListener(WISHLIST_EVENT, onWishlist);
  }, [userId]);

  if (!product) return null;

  const isFreeProduct = product.price === 0;
  const safeFreeUrl =
    isFreeProduct && freeAccessUrl && isSafeExternalHttpsUrl(freeAccessUrl)
      ? freeAccessUrl.trim()
      : '';

  const discountPct =
    product.comparePrice && product.comparePrice > product.price
      ? Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100)
      : 0;

  const shareUrl = `${window.location.origin}/produk/${encodeURIComponent((product.slug || product.id).trim())}`;

  const waInquiryUrl = buildWhatsAppUrl(
    whatsappNumber || '',
    [
      'Halo Admin Radena Digital, saya mau tanya tentang produk ini:',
      `Produk: ${product.title}`,
      `Harga: ${formatIDR(product.price)}`,
      `Link: ${shareUrl}`,
      '',
      'Boleh info lebih lanjut tentang cara akses/pembayarannya?',
    ].join('\n')
  );

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard optional
    }
  };

  const sortedRelated = relatedProducts
    .filter((p) => p.id !== product.id && p.status === 'published')
    .sort((a, b) => {
      const aSame = a.category === product.category ? 1 : 0;
      const bSame = b.category === product.category ? 1 : 0;
      if (aSame !== bSame) return bSame - aSame;
      const aFeat = a.featured ? 1 : 0;
      const bFeat = b.featured ? 1 : 0;
      return bFeat - aFeat;
    })
    .slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
    >
      <div className="fixed inset-0 bg-[#0A1628]/70 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail produk"
          className="absolute top-4 right-4 z-10 w-9 h-9 bg-[#0F2242]/90 text-white hover:bg-[#B91C1C] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative bg-[#0F2242] aspect-[4/3] md:aspect-auto md:h-full">
          <SafeImage src={product.imageUrl} alt={product.title} fallbackTitle={product.title} />
          {isOwned && !isFreeProduct && (
            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#15803D] text-white shadow-sm">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Sudah Dimiliki
            </span>
          )}
          {isPending && !isFreeProduct && (
            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#FACC15] text-[#0F172A] shadow-sm">
              <Clock className="w-3.5 h-3.5" />
              Menunggu Pembayaran
            </span>
          )}
          {isFreeProduct && (
            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#15803D] text-white shadow-sm">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Gratis Member
            </span>
          )}
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="text-[#1D4ED8] font-semibold">{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                {product.stock > 0 ? `Tersedia (${product.stock} lisensi)` : 'Stok habis'}
              </span>
            </div>

            <h2 className="font-serif text-3xl font-semibold text-[#0F172A] leading-tight">{product.title}</h2>
            <div className="triad-rule w-16" aria-hidden="true" />

            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D9E1EC]">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span
                  className={`font-mono text-2xl font-semibold tabular-nums ${
                    isFreeProduct ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {formatIDR(product.price)}
                </span>
                {isFreeProduct && (
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
                    Gratis Member
                  </span>
                )}
                {product.comparePrice && product.comparePrice > product.price && (
                  <>
                    <span className="font-mono text-sm tabular-nums text-[#64748B] line-through">
                      {formatIDR(product.comparePrice)}
                    </span>
                    {!isFreeProduct && discountPct >= 1 && (
                      <span className="px-1.5 py-0.5 text-[11px] font-bold font-mono bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                        Hemat {discountPct}%
                      </span>
                    )}
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWishlistIds(toggleWishlistProduct(userId, product.id))}
                  aria-pressed={wishlistIds.has(product.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    wishlistIds.has(product.id)
                      ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#0F2242] hover:border-[#B91C1C] hover:text-[#B91C1C]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${wishlistIds.has(product.id) ? 'fill-white' : ''}`} />
                  <span>{wishlistIds.has(product.id) ? 'Tersimpan' : 'Simpan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      <span className="text-[#15803D]">Link Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {isOwned && (
              <div className="bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-3 text-xs text-[#166534] space-y-2">
                <p className="font-semibold inline-flex items-center gap-1.5 text-[#15803D]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Produk ini sudah dimiliki di akun Anda
                </p>
                <p className="leading-relaxed">
                  Untuk produk digital sekali beli, aksesnya sudah aktif di Dashboard. Anda tetap bisa memesan lagi jika membutuhkan lisensi tambahan atau layanan berulang.
                </p>
                {onOpenAccess && (
                  <button
                    type="button"
                    onClick={onOpenAccess}
                    className="inline-flex items-center px-3 py-1.5 text-[11px] font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors cursor-pointer"
                  >
                    Buka Akses di Dashboard
                  </button>
                )}
              </div>
            )}

            {isPending && (
              <div className="bg-[#FEFCE8] border border-[#FDE047] px-3.5 py-3 text-xs text-[#713F12] space-y-2">
                <p className="font-semibold inline-flex items-center gap-1.5 text-[#A16207]">
                  <Clock className="w-3.5 h-3.5" />
                  Pesanan sebelumnya masih menunggu pembayaran
                </p>
                <p className="leading-relaxed">
                  Cek riwayat pesanan Anda untuk menyelesaikan pembayaran atau konfirmasi via WhatsApp agar tidak terjadi pesanan ganda.
                </p>
                {onViewMyOrders && (
                  <button
                    type="button"
                    onClick={onViewMyOrders}
                    className="inline-flex items-center px-3 py-1.5 text-[11px] font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
                  >
                    Cek Riwayat Pesanan
                  </button>
                )}
              </div>
            )}

            <div className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">{product.description}</div>
            {isFreeProduct ? (
              <div className="text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 space-y-1 leading-relaxed">
                <p className="font-semibold text-[#15803D]">
                  Gratis untuk pendaftar akun Daftar Gratis Radena Digital
                </p>
                <p>
                  {freeAccessNote?.trim()
                    ? freeAccessNote.trim()
                    : 'Produk Rp 0 terbuka otomatis setelah Anda masuk dengan akun Google. Produk, file, dan kelas berbayar tetap terkunci hingga Anda melakukan pembelian.'}
                </p>
              </div>
            ) : (
              product.hasAccessLink && (
                <p className="text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2.5 leading-relaxed">
                  Produk ini menyertakan tautan akses atau unduh digital khusus yang terbuka di Dashboard &amp; WhatsApp setelah pembayaran dikonfirmasi.
                </p>
              )
            )}
          </div>

          <div className="pt-4 border-t border-[#D9E1EC] space-y-3">
            {isFreeProduct ? (
              userId ? (
                <div className="space-y-2.5">
                  {safeFreeUrl ? (
                    <a
                      href={safeFreeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors min-h-[42px]"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      Buka Akses Gratis
                    </a>
                  ) : (
                    <div className="bg-[#FEFCE8] border border-[#FDE047] px-3.5 py-2.5 text-xs text-[#713F12]">
                      Tautan akses produk gratis ini sedang disiapkan admin atau dapat dicek melalui Dashboard Akses Produk.
                    </div>
                  )}
                  {onOpenAccess && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAccess();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border border-[#0F2242] bg-white text-[#0F2242] hover:bg-[#0F2242] hover:text-[#FACC15] transition-colors cursor-pointer"
                    >
                      Lihat di Dashboard Akses Produk
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onOpenRegister) {
                        onOpenRegister();
                      } else if (onSignIn) {
                        void onSignIn();
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors cursor-pointer min-h-[42px]"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    Daftar Gratis untuk Akses
                  </button>
                  {onSignIn && (
                    <button
                      type="button"
                      onClick={() => {
                        void onSignIn();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border border-[#0F2242] bg-white text-[#0F2242] hover:bg-[#0F2242] hover:text-[#FACC15] transition-colors cursor-pointer"
                    >
                      Sudah Daftar? Masuk dengan Google
                    </button>
                  )}
                </div>
              )
            ) : (
              <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center border border-[#CBD5E1] bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Kurangi jumlah"
                    className="w-10 h-10 flex items-center justify-center text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    aria-label="Tambah jumlah"
                    className="w-10 h-10 flex items-center justify-center text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    onAddToCart(product, qty);
                    setQty(1);
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-5 text-sm font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors cursor-pointer min-h-[42px]"
                >
                  {isOwned || isPending ? 'Pesan Lagi ke Keranjang' : 'Tambah ke Keranjang'}
                </button>
              </div>
            )}
            {waInquiryUrl && (
              <a
                href={waInquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border border-[#15803D] bg-white text-[#15803D] hover:bg-[#F0FDF4] transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                Tanya Produk via WhatsApp
              </a>
            )}
          </div>
        </div>
        </div>

        {sortedRelated.length > 0 && onSelectProduct && (
          <div className="px-6 sm:px-8 py-6 bg-white border-t border-[#D9E1EC] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                Produk Terkait Lainnya
              </h3>
              <span className="text-[11px] font-medium text-[#64748B]">
                1x beli tetap buka semua bonus
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {sortedRelated.map((rel) => {
                const relDiscount =
                  rel.comparePrice && rel.comparePrice > rel.price
                    ? Math.round(((rel.comparePrice - rel.price) / rel.comparePrice) * 100)
                    : 0;
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectProduct(rel)}
                    className="group text-left bg-[#F6F8FB] border border-[#D9E1EC] hover:border-[#2563EB] transition-colors overflow-hidden flex flex-col cursor-pointer"
                  >
                    <div className="aspect-[4/3] bg-[#0F2242] overflow-hidden relative">
                      <SafeImage
                        src={rel.imageUrl}
                        alt={rel.title}
                        fallbackTitle={rel.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      {relDiscount >= 1 && (
                        <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-bold font-mono bg-[#B91C1C] text-white">
                          -{relDiscount}%
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] font-semibold text-[#1D4ED8] truncate">
                          {rel.category}
                        </p>
                        <p className="font-serif text-sm font-semibold text-[#0F172A] line-clamp-2 leading-snug group-hover:text-[#B91C1C] transition-colors">
                          {rel.title}
                        </p>
                      </div>
                      <p className="font-mono text-xs font-semibold tabular-nums text-[#B91C1C] pt-1">
                        {formatIDR(rel.price)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
