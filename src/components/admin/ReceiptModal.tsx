import { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import type { Order, SiteSettings } from '../../types/cms';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  formatDateID,
  formatIDR,
  normalizeWhatsAppNumber,
} from '../../lib/formatters';
import {
  BANK_ACCOUNTS,
  EWALLET_ACCOUNTS,
  PAYMENT_ACCOUNT_NAME,
  QRIS_MERCHANT_NAME,
  QRIS_NMID,
} from '../common/PaymentInstructionsCard';

interface ReceiptModalProps {
  order: Order | null;
  buyerPhone?: string;
  settings: SiteSettings;
  onClose: () => void;
}

export function ReceiptModal({ order, buyerPhone, settings, onClose }: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const lineSubtotal = order.unitPrice * order.quantity;
  const discount = order.discountAmount || 0;
  const adminWa = normalizeWhatsAppNumber(settings.whatsappNumber);

  const handleCopyText = async () => {
    const lines = [
      'NOTA TRANSAKSI — RADENA DIGITAL',
      `Kode Nota: ${order.orderCode}`,
      `Tanggal: ${formatDateID(order.createdAt)}`,
      `Status: ${ORDER_STATUS_LABELS[order.status]}`,
      '',
      `Pembeli: ${order.customerName}`,
      `Email: ${order.customerEmail}`,
      buyerPhone ? `WhatsApp: ${buyerPhone}` : '',
      '',
      `Produk: ${order.productTitle}`,
      `Kategori: ${order.category}`,
      `Jumlah: ${order.quantity} x ${formatIDR(order.unitPrice)}`,
      `Subtotal: ${formatIDR(lineSubtotal)}`,
      discount > 0 ? `Diskon${order.couponCode ? ` (${order.couponCode})` : ''}: -${formatIDR(discount)}` : '',
      `Total Akhir: ${formatIDR(order.totalAmount)}`,
      '',
      `Kontak: ${settings.contactEmail}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard optional
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Nota ${order.orderCode}`}
    >
      <div className="bg-white border border-[#D9E1EC] w-full max-w-2xl shadow-2xl overflow-hidden my-auto">
        <div id="radena-receipt-print" className="bg-white">
          <div className="triad-rule w-full" aria-hidden="true" />
          {/* Header */}
          <div className="bg-[#0F2242] text-white px-6 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <img
              src="/assets/aistudio/radena-digital-logo-transparent.png"
              alt="Radena Digital"
              className="h-9 sm:h-10 w-auto object-contain self-start select-none"
            />
            <div className="sm:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#FACC15]">Nota Transaksi</p>
              <p className="font-mono text-lg font-semibold">{order.orderCode}</p>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 sm:p-8 space-y-6 text-sm text-[#0F172A]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-[#D9E1EC]">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Ditagihkan Kepada</p>
                <p className="font-semibold text-[#0F172A]">{order.customerName}</p>
                <p className="text-xs font-mono text-[#334155]">{order.customerEmail}</p>
                {buyerPhone && <p className="text-xs font-mono text-[#334155]">{buyerPhone}</p>}
              </div>
              <div className="space-y-1 sm:text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Rincian Nota</p>
                <p className="text-xs text-[#334155]">Tanggal: {formatDateID(order.createdAt)}</p>
                <p className="text-xs text-[#334155]">Periode: <span className="font-mono">{order.monthKey}</span></p>
                <p className={`text-xs font-semibold ${ORDER_STATUS_COLORS[order.status]}`}>
                  Status: {ORDER_STATUS_LABELS[order.status]}
                </p>
              </div>
            </div>

            {/* Line Item */}
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-4">Produk / Layanan</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                  <th className="py-2.5 pl-4 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#EEF2F7]">
                  <td className="py-3.5 pr-4">
                    <p className="font-medium text-[#0F172A]">{order.productTitle}</p>
                    <p className="text-xs text-[#64748B]">{order.category}</p>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums">{order.quantity}</td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatIDR(order.unitPrice)}
                  </td>
                  <td className="py-3.5 pl-4 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                    {formatIDR(lineSubtotal)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="w-full sm:w-72 space-y-2 text-xs">
                <div className="flex justify-between text-[#334155]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatIDR(lineSubtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>Diskon{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                    <span className="font-mono tabular-nums">-{formatIDR(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2.5 border-t-2 border-[#0F2242] text-sm font-semibold text-[#0F2242]">
                  <span>Total Tagihan</span>
                  <span className="font-mono text-base tabular-nums text-[#B91C1C]">
                    {formatIDR(order.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Note */}
            <div className="pt-5 border-t border-[#D9E1EC] space-y-2.5 text-xs text-[#64748B]">
              {order.status === 'pending' ? (
                <div className="bg-[#F8FAFC] border border-[#D9E1EC] p-3 space-y-1.5 text-[11px] text-[#334155]">
                  <p className="font-semibold text-[#0F2242]">
                    Instruksi Pembayaran An. {PAYMENT_ACCOUNT_NAME}:
                  </p>
                  <p>
                    <strong className="text-[#0F2242]">Transfer Bank:</strong>{' '}
                    {BANK_ACCOUNTS.map((b) => `${b.label} ${b.displayNumber}`).join(' · ')}
                  </p>
                  <p>
                    <strong className="text-[#0F2242]">e-Wallet:</strong>{' '}
                    {EWALLET_ACCOUNTS.map((w) => `${w.label} ${w.displayNumber}`).join(' · ')}
                  </p>
                  <p>
                    <strong className="text-[#0F2242]">QRIS:</strong> {QRIS_MERCHANT_NAME} (NMID:{' '}
                    {QRIS_NMID})
                  </p>
                  <p className="text-[#713F12] bg-[#FEFCE8] border border-[#FDE047] px-2.5 py-1.5 mt-1">
                    Setelah selesai melakukan transaksi pembayaran, silakan{' '}
                    <strong className="text-[#15803D]">Konfirmasi via WhatsApp</strong> untuk proses{' '}
                    <strong>Aktivasi Produk</strong>.
                  </p>
                </div>
              ) : (
                settings.paymentInfo &&
                !settings.paymentInfo.startsWith('Instruksi transfer bank / QRIS akan dikirimkan') && (
                  <p className="text-[#334155] leading-relaxed whitespace-pre-line">
                    <strong className="text-[#0F2242]">Info Pembayaran:</strong> {settings.paymentInfo}
                  </p>
                )
              )}
              <p className="pt-1">
                Terima kasih telah berbelanja di <strong className="text-[#0F2242]">Radena Digital</strong> · {settings.contactEmail}
                {adminWa ? ` · WA +${adminWa}` : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Non-print Actions */}
        <div className="no-print px-6 sm:px-8 py-4 bg-[#F6F8FB] border-t border-[#D9E1EC] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Tutup
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Teks Nota Tersalin' : 'Salin Nota'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / Simpan PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
