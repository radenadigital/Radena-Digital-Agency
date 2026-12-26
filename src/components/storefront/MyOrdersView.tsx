import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Copy, ExternalLink, Lock, MessageCircle, ShoppingBag } from 'lucide-react';
import type { AppView, Order, SiteSettings } from '../../types/cms';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  buildWhatsAppUrl,
  formatDateID,
  formatIDR,
} from '../../lib/formatters';

interface MyOrdersViewProps {
  user: User | null;
  orders: Order[];
  settings: SiteSettings;
  onSignIn: () => Promise<void>;
  onNavigate: (view: AppView) => void;
}

export function MyOrdersView({ user, orders, settings, onSignIn, onNavigate }: MyOrdersViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const myOrders = useMemo(() => {
    if (!user) return [];
    return orders
      .filter((o) => o.buyerUid === user.uid)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [orders, user]);

  const summary = useMemo(() => {
    const unlocked = myOrders.filter((o) => o.status === 'paid' || o.status === 'completed').length;
    const pending = myOrders.filter((o) => o.status === 'pending').length;
    return { total: myOrders.length, unlocked, pending };
  }, [myOrders]);

  const handleCopyLink = async (orderId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(orderId);
      window.setTimeout(() => setCopiedId((prev) => (prev === orderId ? null : prev)), 2500);
    } catch {
      // Clipboard optional
    }
  };

  return (
    <section className="max-w-[1000px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
      <div className="space-y-2 border-b border-[#D9E1EC] pb-6">
        <p className="text-xs font-semibold text-[#1D4ED8]">Portal Pembeli</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">Pesanan Saya</h1>
        <p className="text-sm text-[#334155]">
          Pantau status pembayaran dan buka tautan akses produk digital Anda setelah transaksi dikonfirmasi admin.
        </p>
      </div>

      {!user ? (
        <div className="bg-white border border-[#D9E1EC] p-8 sm:p-10 text-center space-y-5 max-w-xl mx-auto">
          <div className="w-12 h-12 mx-auto bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#1D4ED8]" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold text-[#0F2242]">Masuk untuk Melihat Pesanan</h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Demi menjaga keamanan tautan produk digital Anda, riwayat transaksi dan akses unduh hanya dapat dibuka menggunakan akun Google yang sama saat memesan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="px-6 py-3 text-sm font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
          >
            Masuk dengan Google
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
              <p className="text-[11px] sm:text-xs text-[#64748B]">Total Pesanan</p>
              <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">
                {summary.total}
              </p>
            </div>
            <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
              <p className="text-[11px] sm:text-xs text-[#64748B]">Akses Terbuka</p>
              <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#1D4ED8] mt-1">
                {summary.unlocked}
              </p>
            </div>
            <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
              <p className="text-[11px] sm:text-xs text-[#64748B]">Menunggu Konfirmasi</p>
              <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#A16207] mt-1">
                {summary.pending}
              </p>
            </div>
          </div>

          {myOrders.length === 0 ? (
            <div className="bg-white border border-[#D9E1EC] py-16 px-6 text-center space-y-4">
              <ShoppingBag className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <div className="space-y-1.5">
                <h2 className="font-serif text-xl font-semibold text-[#0F2242]">Belum ada pesanan pada akun ini</h2>
                <p className="text-sm text-[#64748B]">
                  Jelajahi e-book interaktif, e-course, dan tools praktis untuk memulai.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0F2242] text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                Lihat Katalog Produk
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map((order) => {
                const isUnlocked = order.status === 'paid' || order.status === 'completed';
                const hasValidDeliveryUrl =
                  isUnlocked && Boolean(order.deliveryUrl && order.deliveryUrl.startsWith('https://'));

                const confirmWaUrl = buildWhatsAppUrl(
                  settings.whatsappNumber,
                  [
                    'Halo Admin Radena Digital, saya ingin konfirmasi pembayaran untuk pesanan:',
                    `Kode Pesanan: ${order.orderCode}`,
                    `Produk: ${order.productTitle} (${order.quantity}x)`,
                    `Total: ${formatIDR(order.totalAmount)}`,
                    `Nama: ${order.customerName}`,
                  ].join('\n')
                );

                return (
                  <article key={order.id} className="bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#EEF2F7]">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                          <span className="font-mono font-semibold text-[#334155]">{order.orderCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateID(order.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-semibold ${ORDER_STATUS_COLORS[order.status]}`}>
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                        </div>
                        <h2 className="font-serif text-xl font-semibold text-[#0F172A]">{order.productTitle}</h2>
                        <p className="text-xs text-[#64748B]">
                          {order.category} · {order.quantity}x lisensi
                        </p>
                      </div>
                      <p className="font-mono text-lg font-semibold tabular-nums text-[#B91C1C] whitespace-nowrap">
                        {formatIDR(order.totalAmount)}
                      </p>
                    </div>

                    {order.status === 'pending' && (
                      <div className="bg-[#FEFCE8] border border-[#FDE047] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1 text-xs text-[#713F12]">
                          <p className="font-semibold">Menunggu Konfirmasi Pembayaran</p>
                          <p className="leading-relaxed">
                            {settings.paymentInfo ||
                              'Selesaikan pembayaran lalu konfirmasi ke WhatsApp admin agar akses produk segera dibuka.'}
                          </p>
                        </div>
                        {confirmWaUrl && (
                          <a
                            href={confirmWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Konfirmasi WA
                          </a>
                        )}
                      </div>
                    )}

                    {isUnlocked && hasValidDeliveryUrl && (
                      <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-3">
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-[#1E3A8A]">Akses Produk Digital Siap Digunakan</p>
                          {order.deliveryNote && (
                            <p className="text-xs text-[#334155] leading-relaxed">{order.deliveryNote}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <a
                            href={order.deliveryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#163366] transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Buka / Unduh Produk
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopyLink(order.id, order.deliveryUrl || '')}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-white border border-[#CBD5E1] text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
                          >
                            {copiedId === order.id ? (
                              <Check className="w-3.5 h-3.5 text-[#15803D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedId === order.id ? 'Tautan Tersalin' : 'Salin Tautan'}
                          </button>
                        </div>
                      </div>
                    )}

                    {isUnlocked && !hasValidDeliveryUrl && (
                      <div className="bg-[#F6F8FB] border border-[#D9E1EC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-xs text-[#334155] leading-relaxed">
                          Pembayaran telah terkonfirmasi. Tautan akses digital sedang disiapkan oleh admin dan akan segera muncul di sini.
                        </p>
                        {confirmWaUrl && (
                          <a
                            href={confirmWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#15803D] border border-[#15803D] hover:bg-[#15803D] hover:text-white transition-colors whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Tanya Admin
                          </a>
                        )}
                      </div>
                    )}

                    {order.status === 'cancelled' && (
                      <p className="text-xs text-[#64748B] bg-[#F6F8FB] border border-[#D9E1EC] p-3">
                        Pesanan ini dibatalkan. Silakan buat pesanan baru dari katalog jika Anda masih membutuhkan produk ini.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
